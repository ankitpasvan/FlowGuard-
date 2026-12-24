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

export default function SettingsPage({ tenantId, tenant }) {
  const [members, setMembers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({ email: '', role: 'member' });
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api(`/api/v1/tenants/${tenantId}/members`)
      .then((data) => setMembers(data.members || []))
      .catch((err) => setError(err.message));
    api('/api/v1/plans')
      .then((data) => setPlans(data.plans || []))
      .catch(() => {});
  }, [tenantId]);

  useEffect(load, [load]);

  async function addMember(event) {
    event.preventDefault();
    try {
      await api(`/api/v1/tenants/${tenantId}/members`, {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm({ email: '', role: 'member' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeMember(userId) {
    await api(`/api/v1/tenants/${tenantId}/members/${userId}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-5">
      <ErrorBox message={error} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Tenant">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Name</dt>
              <dd className="font-medium">{tenant?.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Slug</dt>
              <dd className="font-mono text-xs">{tenant?.slug}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Plan</dt>
              <dd><Badge tone="green">{tenant?.plan}</Badge></dd>
            </div>
          </dl>
        </Card>

        <Card title="Team members">
          <form onSubmit={addMember} className="mb-4 flex gap-2">
            <input
              className={inputClass}
              placeholder="Member email (registered user)"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            <select
              className="rounded-xl border border-slate-300 px-2 text-sm"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="admin">admin</option>
              <option value="member">member</option>
              <option value="viewer">viewer</option>
            </select>
            <button className={buttonClass}>Add</button>
          </form>
          {members.length ? (
            <ul className="divide-y divide-slate-50 text-sm">
              {members.map((member) => (
                <li key={member._id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">{member.user?.name}</p>
                    <p className="text-xs text-slate-500">{member.user?.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{member.role}</Badge>
                    {member.role !== 'owner' ? (
                      <button
                        className={ghostButtonClass}
                        onClick={() => removeMember(member.user?._id)}
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty text="Members could not be loaded." />
          )}
        </Card>
      </div>

      <Card title="Plans">
        <div className="grid gap-4 md:grid-cols-4">
          {plans.map((plan) => (
            <div
              key={plan._id}
              className={`rounded-2xl border p-4 ${
                tenant?.plan === plan.slug
                  ? 'border-emerald-600 bg-emerald-50'
                  : 'border-slate-200'
              }`}
            >
              <p className="font-semibold text-slate-900">{plan.name}</p>
              <p className="mt-1 text-2xl font-bold">₹{plan.priceMonthlyInr}<span className="text-xs font-normal text-slate-500">/month</span></p>
              <p className="mt-2 text-xs text-slate-600">
                {plan.requestsPerMinute} req/min · {plan.monthlyQuota.toLocaleString()} monthly quota
              </p>
              {tenant?.plan === plan.slug ? <Badge tone="green">Current plan</Badge> : null}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
