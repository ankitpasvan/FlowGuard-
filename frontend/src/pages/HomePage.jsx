import { useEffect, useState } from 'react';
import { checkControlPlaneHealth } from '../services/healthService.js';

export default function HomePage() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    checkControlPlaneHealth()
      .then(setHealth)
      .catch(() => {
        setError('Control plane is not reachable yet. Start the backend control-plane service.');
      });
  }, []);

  return (
    <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl">
        <p className="text-sm font-medium uppercase tracking-[0.25em] text-slate-400">
          Phase 1
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white">
          Foundation skeleton is ready.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">
          Frontend and backend are separated. Backend services for gateway,
          control plane, analytics worker and sample backend are created with
          health endpoints and shared foundation utilities.
        </p>
        <p className="mt-4 text-sm leading-6 text-slate-400">
          Dashboard features will be built in Phase 9 after the backend core is ready.
          This page intentionally shows only real Phase 1 status.
        </p>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl">
        <h2 className="text-lg font-semibold text-white">Control Plane Health</h2>
        {health ? (
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Service</dt>
              <dd className="font-medium text-slate-100">{health.service}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Status</dt>
              <dd className="font-medium text-emerald-300">{health.status}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Phase</dt>
              <dd className="font-medium text-slate-100">{health.phase}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-5 text-sm leading-6 text-amber-200">
            {error || 'Checking control-plane health...'}
          </p>
        )}
      </div>
    </section>
  );
}
