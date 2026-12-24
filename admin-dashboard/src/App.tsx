import { useEffect, useMemo, useState } from 'react';

type Order = {
  id: string;
  orderNumber: string;
  vendor: string;
  customerArea: string;
  status: string;
  total: number;
  riderPay: number;
  cod: number;
};

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
const filters = ['All', 'confirmation_pending', 'preparing', 'rider_assigned', 'delivered'];

const fallbackOrders: Order[] = []; // live PostgreSQL only; no invented orders




function money(value: number) {
  return `Rs ${value.toLocaleString('en-PK')}`;
}
function statusLabel(status: string) {
  return status.replace(/_/g, ' ');
}

type RoleView = 'admin' | 'country' | 'city' | 'manager';
const roleViews: Record<RoleView, { title: string; scope: string; can: string[]; cannot: string[]; rows: Array<[string, string, string]> }> = {
  admin: { title: 'Admin Dashboard', scope: 'Overall owner · all countries and cities',
    can: ['Full access: set service charges, commission and tax config (MSR 4096 gate + audit)', 'Payout approve/mark-paid (96 gate)', 'Role assign (96 gate)', 'Audit logs, finance, system settings'],
    cannot: ['No high-risk action without 96 approval'],
    rows: [['Pakistan', '1 city pilot · Lahore', 'Active pilot'], ['UAE', 'Future country', 'Not launched']] },
  country: { title: 'Country Dashboard — Pakistan', scope: 'Own country only · no access to other countries',
    can: ['Cities and city managers', 'Country reports, COD/payout totals', 'Country rules/tax settings (design)'],
    cannot: ['Data from other countries', 'Setting service charges, commission or tax — admin only, with the 96 gate'],
    rows: [['Lahore', 'Johar Town Phase 1/2 pilot', 'Pilot'], ['Karachi', 'Future city', 'Not launched']] },
  city: { title: 'City Dashboard — Lahore', scope: 'Own city only · no access to other cities',
    can: ['City vendors/riders/zones', 'Zones, city reports', 'City COD/payout totals (read)'],
    cannot: ['Country/global rules change', 'Payout approve/mark-paid'],
    rows: [['Johar Town Phase 1/2', 'Max 4 km · COD only', 'Pilot zone'], ['Other zones', 'After approval', 'Locked']] },
  manager: { title: 'Vendor Manager Dashboard — Restaurant Staff', scope: 'Under the vendor owner · owner-granted branch(es) only',
    can: ['Own branch orders, menu and ready status (with owner permission)', 'Staff view', 'All-branch access only if the owner grants it'],
    cannot: ['Data from other branches or vendors', 'Changing payout account, commission or owner', 'Granting admin, country or city access', 'Platform COD and payout queues'],
    rows: [['Hadia J2 Main', 'Manager: this branch only', 'Owner-granted'], ['Hadia G1 Branch', 'Hidden from manager unless the owner grants all-branch access', 'Hidden']] },
};

