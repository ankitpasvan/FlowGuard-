import { asyncHandler } from '../../common/utils/asyncHandler.js';
import {
  createRoute,
  createService,
  deleteRoute,
  deleteService,
  listRoutes,
  listServices,
  updateRoute,
  updateService,
} from './registry.service.js';

export const createServiceHandler = asyncHandler(async (req, res) => {
  const service = await createService(req.tenantId, req.user.id, req.body);
  res.status(201).json({ success: true, data: { service } });
});

export const listServicesHandler = asyncHandler(async (req, res) => {
  const services = await listServices(req.tenantId);
  res.status(200).json({ success: true, data: { services } });
});

export const updateServiceHandler = asyncHandler(async (req, res) => {
  const service = await updateService(req.tenantId, req.params.serviceId, req.body);
  res.status(200).json({ success: true, data: { service } });
});

export const deleteServiceHandler = asyncHandler(async (req, res) => {
  await deleteService(req.tenantId, req.params.serviceId);
  res.status(200).json({ success: true, data: { deleted: true } });
});

export const createRouteHandler = asyncHandler(async (req, res) => {
  const route = await createRoute(req.tenantId, req.user.id, req.body);
  res.status(201).json({ success: true, data: { route } });
});

export const listRoutesHandler = asyncHandler(async (req, res) => {
  const routes = await listRoutes(req.tenantId);
  res.status(200).json({ success: true, data: { routes } });
});

export const updateRouteHandler = asyncHandler(async (req, res) => {
  const route = await updateRoute(req.tenantId, req.params.routeId, req.body);
  res.status(200).json({ success: true, data: { route } });
});

export const deleteRouteHandler = asyncHandler(async (req, res) => {
  await deleteRoute(req.tenantId, req.params.routeId);
  res.status(200).json({ success: true, data: { deleted: true } });
});
