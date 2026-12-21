import { useCallback, useEffect, useState } from 'react';
import { api, getToken } from './services/api.js';
import { ErrorBox, buttonClass, inputClass } from './components/ui.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import ApiKeysPage from './pages/ApiKeysPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import IpBlocksPage from './pages/IpBlocksPage.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import PoliciesPage from './pages/PoliciesPage.jsx';
import ServicesPage from './pages/ServicesPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

const NAV = [
  { id: 'overview', label: 'Overview' },
  { id: 'analytics', label: 'Traffic Analytics' },
  { id: 'keys', label: 'API Keys' },
  { id: 'policies', label: 'Policies' },
  { id: 'ip-blocks', label: 'IP Blocks' },
  { id: 'services', label: 'Services' },
  { id: 'settings', label: 'Tenant Settings' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [tenants, setTenants] = useState([]);
  const [tenantId, setTenantId] = useState(localStorage.getItem('fg_tenant') || '');
  const [page, setPage] = useState('overview');
  const [newTenant, setNewTenant] = useState('');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(() => !getToken());

  const loadTenants = useCallback(async () => {
    const data = await api('/api/v1/tenants');
    const list = data.tenants || [];
    setTenants(list);
    if (list.length && !list.some((item) => item.tenant._id === tenantId)) {
      setTenantId(list[0].tenant._id);
      localStorage.setItem('fg_tenant', list[0].tenant._id);
    }
  }, [tenantId]);

  useEffect(() => {
    if (!getToken()) return;
    api('/api/v1/auth/me')
      .then(async (data) => {
        setUser(data.user);
        await loadTenants();
      })
      .catch(() => localStorage.removeItem('fg_token'))
      .finally(() => setReady(true));
  }, [loadTenants]);

  async function handleAuth(authUser) {
    setUser(authUser);
    await loadTenants();
  }

  async function createTenant(event) {
    event.preventDefault();
    try {
      const data = await api('/api/v1/tenants', {
        method: 'POST',
        body: JSON.stringify({ name: newTenant }),
      });
      setNewTenant('');
      setTenantId(data.tenant._id);
      localStorage.setItem('fg_tenant', data.tenant._id);
      await loadTenants();
    } catch (err) {
      setError(err.message);
    }
  }

  function logout() {
    localStorage.removeItem('fg_token');
    localStorage.removeItem('fg_tenant');
    setUser(null);
    setTenants([]);
    setTenantId('');
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">
        Loading FlowGuard...
      </div>
    );
  }

  if (!user) return <AuthPage onAuth={handleAuth} />;

  const currentTenant = tenants.find((item) => item.tenant._id === tenantId)?.tenant;

  return (
    <div className="flex min-h-screen bg-slate-100">
      <aside className="flex w-64 shrink-0 flex-col bg-slate-950 text-slate-300">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 font-bold text-white">
            F
          </div>
          <div>
            <p className="font-bold text-white">FlowGuard</p>
            <p className="text-xs text-slate-400">API protection</p>
          </div>
        </div>

        <div className="px-4 pb-4">
          <label className="mb-1 block text-xs uppercase tracking-wide text-slate-500">
            Tenant
          </label>
          <select
            className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white"
            value={tenantId}
            onChange={(e) => {
              setTenantId(e.target.value);
              localStorage.setItem('fg_tenant', e.target.value);
            }}
          >
            {tenants.map((item) => (
              <option key={item.tenant._id} value={item.tenant._id}>
                {item.tenant.name}
              </option>
            ))}
          </select>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {NAV.map((item) => (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium ${
                page === item.id
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="border-t border-slate-800 px-5 py-4">
          <p className="truncate text-sm font-medium text-white">{user.name}</p>
          <p className="truncate text-xs text-slate-400">{user.email}</p>
          <button onClick={logout} className="mt-3 text-xs font-medium text-slate-400 hover:text-white">
            Sign out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-8 py-7">
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">
            {NAV.find((item) => item.id === page)?.label}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {currentTenant
              ? `${currentTenant.name} · ${currentTenant.plan} plan`
              : 'Pehla tenant banao'}
          </p>
        </header>

        <ErrorBox message={error} />

        {!tenantId ? (
          <form
            onSubmit={createTenant}
            className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="mb-1 font-semibold text-slate-900">Create your tenant</h2>
            <p className="mb-4 text-sm text-slate-500">
              Tenant tumhari company/workspace hai. API keys, policies sab iske andar rahenge.
            </p>
            <input
              className={inputClass}
              placeholder="Tenant name"
              value={newTenant}
              onChange={(e) => setNewTenant(e.target.value)}
              required
            />
            <button className={`${buttonClass} mt-3 w-full`}>Create tenant</button>
          </form>
        ) : (
          <>
            {page === 'overview' ? <OverviewPage tenantId={tenantId} /> : null}
            {page === 'analytics' ? <AnalyticsPage tenantId={tenantId} /> : null}
            {page === 'keys' ? <ApiKeysPage tenantId={tenantId} /> : null}
            {page === 'policies' ? <PoliciesPage tenantId={tenantId} /> : null}
            {page === 'ip-blocks' ? <IpBlocksPage tenantId={tenantId} /> : null}
            {page === 'services' ? <ServicesPage tenantId={tenantId} /> : null}
            {page === 'settings' ? (
              <SettingsPage tenantId={tenantId} tenant={currentTenant} />
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
