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

export default function ApiKeysPage({ tenantId }) {
  const [keys, setKeys] = useState([]);
  const [name, setName] = useState('');
  const [plainKey, setPlainKey] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api(`/api/v1/tenants/${tenantId}/api-keys`)
      .then((data) => setKeys(data.apiKeys || []))
      .catch((err) => setError(err.message));
  }, [tenantId]);

  useEffect(load, [load]);

  async function create(event) {
    event.preventDefault();
    try {
      const data = await api(`/api/v1/tenants/${tenantId}/api-keys`, {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      setPlainKey(data.plainKey);
      setName('');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function act(keyId, action) {
    try {
      if (action === 'revoke') {
        await api(`/api/v1/tenants/${tenantId}/api-keys/${keyId}`, { method: 'DELETE' });
      } else {
        const data = await api(`/api/v1/tenants/${tenantId}/api-keys/${keyId}/rotate`, {
          method: 'POST',
        });
        setPlainKey(data.plainKey);
      }
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <ErrorBox message={error} />
      {plainKey ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">
            This API key is shown only once. Copy it now and store it securely.
          </p>
          <code className="mt-2 block break-all rounded-lg bg-white px-3 py-2 text-xs">
            {plainKey}
          </code>
          <button className={`${ghostButtonClass} mt-3`} onClick={() => setPlainKey('')}>
            Maine copy kar liya
          </button>
        </div>
      ) : null}

      <Card title="Create API key">
        <form onSubmit={create} className="flex gap-3">
          <input
            className={inputClass}
            placeholder="Key name, jaise Production App"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <button className={buttonClass}>Create</button>
        </form>
      </Card>

      <Card title="API keys">
        {keys.length ? (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2">Name</th>
                <th>Prefix</th>
                <th>Status</th>
                <th>Last used</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {keys.map((key) => (
                <tr key={key._id} className="border-b border-slate-50">
                  <td className="py-2.5 font-medium text-slate-900">{key.name}</td>
                  <td className="font-mono text-xs">{key.prefix}</td>
                  <td>
                    <Badge tone={key.status === 'active' ? 'green' : 'red'}>{key.status}</Badge>
                  </td>
                  <td>{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : 'Never'}</td>
                  <td className="space-x-2 text-right">
                    <button className={ghostButtonClass} onClick={() => act(key._id, 'rotate')}>
                      Rotate
                    </button>
                    <button className={ghostButtonClass} onClick={() => act(key._id, 'revoke')}>
                      Revoke
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No API keys yet. Create your first key above." />
        )}
      </Card>
    </div>
  );
}
