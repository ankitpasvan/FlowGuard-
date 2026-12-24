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

const ALGORITHMS = ['token-bucket', 'fixed-window', 'sliding-window', 'leaky-bucket'];

export default function PoliciesPage({ tenantId }) {
  const [policies, setPolicies] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [form, setForm] = useState({
    scopeType: 'tenant',
    scopeId: '',
    algorithm: 'token-bucket',
    limit: 100,
    windowMs: 60000,
  });
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api(`/api/v1/tenants/${tenantId}/policies`)
      .then((data) => setPolicies(data.policies || []))
      .catch((err) => setError(err.message));
    api(`/api/v1/tenants/${tenantId}/routes`)
      .then((data) => setRoutes(data.routes || []))
      .catch(() => {});
  }, [tenantId]);

  useEffect(load, [load]);

  async function create(event) {
    event.preventDefault();
    try {
      await api(`/api/v1/tenants/${tenantId}/policies`, {
        method: 'POST',
        body: JSON.stringify({
          scopeType: form.scopeType,
          scopeId: form.scopeType === 'tenant' ? null : form.scopeId,
          algorithm: form.algorithm,
          limit: Number(form.limit),
          windowMs: Number(form.windowMs),
        }),
      });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(policyId) {
    await api(`/api/v1/tenants/${tenantId}/policies/${policyId}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-5">
      <ErrorBox message={error} />
      <Card title="Create rate-limit policy">
        <form onSubmit={create} className="grid gap-3 md:grid-cols-5">
          <select
            className={inputClass}
            value={form.scopeType}
            onChange={(e) => setForm({ ...form, scopeType: e.target.value })}
          >
            <option value="tenant">Tenant scope</option>
            <option value="route">Route scope</option>
          </select>
          {form.scopeType === 'route' ? (
            <select
              className={inputClass}
              value={form.scopeId}
              onChange={(e) => setForm({ ...form, scopeId: e.target.value })}
              required
            >
              <option value="">Route chuno</option>
              {routes.map((route) => (
                <option key={route._id} value={route._id}>
                  {route.name} ({route.pathPrefix})
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center text-sm text-slate-500">Poore tenant par lagegi</div>
          )}
          <select
            className={inputClass}
            value={form.algorithm}
            onChange={(e) => setForm({ ...form, algorithm: e.target.value })}
          >
            {ALGORITHMS.map((algorithm) => (
              <option key={algorithm} value={algorithm}>
                {algorithm}
              </option>
            ))}
          </select>
          <input
            className={inputClass}
            type="number"
            min="1"
            placeholder="Limit"
            value={form.limit}
            onChange={(e) => setForm({ ...form, limit: e.target.value })}
            required
          />
          <div className="flex gap-2">
            <input
              className={inputClass}
              type="number"
              min="1000"
              placeholder="Window ms"
              value={form.windowMs}
              onChange={(e) => setForm({ ...form, windowMs: e.target.value })}
              required
            />
            <button className={buttonClass}>Create</button>
          </div>
        </form>
        <p className="mt-3 text-xs text-slate-500">
          Precedence: API key policy &gt; route policy &gt; tenant policy &gt; plan default.
          The adaptive limiter may reduce the effective limit based on backend health.
        </p>
      </Card>

      <Card title="Policies">
        {policies.length ? (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2">Scope</th>
                <th>Algorithm</th>
                <th>Limit</th>
                <th>Window</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {policies.map((policy) => (
                <tr key={policy._id} className="border-b border-slate-50">
                  <td className="py-2.5 font-medium capitalize">{policy.scopeType}</td>
                  <td>{policy.algorithm}</td>
                  <td>{policy.limit}</td>
                  <td>{policy.windowMs / 1000}s</td>
                  <td><Badge tone="green">{policy.status}</Badge></td>
                  <td className="text-right">
                    <button className={ghostButtonClass} onClick={() => remove(policy._id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No custom policies. The plan default limit is currently applied." />
        )}
      </Card>
    </div>
  );
}
