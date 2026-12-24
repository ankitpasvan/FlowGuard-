import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { Card, Empty, ErrorBox } from '../components/ui.jsx';

export default function AnalyticsPage({ tenantId }) {
  const [series, setSeries] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/api/v1/tenants/${tenantId}/analytics/timeseries`)
      .then((data) => setSeries(data.series || []))
      .catch((err) => setError(err.message));
  }, [tenantId]);

  const max = Math.max(1, ...series.map((point) => point.requestCount));

  return (
    <div className="space-y-5">
      <ErrorBox message={error} />
      <Card title="Hourly traffic (Kafka aggregates)">
        {series.length ? (
          <div className="flex h-56 items-end gap-2">
            {series.map((point) => (
              <div key={point.hour} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-xs font-medium text-slate-700">{point.requestCount}</span>
                <div
                  className="w-full rounded-t-lg bg-emerald-600"
                  style={{ height: `${Math.max(4, (point.requestCount / max) * 170)}px` }}
                  title={`${point.requestCount} requests, ${point.errorCount} errors`}
                />
                <span className="text-[10px] text-slate-400">
                  {new Date(point.hour).toLocaleTimeString([], { hour: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <Empty text="No analytics data yet. Hourly aggregates will appear after gateway traffic is processed." />
        )}
      </Card>

      {series.length ? (
        <Card title="Hourly detail">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2">Hour</th>
                <th>Requests</th>
                <th>Errors</th>
                <th>Rate limited</th>
                <th>Blocked</th>
              </tr>
            </thead>
            <tbody>
              {series.map((point) => (
                <tr key={point.hour} className="border-b border-slate-50">
                  <td className="py-2.5">{new Date(point.hour).toLocaleString()}</td>
                  <td>{point.requestCount}</td>
                  <td>{point.errorCount}</td>
                  <td>{point.rateLimitedCount}</td>
                  <td>{point.blockedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}
    </div>
  );
}
