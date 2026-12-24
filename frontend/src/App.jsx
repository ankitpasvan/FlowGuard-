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
import ThemeControls from './components/ThemeControls.jsx';

const NAV = [
  { id: 'overview', label: 'Overview', icon: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z' },
  { id: 'analytics', label: 'Traffic Analytics', icon: 'M4 20V10M10 20V4M16 20v-8M22 20H2' },
  { id: 'keys', label: 'API Keys', icon: 'M14 10a4 4 0 1 0-4 4c.5 0 1-.1 1.4-.4L13 15h3v3h3v3h3v-3l-6.6-6.6c.3-.4.6-.9.6-1.4z' },
  { id: 'policies', label: 'Policies', icon: 'M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z' },
  { id: 'ip-blocks', label: 'IP Blocks', icon: 'M5 5l14 14M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' },
  { id: 'services', label: 'Services', icon: 'M4 6h16M4 12h16M4 18h16M7 6h.01M7 12h.01M7 18h.01' },
  { id: 'settings', label: 'Tenant Settings', icon: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z' },
];

function NavIcon({ path }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px] shrink-0">
      <path d={path} />
    </svg>
  );
}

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
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-slate-300">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-white text-[15px] font-bold text-slate-950">
            F
          </div>
          <div>
            <p className="font-bold text-white">FlowGuard</p>
            <p className="text-xs text-slate-400">API protection platform</p>
          </div>
        </div>

        <div className="px-4 pb-4">
          <label className="mb-1 block text-xs uppercase tracking-wide text-slate-500">
            Tenant
          </label>
          <select
            className="w-full rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-slate-600"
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
              className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium ${
                page === item.id
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <NavIcon path={item.icon} />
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

      <main className="min-w-0 flex-1 px-8 py-7 lg:px-10">
        <header className="mb-6 flex items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
          <h1 className="text-[22px] font-semibold text-slate-900">
            {NAV.find((item) => item.id === page)?.label}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {currentTenant
              ? `${currentTenant.name} · ${currentTenant.plan} plan`
              : 'Create a tenant to get started'}
          </p>
          </div>
          <ThemeControls />
        </header>

        <ErrorBox message={error} />

        {!tenantId ? (
          <form
            onSubmit={createTenant}
            className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="mb-1 font-semibold text-slate-900">Create your tenant</h2>
            <p className="mb-4 text-sm text-slate-500">
              A tenant is your workspace. API keys, policies and services are managed within it.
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
