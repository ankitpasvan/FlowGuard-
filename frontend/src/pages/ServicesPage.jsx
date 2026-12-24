import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import {
  Badge,
  Card,
  Empty,
  ErrorBox,
  buttonClass,
  ghostButtonClass,
  inputClass,
} from '../components/ui.jsx';

export default function ServicesPage({ tenantId }) {
  const [services, setServices] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [serviceForm, setServiceForm] = useState({ name: '', baseUrl: '' });
  const [routeForm, setRouteForm] = useState({
    serviceId: '',
    name: '',
    pathPrefix: '/api',
    stripPrefix: true,
  });
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api(`/api/v1/tenants/${tenantId}/services`)
      .then((data) => setServices(data.services || []))
      .catch((err) => setError(err.message));
    api(`/api/v1/tenants/${tenantId}/routes`)
      .then((data) => setRoutes(data.routes || []))
      .catch(() => {});
  }, [tenantId]);

  useEffect(load, [load]);

  async function createService(event) {
    event.preventDefault();
    try {
      await api(`/api/v1/tenants/${tenantId}/services`, {
        method: 'POST',
        body: JSON.stringify(serviceForm),
      });
      setServiceForm({ name: '', baseUrl: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createRoute(event) {
    event.preventDefault();
    try {
      await api(`/api/v1/tenants/${tenantId}/routes`, {
        method: 'POST',
        body: JSON.stringify({ ...routeForm, methods: ['ALL'] }),
      });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(kind, id) {
    await api(`/api/v1/tenants/${tenantId}/${kind}/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-5">
      <ErrorBox message={error} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Backend services">
          <form onSubmit={createService} className="mb-4 grid gap-3">
            <input
              className={inputClass}
              placeholder="Service name"
              value={serviceForm.name}
              onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
              required
            />
            <div className="flex gap-2">
              <input
                className={inputClass}
                placeholder="Base URL, jaise http://localhost:4002"
                value={serviceForm.baseUrl}
                onChange={(e) => setServiceForm({ ...serviceForm, baseUrl: e.target.value })}
                required
              />
              <button className={buttonClass}>Add</button>
            </div>
          </form>
          {services.length ? (
            <ul className="divide-y divide-slate-50 text-sm">
              {services.map((service) => (
                <li key={service._id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">{service.name}</p>
                    <p className="font-mono text-xs text-slate-500">{service.baseUrl}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="green">{service.status}</Badge>
                    <button
                      className={ghostButtonClass}
                      onClick={() => remove('services', service._id)}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty text="No services yet. Add a backend service to get started." />
          )}
        </Card>

        <Card title="Gateway routes">
          <form onSubmit={createRoute} className="mb-4 grid gap-3">
            <select
              className={inputClass}
              value={routeForm.serviceId}
              onChange={(e) => setRouteForm({ ...routeForm, serviceId: e.target.value })}
              required
            >
              <option value="">Service chuno</option>
              {services.map((service) => (
                <option key={service._id} value={service._id}>
                  {service.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                className={inputClass}
                placeholder="Route name"
                value={routeForm.name}
                onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })}
                required
              />
              <input
                className={inputClass}
                placeholder="/api"
                value={routeForm.pathPrefix}
                onChange={(e) => setRouteForm({ ...routeForm, pathPrefix: e.target.value })}
                required
              />
              <button className={buttonClass}>Add</button>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={routeForm.stripPrefix}
                onChange={(e) => setRouteForm({ ...routeForm, stripPrefix: e.target.checked })}
              />
              Strip prefix before forwarding
            </label>
          </form>
          {routes.length ? (
            <ul className="divide-y divide-slate-50 text-sm">
              {routes.map((route) => (
                <li key={route._id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">{route.name}</p>
                    <p className="font-mono text-xs text-slate-500">
                      {route.pathPrefix}/* {route.stripPrefix ? '(strip)' : ''}
                    </p>
                  </div>
                  <button className={ghostButtonClass} onClick={() => remove('routes', route._id)}>
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty text="No routes configured." />
          )}
        </Card>
      </div>
    </div>
  );
}
