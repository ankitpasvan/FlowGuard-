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

export default function IpBlocksPage({ tenantId }) {
  const [blocks, setBlocks] = useState([]);
  const [audit, setAudit] = useState([]);
  const [form, setForm] = useState({ ip: '', reason: '', durationMinutes: '' });
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api(`/api/v1/tenants/${tenantId}/ip-blocks`)
      .then((data) => setBlocks(data.ipBlocks || []))
      .catch((err) => setError(err.message));
    api(`/api/v1/tenants/${tenantId}/audit-logs`)
      .then((data) => setAudit(data.auditLogs || []))
      .catch(() => {});
  }, [tenantId]);

  useEffect(load, [load]);

  async function create(event) {
    event.preventDefault();
    try {
      await api(`/api/v1/tenants/${tenantId}/ip-blocks`, {
        method: 'POST',
        body: JSON.stringify({
          ip: form.ip,
          reason: form.reason || undefined,
          durationMinutes: form.durationMinutes ? Number(form.durationMinutes) : undefined,
        }),
      });
      setForm({ ip: '', reason: '', durationMinutes: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function revoke(blockId) {
    await api(`/api/v1/tenants/${tenantId}/ip-blocks/${blockId}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-5">
      <ErrorBox message={error} />
      <Card title="Block an IP">
        <form onSubmit={create} className="grid gap-3 md:grid-cols-4">
          <input
            className={inputClass}
            placeholder="IP address, jaise 203.0.113.10"
            value={form.ip}
            onChange={(e) => setForm({ ...form, ip: e.target.value })}
            required
          />
          <input
            className={inputClass}
            placeholder="Reason (optional)"
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
          <input
            className={inputClass}
            type="number"
            min="1"
            placeholder="Duration minutes (blank = permanent)"
            value={form.durationMinutes}
            onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
          />
          <button className={buttonClass}>Block IP</button>
        </form>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="IP blocks">
          {blocks.length ? (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2">IP</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Expires</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {blocks.map((block) => (
                  <tr key={block._id} className="border-b border-slate-50">
                    <td className="py-2.5 font-mono text-xs">{block.ip}</td>
                    <td><Badge>{block.source}</Badge></td>
                    <td>
                      <Badge tone={block.status === 'active' ? 'red' : 'slate'}>
                        {block.status}
                      </Badge>
                    </td>
                    <td>
                      {block.expiresAt ? new Date(block.expiresAt).toLocaleString() : 'Permanent'}
                    </td>
                    <td className="text-right">
                      {block.status === 'active' ? (
                        <button className={ghostButtonClass} onClick={() => revoke(block._id)}>
                          Unblock
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty text="Koi IP block nahi hai." />
          )}
        </Card>

        <Card title="Audit log">
          {audit.length ? (
            <ul className="space-y-2.5 text-sm">
              {audit.slice(0, 12).map((entry) => (
                <li key={entry._id} className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-slate-700">{entry.action}</span>
                  <span className="text-xs text-slate-400">
                    {new Date(entry.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty text="Audit entries nahi hain." />
          )}
        </Card>
      </div>
    </div>
  );
}
