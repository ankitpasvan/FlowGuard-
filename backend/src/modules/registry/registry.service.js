import { AppError } from '../../common/errors/AppError.js';
import { Plan } from '../plans/plan.model.js';
import { Policy, policyToPlain } from '../policies/policy.model.js';
import { Tenant } from '../tenants/tenant.model.js';
import { planDefaultPolicy, resolvePolicy } from '../../rate-limit-core/policyEngine.js';
import { Route } from './route.model.js';
import { Service } from './service.model.js';

function normalizeBaseUrl(baseUrl) {
  return baseUrl.replace(/\/+$/, '');
}

export async function createService(tenantId, userId, input) {
  const existing = await Service.findOne({ tenant: tenantId, name: input.name });
  if (existing) {
    throw new AppError('A service with this name already exists', 409, 'SERVICE_EXISTS');
  }

  return Service.create({
    tenant: tenantId,
    createdBy: userId,
    name: input.name,
    baseUrl: normalizeBaseUrl(input.baseUrl),
    timeoutMs: input.timeoutMs,
  });
}

export async function listServices(tenantId) {
  return Service.find({ tenant: tenantId }).sort({ createdAt: -1 });
}

async function findServiceOrFail(tenantId, serviceId) {
  const service = await Service.findOne({ _id: serviceId, tenant: tenantId });
  if (!service) {
    throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
  }
  return service;
}

export async function updateService(tenantId, serviceId, input) {
  const service = await findServiceOrFail(tenantId, serviceId);
  if (input.name !== undefined) service.name = input.name;
  if (input.baseUrl !== undefined) service.baseUrl = normalizeBaseUrl(input.baseUrl);
  if (input.timeoutMs !== undefined) service.timeoutMs = input.timeoutMs;
  if (input.status !== undefined) service.status = input.status;
  await service.save();
  return service;
}

export async function deleteService(tenantId, serviceId) {
  const service = await findServiceOrFail(tenantId, serviceId);
  await Route.deleteMany({ tenant: tenantId, service: service._id });
  await service.deleteOne();
}

export async function createRoute(tenantId, userId, input) {
  const service = await findServiceOrFail(tenantId, input.serviceId);

  return Route.create({
    tenant: tenantId,
    service: service._id,
    createdBy: userId,
    name: input.name,
    pathPrefix: input.pathPrefix,
    methods: input.methods || ['ALL'],
    stripPrefix: input.stripPrefix !== undefined ? input.stripPrefix : true,
  });
}

export async function listRoutes(tenantId) {
  return Route.find({ tenant: tenantId })
    .populate('service', 'name baseUrl status timeoutMs')
    .sort({ pathPrefix: 1 });
}

async function findRouteOrFail(tenantId, routeId) {
  const route = await Route.findOne({ _id: routeId, tenant: tenantId });
  if (!route) {
    throw new AppError('Route not found', 404, 'ROUTE_NOT_FOUND');
  }
  return route;
}

export async function updateRoute(tenantId, routeId, input) {
  const route = await findRouteOrFail(tenantId, routeId);
  if (input.name !== undefined) route.name = input.name;
  if (input.pathPrefix !== undefined) route.pathPrefix = input.pathPrefix;
  if (input.methods !== undefined) route.methods = input.methods;
  if (input.stripPrefix !== undefined) route.stripPrefix = input.stripPrefix;
  if (input.status !== undefined) route.status = input.status;
  await route.save();
  return route.populate('service', 'name baseUrl status timeoutMs');
}

export async function deleteRoute(tenantId, routeId) {
  const route = await findRouteOrFail(tenantId, routeId);
  await route.deleteOne();
}

/**
 * Snapshot consumed by gateway instances. Gateway never queries MongoDB;
 * it caches this snapshot in memory and refreshes it periodically.
 * Each route carries its resolved rate-limit policy
 * (route policy > tenant policy > plan default).
 * API-key policy is resolved at verify time and overrides this.
 */
export async function buildRouteSnapshot() {
  const routes = await Route.find({ status: 'active' }).populate(
    'service',
    'name baseUrl status timeoutMs tenant',
  );
  const activeRoutes = routes.filter(
    (route) => route.service && route.service.status === 'active',
  );

  const tenantIds = [...new Set(activeRoutes.map((route) => route.tenant.toString()))];
  const tenants = await Tenant.find({ _id: { $in: tenantIds } });
  const plans = await Plan.find();
  const policies = await Policy.find({ tenant: { $in: tenantIds }, status: 'active' });

  const planBySlug = new Map(plans.map((plan) => [plan.slug, plan]));
  const tenantById = new Map(tenants.map((tenant) => [tenant._id.toString(), tenant]));

  return activeRoutes.map((route) => {
    const tenant = tenantById.get(route.tenant.toString());
    const plan = tenant ? planBySlug.get(tenant.plan) : null;
    const routePolicy = policies.find(
      (policy) =>
        policy.scopeType === 'route' && policy.scopeId === route._id.toString(),
    );
    const tenantPolicy = policies.find(
      (policy) =>
        policy.scopeType === 'tenant' &&
        policy.tenant.toString() === route.tenant.toString(),
    );

    const { policy, source } = resolvePolicy({
      routePolicy: policyToPlain(routePolicy),
      tenantPolicy: policyToPlain(tenantPolicy),
      planPolicy: plan ? planDefaultPolicy(plan) : null,
    });

    return {
      routeId: route._id.toString(),
      tenantId: route.tenant.toString(),
      serviceId: route.service._id.toString(),
      serviceName: route.service.name,
      baseUrl: route.service.baseUrl,
      timeoutMs: route.service.timeoutMs,
      name: route.name,
      pathPrefix: route.pathPrefix,
      methods: route.methods,
      stripPrefix: route.stripPrefix,
      policy,
      policySource: source,
      monthlyQuota: plan ? plan.monthlyQuota : null,
    };
  });
}
