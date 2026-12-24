import { useEffect, useState } from 'react';
import { api, gatewayStatus } from '../services/api.js';
import { Badge, Card, Empty, ErrorBox, Stat } from '../components/ui.jsx';

export default function OverviewPage({ tenantId }) {
  const [summary, setSummary] = useState(null);
  const [gateway, setGateway] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/api/v1/tenants/${tenantId}/analytics/summary`)
      .then(setSummary)
      .catch((err) => setError(err.message));
    gatewayStatus().then(setGateway).catch(() => setGateway(null));
  }, [tenantId]);

  if (!summary && !error) return <p className="text-sm text-slate-500">Loading overview...</p>;

  return (
    <div className="space-y-5">
      <ErrorBox message={error} />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <Stat label="Total requests" value={summary?.totalRequests ?? 0} />
        <Stat label="Errors (5xx)" value={summary?.totalErrors ?? 0} tone="red" />
        <Stat label="Rate limited" value={summary?.totalRateLimited ?? 0} tone="amber" hint="429 responses" />
        <Stat label="IP blocked" value={summary?.totalBlocked ?? 0} tone="ink" hint="403 responses" />
        <Stat
          label="Avg latency"
          value={`${summary?.averageLatencyMs ?? 0} ms`}
          hint="Real gateway traffic se"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Traffic by route">
          {summary?.byRoute?.length ? (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2">Route</th>
                  <th>Requests</th>
                  <th>Errors</th>
                  <th>Avg latency</th>
                </tr>
              </thead>
              <tbody>
                {summary.byRoute.map((route) => (
                  <tr key={route.routeId} className="border-b border-slate-50">
                    <td className="py-2.5 font-medium text-slate-900">{route.routeName}</td>
                    <td>{route.requestCount}</td>
                    <td>{route.errorCount}</td>
                    <td>{route.averageLatencyMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty text="No traffic recorded yet. Requests through the gateway will appear here." />
          )}
        </Card>

        <Card title="Gateway status">
          {gateway ? (
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Routes loaded</dt>
                <dd className="font-medium">{gateway.routeCount}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Rate limit fail mode</dt>
                <dd><Badge>{gateway.rateLimitFailMode}</Badge></dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Snapshot updated</dt>
                <dd className="font-medium">
                  {gateway.snapshotGeneratedAt
                    ? new Date(gateway.snapshotGeneratedAt).toLocaleTimeString()
                    : '-'}
                </dd>
              </div>
              <div>
                <dt className="mb-2 text-slate-500">Circuit breakers</dt>
                {Object.keys(gateway.circuits || {}).length ? (
                  Object.entries(gateway.circuits).map(([id, circuit]) => (
                    <div key={id} className="flex justify-between py-1">
                      <span className="font-mono text-xs text-slate-500">{id.slice(-8)}</span>
                      <Badge tone={circuit.state === 'CLOSED' ? 'green' : 'red'}>
                        {circuit.state}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">Pehli request ke baad dikhega</p>
                )}
              </div>
            </dl>
          ) : (
            <Empty text="Gateway is unreachable. Start the gateway service on port 4000." />
          )}
        </Card>
      </div>
    </div>
  );
}