export default function App() {
  const [orders, setOrders] = useState<Order[]>(fallbackOrders);
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'fallback'>('checking');
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [drawer, setDrawer] = useState(false);
  const [nav, setNav] = useState('Dashboard');
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const [approvedPayouts, setApprovedPayouts] = useState<string[]>([]);
  // Admin token: sessionStorage only with expiry, never localStorage.
  const [token, setToken] = useState(() => {
    const saved = sessionStorage.getItem('dropoo_admin_token') ?? '';
    const expiry = Number(sessionStorage.getItem('dropoo_admin_token_expiry') ?? 0);
    if (saved && expiry > Date.now()) return saved;
    sessionStorage.removeItem('dropoo_admin_token');
    sessionStorage.removeItem('dropoo_admin_token_expiry');
    return '';
  });
  const [email, setEmail] = useState('admin@dropoo.local');
  const [password, setPassword] = useState('');
  const [loginMessage, setLoginMessage] = useState(token ? 'Admin token saved.' : 'Sign in as admin for live backend data. Nothing is shown before sign-in.');
  const [backendPayouts, setBackendPayouts] = useState<any[] | null>(null);
  const [backendDisputes, setBackendDisputes] = useState<any[] | null>(null);
  const [backendVendors, setBackendVendors] = useState<any[] | null>(null);
  const [backendRiders, setBackendRiders] = useState<any[] | null>(null);
  const [msrApprover, setMsrApprover] = useState('');
  const [msrToken, setMsrToken] = useState('');
  const [disputeBusy, setDisputeBusy] = useState('');
  const [recon, setRecon] = useState<any[] | null>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [roleView, setRoleView] = useState<RoleView>('admin');
  const [taxConfig, setTaxConfig] = useState<any>(null);
  const [rates, setRates] = useState<any>(null);
  const [taxForm, setTaxForm] = useState({ praCash: '16', praDigital: '8', fbrCodAtl: '2', fbrCodNonAtl: '4', fbrDigitalAtl: '1', fbrDigitalNonAtl: '2' });
  const [ratesForm, setRatesForm] = useState({ homeKitchen: '8', bakery: '8', smallRestaurant: '10', mealPlan: '5', serviceFee: '4', serviceMin: '20', serviceMax: '75' });

  const api = async (path: string, init: RequestInit = {}, value = token) => {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${value}`, ...(init.headers ?? {}) },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error?.message ?? `API ${response.status}`);
    return data;
  };

  const loadBackend = async (value = token) => {
    if (!value) { setApiStatus('fallback'); return; }
    try {
      const [ordersData, dash, payoutData, disputeData, reconData, taxData, feeData, vendorData, riderData] = await Promise.all([
        api('/api/v1/admin/orders', {}, value),
        api('/api/v1/admin/dashboard', {}, value),
        api('/api/v1/admin/payouts', {}, value),
        api('/api/v1/admin/disputes', {}, value),
        api('/api/v1/admin/cod-reconciliation', {}, value),
        api('/api/v1/admin/tax-config', {}, value),
        api('/api/v1/admin/fee-rules', {}, value),
        api('/api/v1/admin/vendors', {}, value),
        api('/api/v1/admin/riders', {}, value).catch(() => ({ data: [] })),
      ]);
      setBackendVendors(vendorData.data ?? []); setBackendRiders(riderData.data ?? []);
      setTaxConfig(taxData.data); setRates(feeData.rates);
      if (taxData.data) setTaxForm({
        praCash: String(taxData.data.praRestaurantSalesTax.cashOrCodRateBps / 100),
        praDigital: String(taxData.data.praRestaurantSalesTax.cardWalletQrRateBps / 100),
        fbrCodAtl: String(taxData.data.fbrEcommerceWithholding.codAtlRateBps / 100),
        fbrCodNonAtl: String(taxData.data.fbrEcommerceWithholding.codNonAtlRateBps / 100),
        fbrDigitalAtl: String(taxData.data.fbrEcommerceWithholding.digitalAtlRateBps / 100),
        fbrDigitalNonAtl: String(taxData.data.fbrEcommerceWithholding.digitalNonAtlRateBps / 100),
      });
      if (feeData.rates) setRatesForm({
        homeKitchen: String(feeData.rates.commissionBps.home_kitchen / 100),
        bakery: String(feeData.rates.commissionBps.bakery / 100),
        smallRestaurant: String(feeData.rates.commissionBps.small_restaurant / 100),
        mealPlan: String(feeData.rates.commissionBps.meal_plan / 100),
        serviceFee: String(feeData.rates.serviceFee.bps / 100),
        serviceMin: String(feeData.rates.serviceFee.minPaisa / 100),
        serviceMax: String(feeData.rates.serviceFee.maxPaisa / 100),
      });
      setApiStatus('online');
      setDashboard(dash);
      setBackendPayouts(payoutData.data ?? []);
      setBackendDisputes(disputeData.data ?? []);
      setRecon(reconData.data ?? []);
      if (Array.isArray(ordersData.data)) {
        setOrders(ordersData.data.map((order: any, index: number) => ({
          id: order.id ?? String(index),
          orderNumber: order.orderNumber ?? `DRP-${1001 + index}`,
          vendor: order.vendorId ?? 'Vendor',
          customerArea: order.customerArea ?? 'Johar Town',
          status: order.status ?? 'confirmation_pending',
          total: Math.round((order.quote?.totalPaisa ?? 0) / 100),
          riderPay: Math.round((order.riderPayPaisa ?? order.quote?.riderFloorPayPaisa ?? 0) / 100),
          cod: Math.round((order.quote?.totalPaisa ?? 0) / 100),
        })));
      }
    } catch {
      setApiStatus('fallback');
    }
  };

  useEffect(() => { void loadBackend(); }, []);

  const login = async () => {
    try {
      const response = await fetch(`${API_URL}/api/v1/admin/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error?.message ?? 'Login failed');
      sessionStorage.setItem('dropoo_admin_token', data.accessToken);
      sessionStorage.setItem('dropoo_admin_token_expiry', String(Date.now() + 15 * 60 * 1000));
      setToken(data.accessToken);
      setLoginMessage('Admin signed in. Loading backend data.');
      await loadBackend(data.accessToken);
    } catch (error) {
      setLoginMessage(error instanceof Error ? error.message : 'Login failed');
    }
  };


  const dailyReport = async () => {
    if (!token) { setLoginMessage('Sign in as admin for the daily report. No report was downloaded.'); return; }
    try {
      const data = await api('/api/v1/admin/board');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = 'dropoo-daily-report.json'; link.click();
      URL.revokeObjectURL(url);
      setLoginMessage('Daily report downloaded from the production board API.');
    } catch {
      setLoginMessage('Daily report could not be loaded from the backend. Nothing was downloaded.');
    }
  };

  const confirmCod = async (order: Order) => {
    if (!token) { setLoginMessage('Sign in as admin to confirm COD. Nothing was confirmed.'); return; }
    try {
      await api(`/api/v1/admin/orders/${order.id}/confirm-cod`, { method: 'POST', body: JSON.stringify({ reason: 'Confirmed from admin dashboard' }) });
      setConfirmed((current) => [...current, order.id]); // only after backend confirms
      await loadBackend();
    } catch (error) {
      setLoginMessage(error instanceof Error ? error.message : 'Confirm failed');
    }
  };

  const decideDispute = async (dispute: any, action: 'propose' | 'approve' | 'reject') => {
    if (!token) { setLoginMessage('Sign in as admin to decide a dispute. Nothing was changed.'); return; }
    if (disputeBusy) return;
    const reason = window.prompt(action === 'propose'
      ? 'Maker step: reason for proposing this refund (a different checker must approve):'
      : `Checker step: reason to ${action} this refund (maker and checker must differ; approved does not mean paid):`)?.trim();
    if (!reason) { setLoginMessage('No reason entered; dispute was not changed.'); return; }
    setDisputeBusy(dispute.id + action);
    try {
      const result = await api(`/api/v1/admin/disputes/${dispute.id}/decide`, {
        method: 'POST',
        headers: { ...(import.meta.env.DEV ? { 'x-msr96-approval': 'prototype-approved' } : (msrToken ? { 'x-msr96-approval': msrToken, 'x-msr96-approver': msrApprover } : {})) },
        body: JSON.stringify({ action, reason, proposedAmountPaisa: dispute.requestedAmountPaisa }),
      });
      setMsrToken('');
      setLoginMessage(action === 'propose'
        ? 'Refund proposed (maker). A different admin must check and approve it.'
        : `Dispute ${result.status}. ${result.note ?? ''}`);
      await loadBackend();
    } catch (error) {
      setLoginMessage(error instanceof Error ? error.message : 'Dispute decision failed');
    } finally { setDisputeBusy(''); }
  };

  const setVendorStatus = async (vendor: any, status: string) => {
    if (!token) { setLoginMessage('Sign in as admin to approve or suspend a vendor.'); return; }
    if (!window.confirm(`MSR 4096 approval: setting vendor ${vendor.name} to ${status} is high-risk. Device and fingerprint are required. Production fails closed until real MSR 4096 is integrated; local dev uses the labelled prototype gate.`)) return;
    try {
      await api(`/api/v1/admin/vendors/${vendor.id}`, { method: 'PATCH', headers: { ...(import.meta.env.DEV ? { 'x-msr96-approval': 'prototype-approved' } : {}) }, body: JSON.stringify({ status, isOpen: status === 'approved', reason: `Admin ${status} from dashboard` }) });
      setLoginMessage(`Vendor ${vendor.name}: ${status} (MSR 4096 + audit).`);
      await loadBackend();
    } catch (error) { setLoginMessage(error instanceof Error ? error.message : 'Vendor status failed'); }
  };

  const generatePayouts = async () => {
    if (!token) { setLoginMessage('Sign in as admin to generate payouts.'); return; }
    try {
      await api('/api/v1/admin/payouts/generate', { method: 'POST', body: '{}' });
      await loadBackend();
    } catch (error) {
      setLoginMessage(error instanceof Error ? error.message : 'Payout generate failed');
    }
  };

  const approveAndPay = async (payout: any) => {
    // MSR 4096 gate: payout approve/mark-paid is high-risk. This is a prototype
    // prompt; the real device and fingerprint 96 interface connects later.
    if (!window.confirm('MSR 4096 approval: device and fingerprint are required to approve and mark a payout paid. Production fails closed until real MSR 4096 is integrated; local dev uses the labelled prototype gate.')) return;
    if (!token || !payout.id) { setLoginMessage('Sign in as admin. Payout was not approved or paid.'); return; }
    const providerReference = window.prompt('Enter the real bank/provider payment reference. Payout is marked paid only with this record:')?.trim();
    if (!providerReference) { setLoginMessage('No payment reference entered; payout was not marked paid.'); return; }
    try {
      await api(`/api/v1/admin/payouts/${payout.id}/approve`, { method: 'POST', headers: { ...(import.meta.env.DEV ? { 'x-msr96-approval': 'prototype-approved' } : {}) }, body: JSON.stringify({ reason: 'Approved in dashboard with MSR 4096 approval' }) });
      await api(`/api/v1/admin/payouts/${payout.id}/mark-paid`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `dashboard-pay-${payout.id}`, ...(import.meta.env.DEV ? { 'x-msr96-approval': 'prototype-approved' } : {}) },
        body: JSON.stringify({ providerReference }),
      });
      setApprovedPayouts((current) => [...current, payout.id]); // only after backend records payment
      setLoginMessage(`Payout paid and recorded with reference ${providerReference}.`);
      await loadBackend();
    } catch (error) {
      setLoginMessage(error instanceof Error ? error.message : 'Payout failed');
    }
  };

  const saveTaxRates = async () => {
    if (!token) { setLoginMessage('Sign in as admin to set tax and rates.'); return; }
    if (!window.confirm('MSR 4096 approval: admin is changing service charges, commission and tax config. Device and fingerprint are required. Production fails closed until real MSR 4096 is integrated; local dev uses the labelled prototype gate.')) return;
    const pct = (v: string) => Math.round(Number(v) * 100);
    try {
      await api('/api/v1/admin/tax-config', { method: 'PATCH', headers: { ...(import.meta.env.DEV ? { 'x-msr96-approval': 'prototype-approved' } : {}) }, body: JSON.stringify({
        praRestaurantSalesTax: { cashOrCodRateBps: pct(taxForm.praCash), cardWalletQrRateBps: pct(taxForm.praDigital) },
        fbrEcommerceWithholding: { codAtlRateBps: pct(taxForm.fbrCodAtl), codNonAtlRateBps: pct(taxForm.fbrCodNonAtl), digitalAtlRateBps: pct(taxForm.fbrDigitalAtl), digitalNonAtlRateBps: pct(taxForm.fbrDigitalNonAtl) },
        reason: 'Admin tax config set from dashboard',
      }) });
      await api('/api/v1/admin/rates', { method: 'PATCH', headers: { ...(import.meta.env.DEV ? { 'x-msr96-approval': 'prototype-approved' } : {}) }, body: JSON.stringify({
        commissionBps: { home_kitchen: pct(ratesForm.homeKitchen), bakery: pct(ratesForm.bakery), small_restaurant: pct(ratesForm.smallRestaurant), meal_plan: pct(ratesForm.mealPlan) },
        serviceFee: { bps: pct(ratesForm.serviceFee), minPaisa: Math.round(Number(ratesForm.serviceMin) * 100), maxPaisa: Math.round(Number(ratesForm.serviceMax) * 100) },
        reason: 'Admin service charges/commission set from dashboard',
      }) });
      setLoginMessage('Admin set tax, service charges and commission (MSR 4096 + audit).');
      await loadBackend();
    } catch (error) { setLoginMessage(error instanceof Error ? error.message : 'Tax/rates save failed'); }
  };

  const displayStats = dashboard ? [
    { label: 'Orders today', value: String(dashboard.ordersToday), note: 'Live database' },
    { label: 'Live orders', value: String(dashboard.liveOrders), note: `COD pending ${dashboard.codPending}` },
    { label: 'Failed/refused', value: `${dashboard.failedRefusedPct}%`, note: 'Target below 3%' },
    { label: 'Delivered', value: String(dashboard.delivered), note: `Contribution ${money(Math.round(dashboard.contributionEstimatePaisa / 100))}` },
  ] : [
    { label: 'Orders today', value: '—', note: 'Sign in for live counts' },
    { label: 'Live orders', value: '—', note: 'Sign in for live counts' },
    { label: 'Failed/refused', value: '—', note: 'Target below 3%' },
    { label: 'Delivered', value: '—', note: 'Sign in for live counts' },
  ];
  const displayPayouts = backendPayouts
    ? backendPayouts.map((p) => ({ id: p.id, vendor: p.vendorId, sales: Math.round(p.grossFoodSalesPaisa / 100), commission: Math.round(p.commissionPaisa / 100), withholding: Math.round((p.withholdingTaxPaisa ?? 0) / 100), salesTax: Math.round((p.salesTaxCollectedPaisa ?? 0) / 100), net: Math.round(p.netPayoutPaisa / 100), status: p.status }))
    : [];

  const visible = useMemo(
    () => orders.filter((order) => (filter === 'All' || order.status === filter)
      && (`${order.orderNumber} ${order.vendor} ${order.customerArea}`.toLowerCase().includes(search.trim().toLowerCase()))),
    [orders, filter, search],
  );
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const paged = visible.slice((safePage - 1) * pageSize, safePage * pageSize);
  const actionCount = orders.filter((o) => o.status === 'confirmation_pending' && !confirmed.includes(o.id)).length
    + (backendDisputes ? backendDisputes.filter((d) => d.status === 'open' || d.status === 'review').length : 0);
  // Sidebar ordered by daily workflow; Settings last. Menu visibility is UI
  // only: the backend enforces real role authorization (403 out of scope).
  const menu: Array<[string, string]> = roleView === 'manager'
    ? [['Dashboard', '#dashboard'], ['Orders', '#orders']]
    : [['Dashboard', '#dashboard'], ['Orders', '#orders'], ['Vendors', '#queues'], ['Riders', '#cod'],
       ...(roleView === 'admin' ? [['Payouts', '#payouts'] as [string, string]] : []),
       ['Disputes', '#disputes'], ['Settings', '#settings']];

  return (
    <main className="shell">
      <aside className={drawer ? 'sidebar open' : 'sidebar'}>
        <div className="brand"><span>D</span><div><strong>Dropoo</strong><small>6-part structure</small></div></div>
        <nav aria-label="Dashboard">
          {menu.map(([label, href]) => (
            <a key={label} href={href} className={nav === label ? 'active' : ''} aria-current={nav === label ? 'page' : undefined}
              onClick={() => { setNav(label); setDrawer(false); }}>{label}</a>
          ))}
        </nav>
        <p className="side-label">Role view (preview)</p>
        <nav aria-label="Role view preview">
          {(Object.keys(roleViews) as RoleView[]).map((view) => (
            <a key={view} className={roleView === view ? 'active' : ''} href="#settings" onClick={() => { setRoleView(view); setDrawer(false); }}>
              {view === 'admin' ? 'Admin' : view === 'country' ? 'Country' : view === 'city' ? 'City' : 'Manager'}
            </a>
          ))}
        </nav>
        <p className={`api ${apiStatus}`}>{apiStatus === 'online' ? 'Backend online' : apiStatus === 'checking' ? 'Backend check…' : 'Signed out'}</p>
      </aside>
      {drawer && <button className="drawer-backdrop" aria-label="Close menu" onClick={() => setDrawer(false)} />}

      <section className="container-fluid content">
        <div className="topbar">
          <button className="btn btn-outline btn-sm menu-btn" aria-label="Open menu" onClick={() => setDrawer(true)}>Menu</button>
          <input className="form-control top-search" value={search} placeholder="Search order, vendor, area"
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search orders" />
          <a className="bell" href="#orders" aria-label={`Action needed: ${actionCount}`}>Alerts{actionCount > 0 && <span className="bell-badge">{actionCount}</span>}</a>
          <span className="profile-chip">{roleView === 'admin' ? 'Admin' : roleView === 'country' ? 'Country' : roleView === 'city' ? 'City' : 'Manager'} · {token ? 'Signed in' : 'Signed out'}</span>
        </div>
        <header className="page-head" id="dashboard">
          <div>
            <p className="eyebrow">Johar Town Pilot · Operations</p>
            <h1>{roleViews[roleView].title}</h1>
            <p>{roleViews[roleView].scope}. Hierarchy: Admin &gt; Country &gt; City &gt; Manager &gt; Vendor/Rider/Customer. Login with MSR 4096 device and fingerprint where supported; high-risk actions require the 96 approval gate.</p>
          </div>
          <button className="btn btn-primary primary" type="button" onClick={() => void dailyReport()}>Daily report</button>
        </header>

        <section className="stats-grid">
          {displayStats.map((stat) => (
            <article className="card stat-card" key={stat.label}>
              <span>{stat.label}</span><strong>{stat.value}</strong><small>{stat.note}</small>
            </article>
          ))}
        </section>

        {!token && (<section className="card panel alert-notice">
          <p className="eyebrow">Admin login</p>
          <h2>{token ? 'Backend connected' : 'Login required for backend data'}</h2>
          <div className="row">
            <span><input className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin email" aria-label="Admin email" autoComplete="username" /></span>
            <span><input className="form-control" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" aria-label="Admin password" autoComplete="current-password" /></span>
            <button className="btn btn-primary primary" onClick={() => void login()}>Login</button>
          </div>
          <p className="muted">{loginMessage} The dev password is set from the backend .env; production must use a hash.</p>
        </section>)}

        <section className="card panel" id="orders">
          <div className="panel-head">
            <div><p className="eyebrow">Live order board</p><h2>{visible.length} orders</h2></div>
            <div className="chip-row">
              {filters.map((item) => (
                <button key={item} className={filter === item ? 'chip active' : 'chip'} onClick={() => { setFilter(item); setPage(1); }}>
                  {item === 'All' ? item : statusLabel(item)}
                </button>
              ))}
            </div>
          </div>
          <div className="table-responsive table-wrap">
            <table className="table">
              <thead><tr><th>Order</th><th>Vendor</th><th>Area</th><th>Status</th><th>Total</th><th>Rider</th><th>Action</th></tr></thead>
              <tbody>
                {paged.map((order) => (
                  <tr key={order.id}>
                    <td><strong>{order.orderNumber}</strong></td>
                    <td>{order.vendor}</td>
                    <td>{order.customerArea}</td>
                    <td><span className="badge status">{confirmed.includes(order.id) ? 'COD confirmed' : statusLabel(order.status)}</span></td>
                    <td>{money(order.total)}</td>
                    <td>{money(order.riderPay)}</td>
                    <td>
                      {order.status === 'confirmation_pending' ? (
                        <button className="btn btn-outline btn-sm small" disabled={confirmed.includes(order.id)} onClick={() => void confirmCod(order)}>
                          {confirmed.includes(order.id) ? 'Confirmed' : 'Confirm COD'}
                        </button>
                      ) : <span className="muted">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visible.length === 0 && <p className="muted">No orders match this search/filter.</p>}
          <div className="pagination">
            <button className="btn btn-outline btn-sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>← Prev</button>
            <span>Page {safePage} of {pageCount} · {visible.length} orders</span>
            <button className="btn btn-outline btn-sm" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>Next →</button>
          </div>
        </section>

        <section className="two-grid">
          <article className="card panel" id="cod">
            <p className="eyebrow">COD reconciliation</p>
            <h2>Cash-drop match</h2>
            {(recon ? recon.map((r) => ({ rider: r.riderId, expected: Math.round(r.expectedPaisa / 100), dropped: Math.round(r.droppedPaisa / 100), status: r.differencePaisa === 0 ? 'Matched' : 'Check' })) : []).map((drop) => (
              <div className="row" key={drop.rider}>
                <span>{drop.rider}<small>Expected {money(drop.expected)}</small></span>
                <strong>{money(drop.dropped)}</strong>
                <span className="badge">{drop.status}</span>
              </div>
            ))}
            {!recon && <p className="muted">Sign in for live COD reconciliation.</p>}<p className="muted">Any short or excess amount requires a reason in both the rider ledger and the admin audit.</p>
          </article>

          {roleView === 'admin' && (<article className="card panel" id="payouts">
            <p className="eyebrow">Vendor payouts</p>
            <h2>Tomorrow payout queue</h2>
            <button className="btn btn-outline btn-sm small" onClick={() => void generatePayouts()}>Generate payouts</button>
            {displayPayouts.length === 0 && <p className="muted">No payouts in the backend yet. Generate them after delivered orders.</p>}
            {displayPayouts.map((payout: any) => (
              <div className="row" key={payout.id ?? payout.vendor}>
                <span>{payout.vendor}<small>Sales {money(payout.sales)} · Commission {money(payout.commission)} · FBR withholding {money(payout.withholding ?? 0)} · PRA tax collected {money(payout.salesTax ?? 0)} · {payout.status}</small></span>
                <strong>{money(payout.net)}</strong>
                <button className="btn btn-outline btn-sm small" disabled={approvedPayouts.includes(payout.id ?? payout.vendor) || payout.status === 'paid'} onClick={() => void approveAndPay(payout)}>
                  {payout.status === 'paid' ? 'Paid' : approvedPayouts.includes(payout.id ?? payout.vendor) ? 'Approved' : 'Approve + Pay'}
                </button>
              </div>
            ))}
            <p className="muted">Approve and mark-paid run with the MSR 4096 gate, an idempotency key and an audit log. Paid only with a real payment reference.</p>
          </article>)}
        </section>

        <section className="two-grid">
          <article className="card panel" id="queues">
            <p className="eyebrow">Verification queues</p>
            <h2>Vendor / rider ready?</h2>
            <div className="row"><span>Vendors not approved<small>CNIC, kitchen photo, menu, payout account</small></span><strong>{backendVendors ? backendVendors.filter((v) => v.status !== 'approved').length : '—'} pending</strong></div>
            <div className="row"><span>Riders not approved<small>CNIC, licence, vehicle, guarantor</small></span><strong>{backendRiders ? backendRiders.filter((r) => r.status !== 'approved').length : '—'} pending</strong></div>
            <div className="row"><span>Approved vendors<small>Public launch gate: 10 ready · only an approved, open, active branch takes orders</small></span><strong>{backendVendors ? backendVendors.filter((v) => v.orderable).length : 0} orderable</strong></div>
            {(backendVendors ?? []).map((v) => (
              <div className="row" key={v.id}><span>{v.name}<small>{v.status} · {v.orderable ? 'orderable' : v.orderability?.message ?? 'not orderable'}</small></span>
                {v.status !== 'approved'
                  ? <button className="btn btn-outline btn-sm small" onClick={() => void setVendorStatus(v, 'approved')}>Approve (96)</button>
                  : <button className="btn btn-outline btn-sm small" onClick={() => void setVendorStatus(v, 'suspended')}>Suspend (96)</button>}
              </div>
            ))}
            <p className="muted">Research prospects are not approved. Approve and suspend are admin only, with MSR 4096 and audit. Onboarding happens after Sultan approval.</p>
          </article>

          <article className="card panel" id="disputes">
            <p className="eyebrow">Disputes / refunds</p>
            <h2>With photo evidence</h2>
            <div className="row">
              <span><input className="form-control" value={msrApprover} onChange={(e) => setMsrApprover(e.target.value)} placeholder="96 username" aria-label="MSR 4096 approver username" autoComplete="username" /></span>
              <span><input className="form-control" value={msrToken} onChange={(e) => setMsrToken(e.target.value)} placeholder="Fresh 96 approval token (120s)" aria-label="MSR 4096 approval token" autoComplete="off" /></span>
            </div>
            <p className="muted">Maker proposes, a different checker approves or rejects. Every step needs MSR 4096 approval; without it the backend blocks the action. Approved does not mean paid.</p>
            {backendDisputes ? (backendDisputes.length ? backendDisputes.map((d) => (
              <div className="row" key={d.id}>
                <span>{d.issueType}<small>{d.orderNumber ?? d.orderId} · requested {money(Math.round(d.requestedAmountPaisa / 100))}{d.makerActor ? ` · maker ${d.makerActor}` : ''}</small></span>
                <span className="badge badge-warning">{d.status}</span>
                {d.status === 'open' && <button className="btn btn-outline btn-sm small" disabled={!!disputeBusy} onClick={() => void decideDispute(d, 'propose')}>Propose refund (96)</button>}
                {d.status === 'under_review' && (<>
                  <button className="btn btn-outline btn-sm small" disabled={!!disputeBusy} onClick={() => void decideDispute(d, 'approve')}>Approve (96)</button>
                  <button className="btn btn-outline btn-sm small" disabled={!!disputeBusy} onClick={() => void decideDispute(d, 'reject')}>Reject (96)</button>
                </>)}
              </div>
            )) : <p className="muted">No disputes in the live database.</p>) : <p className="muted">Sign in for live disputes.</p>}
            <p className="muted">The refund approve or reject reason goes clearly to the customer, the vendor and the ledger.</p>
          </article>
        </section>
        <div id="settings">
        <section className="card panel" id="role">
          <p className="eyebrow">Role view · prototype preview</p>
          <h2>{roleViews[roleView].title}</h2>
          <p className="muted">This view switch is a prototype preview only; it does not change the login. Real permissions are enforced by the backend: out-of-scope data returns 403, a vendor manager sees only owner-granted branches and cannot change payouts or commission, and high-risk actions cannot run without MSR 4096 approval. The rows below are prototype data.</p>
          <div className="two-grid">
            <div>{roleViews[roleView].can.map((item) => <div className="row" key={item}><span>✓ {item}</span></div>)}</div>
            <div>{roleViews[roleView].cannot.map((item) => <div className="row" key={item}><span>✕ {item}</span></div>)}</div>
          </div>
          {roleViews[roleView].rows.map(([name, note, status]) => (
            <div className="row" key={name}><span>{name}<small>{note}</small></span><span className="badge">Prototype · {status}</span></div>
          ))}
        </section>

        <section className="card panel" id="tax">
          <p className="eyebrow">Pakistan taxes · Admin full access</p>
          <h2>Tax, service charges and commission — admin can set these</h2>
          <p className="muted">Default: PRA Punjab restaurant sales tax COD/cash 16%, card/wallet/QR 8% (from 1 Jul 2026). FBR e-commerce withholding COD 2% ATL / 4% non-ATL, digital 1% ATL / 2% non-ATL. Default commission: home kitchen and bakery 8%, small restaurant 10%, meal plan 5%; service fee 4% (min Rs 20, max Rs 75). Admin can set all of these, but every change requires MSR 4096 approval and an audit log. Manager, city and country roles cannot set them.</p>
          <p className="muted"><strong>Warning:</strong> Legal/tax adviser confirm before launch. Home-kitchen classification must be confirmed with PRA/FBR; this is not legal advice. {taxConfig ? `Config: ${taxConfig.id} · effective ${taxConfig.effectiveFrom} · checked ${taxConfig.checkedAt}` : 'Live config loads after backend login; default values are shown below.'}</p>
          <div className="two-grid">
            <div>
              <h3>PRA sales tax %</h3>
              <div className="row"><span>COD/cash</span><input className="form-control" value={taxForm.praCash} onChange={(e) => setTaxForm({ ...taxForm, praCash: e.target.value })} inputMode="decimal" /></div>
              <div className="row"><span>Card/wallet/QR</span><input className="form-control" value={taxForm.praDigital} onChange={(e) => setTaxForm({ ...taxForm, praDigital: e.target.value })} inputMode="decimal" /></div>
              <h3>FBR withholding %</h3>
              <div className="row"><span>COD ATL / non-ATL</span><span><input className="form-control" value={taxForm.fbrCodAtl} onChange={(e) => setTaxForm({ ...taxForm, fbrCodAtl: e.target.value })} inputMode="decimal" /> <input className="form-control" value={taxForm.fbrCodNonAtl} onChange={(e) => setTaxForm({ ...taxForm, fbrCodNonAtl: e.target.value })} inputMode="decimal" /></span></div>
              <div className="row"><span>Digital ATL / non-ATL</span><span><input className="form-control" value={taxForm.fbrDigitalAtl} onChange={(e) => setTaxForm({ ...taxForm, fbrDigitalAtl: e.target.value })} inputMode="decimal" /> <input className="form-control" value={taxForm.fbrDigitalNonAtl} onChange={(e) => setTaxForm({ ...taxForm, fbrDigitalNonAtl: e.target.value })} inputMode="decimal" /></span></div>
            </div>
            <div>
              <h3>Commission %</h3>
              <div className="row"><span>Home kitchen / Bakery</span><span><input className="form-control" value={ratesForm.homeKitchen} onChange={(e) => setRatesForm({ ...ratesForm, homeKitchen: e.target.value })} inputMode="decimal" /> <input className="form-control" value={ratesForm.bakery} onChange={(e) => setRatesForm({ ...ratesForm, bakery: e.target.value })} inputMode="decimal" /></span></div>
              <div className="row"><span>Small restaurant / Meal plan</span><span><input className="form-control" value={ratesForm.smallRestaurant} onChange={(e) => setRatesForm({ ...ratesForm, smallRestaurant: e.target.value })} inputMode="decimal" /> <input className="form-control" value={ratesForm.mealPlan} onChange={(e) => setRatesForm({ ...ratesForm, mealPlan: e.target.value })} inputMode="decimal" /></span></div>
              <h3>Service fee</h3>
              <div className="row"><span>Fee % · min Rs · max Rs</span><span><input className="form-control" value={ratesForm.serviceFee} onChange={(e) => setRatesForm({ ...ratesForm, serviceFee: e.target.value })} inputMode="decimal" /> <input className="form-control" value={ratesForm.serviceMin} onChange={(e) => setRatesForm({ ...ratesForm, serviceMin: e.target.value })} inputMode="decimal" /> <input className="form-control" value={ratesForm.serviceMax} onChange={(e) => setRatesForm({ ...ratesForm, serviceMax: e.target.value })} inputMode="decimal" /></span></div>
              <p className="muted">{rates ? 'Backend rates loaded.' : 'Showing locked defaults until backend login.'} Saving asks for MSR 4096 approval.</p>
            </div>
          </div>
          <button className="btn btn-primary primary" onClick={() => void saveTaxRates()}>Save with MSR 4096 approval</button>
        </section>

        </div>
      </section>
<nav className="bottom-nav" aria-label="Dashboard mobile"><a href="#dashboard" className={nav === 'Dashboard' ? 'active' : ''} aria-current={nav === 'Dashboard' ? 'page' : undefined} onClick={() => setNav('Dashboard')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/></svg><span>Dashboard</span></a><a href="#orders" className={nav === 'Orders' ? 'active' : ''} aria-current={nav === 'Orders' ? 'page' : undefined} onClick={() => setNav('Orders')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 12H6.2L5 8zM9 8V6a3 3 0 0 1 6 0v2"/></svg><span>Orders</span></a><a href="#payouts" className={nav === 'Payouts' ? 'active' : ''} aria-current={nav === 'Payouts' ? 'page' : undefined} onClick={() => setNav('Payouts')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h13v3M3 7v10a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2zM16.5 14h.01"/></svg><span>Payouts</span></a><a href="#settings" className={nav === 'Settings' ? 'active' : ''} aria-current={nav === 'Settings' ? 'page' : undefined} onClick={() => setNav('Settings')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg><span>Settings</span></a></nav>
    </main>
  );
}
