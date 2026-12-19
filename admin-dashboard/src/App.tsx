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
const filters = ['Sab', 'confirmation_pending', 'preparing', 'rider_assigned', 'delivered'];

const fallbackOrders: Order[] = [
  { id: '1', orderNumber: 'DRP-1001', vendor: "Hadia's Kitchen", customerArea: 'J Block', status: 'preparing', total: 1169, riderPay: 150, cod: 1169 },
  { id: '2', orderNumber: 'DRP-1002', vendor: 'Homely Bites', customerArea: 'H Block', status: 'rider_assigned', total: 789, riderPay: 120, cod: 789 },
  { id: '3', orderNumber: 'DRP-1003', vendor: 'Crumbs The Bakers', customerArea: 'G Block', status: 'confirmation_pending', total: 1049, riderPay: 150, cod: 1049 },
  { id: '4', orderNumber: 'DRP-1004', vendor: "Hadia's Kitchen", customerArea: 'Phase 2', status: 'delivered', total: 1469, riderPay: 180, cod: 1469 },
];

const stats = [
  { label: 'Orders today', value: '37', note: 'Target 50/day by day 60' },
  { label: 'On-time', value: '92%', note: 'Target 90%+' },
  { label: 'Failed/refused', value: '2.7%', note: 'Target below 3%' },
  { label: 'COD matched', value: '100%', note: 'Rs 42,380 / Rs 42,380' },
];

const cashDrops = [
  { rider: 'Rider A', expected: 12480, dropped: 12480, status: 'Verified' },
  { rider: 'Rider B', expected: 9860, dropped: 9860, status: 'Verified' },
  { rider: 'Rider C', expected: 7540, dropped: 7540, status: 'Verified' },
  { rider: 'Rider D', expected: 12500, dropped: 12500, status: 'Verified' },
];

const payouts = [
  { vendor: "Hadia's Kitchen", sales: 18000, commission: 1440, withholding: 835, salesTax: 2995, net: 15725, status: 'Ready' },
  { vendor: 'Homely Bites', sales: 14250, commission: 1140, net: 13110, status: 'Ready' },
  { vendor: 'Crumbs The Bakers', sales: 9600, commission: 768, net: 8832, status: 'Ready' },
];

function money(value: number) {
  return `Rs ${value.toLocaleString('en-PK')}`;
}
function statusLabel(status: string) {
  return status.replace(/_/g, ' ');
}

type RoleView = 'admin' | 'country' | 'city' | 'manager';
const roleViews: Record<RoleView, { title: string; scope: string; can: string[]; cannot: string[]; rows: Array<[string, string, string]> }> = {
  admin: { title: 'Admin Dashboard', scope: 'Overall owner · sab countries/cities',
    can: ['SAB access: service charges, commission, tax config set (MSR 4096 gate + audit)', 'Payout approve/mark-paid (96 gate)', 'Role assign (96 gate)', 'Audit logs, finance, system settings'],
    cannot: ['Bina 96 approval high-risk action nahi'],
    rows: [['Pakistan', '1 city pilot · Lahore', 'Active pilot'], ['UAE', 'Future country', 'Not launched']] },
  country: { title: 'Country Dashboard — Pakistan', scope: 'Sirf apna country · dusra country access nahi',
    can: ['Cities aur city managers', 'Country reports, COD/payout totals', 'Country rules/tax settings (design)'],
    cannot: ['Dusray country ka data', 'Service charges/commission/tax set — sirf admin, 96 gate ke sath'],
    rows: [['Lahore', 'Johar Town Phase 1/2 pilot', 'Pilot'], ['Karachi', 'Future city', 'Not launched']] },
  city: { title: 'City Dashboard — Lahore', scope: 'Sirf apni city · dusri city access nahi',
    can: ['City vendors/riders/zones', 'Zones, city reports', 'City COD/payout totals (read)'],
    cannot: ['Country/global rules change', 'Payout approve/mark-paid'],
    rows: [['Johar Town Phase 1/2', 'Max 4 km · COD only', 'Pilot zone'], ['Dusray zones', 'Approval ke baad', 'Locked']] },
  manager: { title: 'Vendor Manager Dashboard — Restaurant Staff', scope: 'Vendor owner ke neeche · sirf owner-granted branch(es)',
    can: ['Apni branch ke orders/menu/ready (owner permission se)', 'Staff view', 'All-branch access sirf owner de to'],
    cannot: ['Dusri branch/vendor ka data', 'Payout account/commission/owner change', 'Admin/country/city access grant', 'Platform COD/payout queues'],
    rows: [['Hadia J2 Main', 'Manager: sirf ye branch', 'Owner-granted'], ['Hadia G1 Branch', 'Manager ko nazar nahi (jab tak owner all-branch na de)', 'Hidden']] },
};

export default function App() {
  const [orders, setOrders] = useState<Order[]>(fallbackOrders);
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'fallback'>('checking');
  const [filter, setFilter] = useState('Sab');
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const [approvedPayouts, setApprovedPayouts] = useState<string[]>([]);
  const [token, setToken] = useState(() => localStorage.getItem('dropoo_admin_token') ?? '');
  const [email, setEmail] = useState('admin@dropoo.local');
  const [password, setPassword] = useState('');
  const [loginMessage, setLoginMessage] = useState(token ? 'Admin token saved hai.' : 'Backend data ke liye admin login karo; warna prototype data.');
  const [backendPayouts, setBackendPayouts] = useState<any[] | null>(null);
  const [backendDisputes, setBackendDisputes] = useState<any[] | null>(null);
  const [backendVendors, setBackendVendors] = useState<any[] | null>(null);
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
      const [ordersData, dash, payoutData, disputeData, reconData, taxData, feeData, vendorData] = await Promise.all([
        api('/api/v1/admin/orders', {}, value),
        api('/api/v1/admin/dashboard', {}, value),
        api('/api/v1/admin/payouts', {}, value),
        api('/api/v1/admin/disputes', {}, value),
        api('/api/v1/admin/cod-reconciliation', {}, value),
        api('/api/v1/admin/tax-config', {}, value),
        api('/api/v1/admin/fee-rules', {}, value),
        api('/api/v1/admin/vendors', {}, value),
      ]);
      setBackendVendors(vendorData.data ?? []);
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
      localStorage.setItem('dropoo_admin_token', data.accessToken);
      setToken(data.accessToken);
      setLoginMessage('Admin login ho gaya. Backend data load ho raha hai.');
      await loadBackend(data.accessToken);
    } catch (error) {
      setLoginMessage(error instanceof Error ? error.message : 'Login failed');
    }
  };

  const confirmCod = async (order: Order) => {
    setConfirmed((current) => [...current, order.id]);
    if (!token) return;
    try {
      await api(`/api/v1/admin/orders/${order.id}/confirm-cod`, { method: 'POST', body: JSON.stringify({ reason: 'Confirmed from admin dashboard' }) });
      await loadBackend();
    } catch (error) {
      setLoginMessage(error instanceof Error ? error.message : 'Confirm failed');
    }
  };

  const setVendorStatus = async (vendor: any, status: string) => {
    if (!token) { setLoginMessage('Vendor approve/suspend ke liye admin login karo.'); return; }
    if (!window.confirm(`MSR 4096 approval: vendor ${vendor.name} ko ${status} karna high-risk hai. Device + fingerprint lazmi hai. Prototype approval simulate karun?`)) return;
    try {
      await api(`/api/v1/admin/vendors/${vendor.id}`, { method: 'PATCH', headers: { 'x-msr96-approval': 'prototype-approved' }, body: JSON.stringify({ status, isOpen: status === 'approved', reason: `Admin ${status} from dashboard` }) });
      setLoginMessage(`Vendor ${vendor.name}: ${status} (MSR 4096 + audit).`);
      await loadBackend();
    } catch (error) { setLoginMessage(error instanceof Error ? error.message : 'Vendor status failed'); }
  };

  const generatePayouts = async () => {
    if (!token) { setLoginMessage('Payout generate ke liye admin login karo.'); return; }
    try {
      await api('/api/v1/admin/payouts/generate', { method: 'POST', body: '{}' });
      await loadBackend();
    } catch (error) {
      setLoginMessage(error instanceof Error ? error.message : 'Payout generate failed');
    }
  };

  const approveAndPay = async (payout: any) => {
    // MSR 4096 gate: payout approve/mark-paid high-risk hai. Prototype prompt
    // hai; real device+fingerprint 96 interface baad mein connect hoga.
    if (!window.confirm('MSR 4096 approval: payout approve/mark-paid ke liye device + fingerprint lazmi hai. Prototype approval simulate karun?')) return;
    setApprovedPayouts((current) => [...current, payout.id ?? payout.vendor]);
    if (!token || !payout.id) return;
    try {
      await api(`/api/v1/admin/payouts/${payout.id}/approve`, { method: 'POST', headers: { 'x-msr96-approval': 'prototype-approved' }, body: JSON.stringify({ reason: 'Approved in dashboard with MSR96 prototype gate' }) });
      await api(`/api/v1/admin/payouts/${payout.id}/mark-paid`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `dashboard-pay-${payout.id}`, 'x-msr96-approval': 'prototype-approved' },
        body: JSON.stringify({ providerReference: `dashboard-${payout.id}` }),
      });
      await loadBackend();
    } catch (error) {
      setLoginMessage(error instanceof Error ? error.message : 'Payout failed');
    }
  };

  const saveTaxRates = async () => {
    if (!token) { setLoginMessage('Tax/rates set karne ke liye admin login karo.'); return; }
    if (!window.confirm('MSR 4096 approval: admin service charges, commission aur tax config change kar raha hai. Device + fingerprint lazmi hai. Prototype approval simulate karun?')) return;
    const pct = (v: string) => Math.round(Number(v) * 100);
    try {
      await api('/api/v1/admin/tax-config', { method: 'PATCH', headers: { 'x-msr96-approval': 'prototype-approved' }, body: JSON.stringify({
        praRestaurantSalesTax: { cashOrCodRateBps: pct(taxForm.praCash), cardWalletQrRateBps: pct(taxForm.praDigital) },
        fbrEcommerceWithholding: { codAtlRateBps: pct(taxForm.fbrCodAtl), codNonAtlRateBps: pct(taxForm.fbrCodNonAtl), digitalAtlRateBps: pct(taxForm.fbrDigitalAtl), digitalNonAtlRateBps: pct(taxForm.fbrDigitalNonAtl) },
        reason: 'Admin tax config set from dashboard',
      }) });
      await api('/api/v1/admin/rates', { method: 'PATCH', headers: { 'x-msr96-approval': 'prototype-approved' }, body: JSON.stringify({
        commissionBps: { home_kitchen: pct(ratesForm.homeKitchen), bakery: pct(ratesForm.bakery), small_restaurant: pct(ratesForm.smallRestaurant), meal_plan: pct(ratesForm.mealPlan) },
        serviceFee: { bps: pct(ratesForm.serviceFee), minPaisa: Math.round(Number(ratesForm.serviceMin) * 100), maxPaisa: Math.round(Number(ratesForm.serviceMax) * 100) },
        reason: 'Admin service charges/commission set from dashboard',
      }) });
      setLoginMessage('Tax, service charges aur commission admin ne set kar diye (MSR 4096 + audit).');
      await loadBackend();
    } catch (error) { setLoginMessage(error instanceof Error ? error.message : 'Tax/rates save failed'); }
  };

  const displayStats = dashboard ? [
    { label: 'Orders today', value: String(dashboard.ordersToday), note: 'Backend dev store' },
    { label: 'Live orders', value: String(dashboard.liveOrders), note: `COD pending ${dashboard.codPending}` },
    { label: 'Failed/refused', value: `${dashboard.failedRefusedPct}%`, note: 'Target below 3%' },
    { label: 'Delivered', value: String(dashboard.delivered), note: `Contribution ${money(Math.round(dashboard.contributionEstimatePaisa / 100))}` },
  ] : stats;
  const displayPayouts = backendPayouts
    ? backendPayouts.map((p) => ({ id: p.id, vendor: p.vendorId, sales: Math.round(p.grossFoodSalesPaisa / 100), commission: Math.round(p.commissionPaisa / 100), withholding: Math.round((p.withholdingTaxPaisa ?? 0) / 100), salesTax: Math.round((p.salesTaxCollectedPaisa ?? 0) / 100), net: Math.round(p.netPayoutPaisa / 100), status: p.status }))
    : payouts;

  const visible = useMemo(
    () => orders.filter((order) => filter === 'Sab' || order.status === filter),
    [orders, filter],
  );

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><span>D</span><div><strong>Dropoo</strong><small>6-part structure</small></div></div>
        <nav>
          {(Object.keys(roleViews) as RoleView[]).map((view) => (
            <a key={view} className={roleView === view ? 'active' : ''} href="#role" onClick={() => setRoleView(view)}>
              {view === 'admin' ? 'Admin' : view === 'country' ? 'Country' : view === 'city' ? 'City' : 'Manager'} Dashboard
            </a>
          ))}
          <a href="#tax">Tax + Charges (Admin)</a>
          <a href="#orders">Live Orders</a>
          <a href="#cod">COD Reconciliation</a>
          <a href="#payouts">Vendor Payouts</a>
          <a href="#queues">Verification</a>
          <a href="#disputes">Disputes</a>
        </nav>
        <p className={`api ${apiStatus}`}>{apiStatus === 'online' ? 'Backend online' : apiStatus === 'checking' ? 'Backend check…' : 'Prototype data'}</p>
      </aside>

      <section className="content">
        <header className="page-head">
          <div>
            <p className="eyebrow">Johar Town Pilot · Operations</p>
            <h1>{roleViews[roleView].title}</h1>
            <p>{roleViews[roleView].scope}. Hierarchy: Admin &gt; Country &gt; City &gt; Manager &gt; Vendor/Rider/Customer. Login MSR 4096 device+fingerprint (jahan supported); high-risk actions par 96 approval gate.</p>
          </div>
          <button className="primary">Daily report</button>
        </header>

        <section className="panel">
          <p className="eyebrow">Admin login</p>
          <h2>{token ? 'Backend connected' : 'Login required for backend data'}</h2>
          <div className="row">
            <span><input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin email" style={{ padding: 12, borderRadius: 12, border: '1px solid #cbd5e1', width: '100%' }} /></span>
            <span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" style={{ padding: 12, borderRadius: 12, border: '1px solid #cbd5e1', width: '100%' }} /></span>
            <button className="primary" onClick={() => void login()}>Login</button>
          </div>
          <p className="muted">{loginMessage} Dev password backend .env se set hota hai; production mein hash lazmi hai.</p>
        </section>

        <section className="panel" id="role">
          <p className="eyebrow">Role view · prototype preview</p>
          <h2>{roleViews[roleView].title}</h2>
          <p className="muted">Ye view switch sirf prototype preview hai, login nahi badalta. Asli permission backend enforce karta hai: scope se bahar data 403, vendor manager sirf owner-granted branch dekh sakta hai, payout/commission change nahi kar sakta, high-risk action bina MSR 4096 approval nahi hoga. Neeche wali rows prototype data hain.</p>
          <div className="two-grid">
            <div>{roleViews[roleView].can.map((item) => <div className="row" key={item}><span>✓ {item}</span></div>)}</div>
            <div>{roleViews[roleView].cannot.map((item) => <div className="row" key={item}><span>✕ {item}</span></div>)}</div>
          </div>
          {roleViews[roleView].rows.map(([name, note, status]) => (
            <div className="row" key={name}><span>{name}<small>{note}</small></span><span className="badge">Prototype · {status}</span></div>
          ))}
        </section>

        <section className="panel" id="tax">
          <p className="eyebrow">Pakistan taxes · Admin full access</p>
          <h2>Tax, service charges aur commission — admin set kar sakta hai</h2>
          <p className="muted">Default: PRA Punjab restaurant sales tax COD/cash 16%, card/wallet/QR 8% (1 Jul 2026 se). FBR e-commerce withholding COD 2% ATL / 4% non-ATL, digital 1% ATL / 2% non-ATL. Commission default home kitchen/bakery 8%, small restaurant 10%, meal plan 5%; service fee 4% (min Rs 20, max Rs 75). Admin sab set kar sakta hai, lekin har change par MSR 4096 approval + audit log lazmi hai. Manager/city/country set nahi kar sakte.</p>
          <p className="muted"><strong>Warning:</strong> Legal/tax adviser confirm before launch. Home-kitchen classification PRA/FBR se confirm karna hai; ye legal advice nahi hai. {taxConfig ? `Config: ${taxConfig.id} · effective ${taxConfig.effectiveFrom} · checked ${taxConfig.checkedAt}` : 'Backend login ke baad live config load hogi; neeche default values hain.'}</p>
          <div className="two-grid">
            <div>
              <h3>PRA sales tax %</h3>
              <div className="row"><span>COD/cash</span><input value={taxForm.praCash} onChange={(e) => setTaxForm({ ...taxForm, praCash: e.target.value })} inputMode="decimal" /></div>
              <div className="row"><span>Card/wallet/QR</span><input value={taxForm.praDigital} onChange={(e) => setTaxForm({ ...taxForm, praDigital: e.target.value })} inputMode="decimal" /></div>
              <h3>FBR withholding %</h3>
              <div className="row"><span>COD ATL / non-ATL</span><span><input value={taxForm.fbrCodAtl} onChange={(e) => setTaxForm({ ...taxForm, fbrCodAtl: e.target.value })} inputMode="decimal" /> <input value={taxForm.fbrCodNonAtl} onChange={(e) => setTaxForm({ ...taxForm, fbrCodNonAtl: e.target.value })} inputMode="decimal" /></span></div>
              <div className="row"><span>Digital ATL / non-ATL</span><span><input value={taxForm.fbrDigitalAtl} onChange={(e) => setTaxForm({ ...taxForm, fbrDigitalAtl: e.target.value })} inputMode="decimal" /> <input value={taxForm.fbrDigitalNonAtl} onChange={(e) => setTaxForm({ ...taxForm, fbrDigitalNonAtl: e.target.value })} inputMode="decimal" /></span></div>
            </div>
            <div>
              <h3>Commission %</h3>
              <div className="row"><span>Home kitchen / Bakery</span><span><input value={ratesForm.homeKitchen} onChange={(e) => setRatesForm({ ...ratesForm, homeKitchen: e.target.value })} inputMode="decimal" /> <input value={ratesForm.bakery} onChange={(e) => setRatesForm({ ...ratesForm, bakery: e.target.value })} inputMode="decimal" /></span></div>
              <div className="row"><span>Small restaurant / Meal plan</span><span><input value={ratesForm.smallRestaurant} onChange={(e) => setRatesForm({ ...ratesForm, smallRestaurant: e.target.value })} inputMode="decimal" /> <input value={ratesForm.mealPlan} onChange={(e) => setRatesForm({ ...ratesForm, mealPlan: e.target.value })} inputMode="decimal" /></span></div>
              <h3>Service fee</h3>
              <div className="row"><span>Fee % · min Rs · max Rs</span><span><input value={ratesForm.serviceFee} onChange={(e) => setRatesForm({ ...ratesForm, serviceFee: e.target.value })} inputMode="decimal" /> <input value={ratesForm.serviceMin} onChange={(e) => setRatesForm({ ...ratesForm, serviceMin: e.target.value })} inputMode="decimal" /> <input value={ratesForm.serviceMax} onChange={(e) => setRatesForm({ ...ratesForm, serviceMax: e.target.value })} inputMode="decimal" /></span></div>
              <p className="muted">{rates ? 'Backend rates load ho gaye hain.' : 'Prototype defaults dikh rahe hain.'} Save par MSR 4096 approval manga jayega.</p>
            </div>
          </div>
          <button className="primary" onClick={() => void saveTaxRates()}>MSR 4096 approval ke sath save karo</button>
        </section>

        <section className="stats-grid">
          {displayStats.map((stat) => (
            <article className="stat-card" key={stat.label}>
              <span>{stat.label}</span><strong>{stat.value}</strong><small>{stat.note}</small>
            </article>
          ))}
        </section>

        <section className="panel" id="orders">
          <div className="panel-head">
            <div><p className="eyebrow">Live order board</p><h2>{visible.length} orders</h2></div>
            <div className="chip-row">
              {filters.map((item) => (
                <button key={item} className={filter === item ? 'chip active' : 'chip'} onClick={() => setFilter(item)}>
                  {item === 'Sab' ? item : statusLabel(item)}
                </button>
              ))}
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Order</th><th>Vendor</th><th>Area</th><th>Status</th><th>Total</th><th>Rider</th><th>Action</th></tr></thead>
              <tbody>
                {visible.map((order) => (
                  <tr key={order.id}>
                    <td><strong>{order.orderNumber}</strong></td>
                    <td>{order.vendor}</td>
                    <td>{order.customerArea}</td>
                    <td><span className="status">{confirmed.includes(order.id) ? 'COD confirmed' : statusLabel(order.status)}</span></td>
                    <td>{money(order.total)}</td>
                    <td>{money(order.riderPay)}</td>
                    <td>
                      {order.status === 'confirmation_pending' ? (
                        <button className="small" disabled={confirmed.includes(order.id)} onClick={() => void confirmCod(order)}>
                          {confirmed.includes(order.id) ? 'Confirmed' : 'Confirm COD'}
                        </button>
                      ) : <span className="muted">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="two-grid">
          <article className="panel" id="cod">
            <p className="eyebrow">COD reconciliation</p>
            <h2>Cash-drop match</h2>
            {(recon ? recon.map((r) => ({ rider: r.riderId, expected: Math.round(r.expectedPaisa / 100), dropped: Math.round(r.droppedPaisa / 100), status: r.differencePaisa === 0 ? 'Matched' : 'Check' })) : cashDrops).map((drop) => (
              <div className="row" key={drop.rider}>
                <span>{drop.rider}<small>Expected {money(drop.expected)}</small></span>
                <strong>{money(drop.dropped)}</strong>
                <span className="badge success">{drop.status}</span>
              </div>
            ))}
            <p className="muted">Short/excess hua to rider ledger aur admin audit dono mein reason lazmi hoga.</p>
          </article>

          {roleView === 'admin' && (<article className="panel" id="payouts">
            <p className="eyebrow">Vendor payouts</p>
            <h2>Kal payout queue</h2>
            <button className="small" onClick={() => void generatePayouts()}>Payouts generate karo</button>
            {displayPayouts.length === 0 && <p className="muted">Backend mein abhi payout nahi. Delivered orders ke baad generate karo.</p>}
            {displayPayouts.map((payout: any) => (
              <div className="row" key={payout.id ?? payout.vendor}>
                <span>{payout.vendor}<small>Sales {money(payout.sales)} · Commission {money(payout.commission)} · FBR withholding {money(payout.withholding ?? 0)} · PRA tax collected {money(payout.salesTax ?? 0)} · {payout.status}</small></span>
                <strong>{money(payout.net)}</strong>
                <button className="small" disabled={approvedPayouts.includes(payout.id ?? payout.vendor) || payout.status === 'paid'} onClick={() => void approveAndPay(payout)}>
                  {payout.status === 'paid' ? 'Paid' : approvedPayouts.includes(payout.id ?? payout.vendor) ? 'Approved' : 'Approve + Pay'}
                </button>
              </div>
            ))}
            <p className="muted">Backend mode mein approve/mark-paid MSR 4096 gate, idempotency key aur audit log ke sath hota hai. Prototype mode mein sirf local state hai.</p>
          </article>)}
        </section>

        <section className="two-grid">
          <article className="panel" id="queues">
            <p className="eyebrow">Verification queues</p>
            <h2>Vendor / rider ready?</h2>
            <div className="row"><span>Home kitchens<small>CNIC, kitchen photo, menu, payout account</small></span><strong>12 pending</strong></div>
            <div className="row"><span>Riders<small>CNIC, licence, vehicle, guarantor</small></span><strong>6 pending</strong></div>
            <div className="row"><span>Approved vendors<small>Public launch gate: 10 ready · sirf approved+open+active branch order lega</small></span><strong>{backendVendors ? backendVendors.filter((v) => v.orderable).length : 0} orderable</strong></div>
            {(backendVendors ?? []).map((v) => (
              <div className="row" key={v.id}><span>{v.name}<small>{v.status} · {v.orderable ? 'orderable' : v.orderability?.message ?? 'not orderable'}</small></span>
                {v.status !== 'approved'
                  ? <button className="small" onClick={() => void setVendorStatus(v, 'approved')}>Approve (96)</button>
                  : <button className="small" onClick={() => void setVendorStatus(v, 'suspended')}>Suspend (96)</button>}
              </div>
            ))}
            <p className="muted">Research prospects approved nahi hain. Approve/suspend sirf admin, MSR 4096 + audit ke sath. Onboarding Sultan approval ke baad hoga.</p>
          </article>

          <article className="panel" id="disputes">
            <p className="eyebrow">Disputes / refunds</p>
            <h2>Photo evidence ke sath</h2>
            {backendDisputes ? (backendDisputes.length ? backendDisputes.map((d) => (
              <div className="row" key={d.id}><span>{d.issueType}<small>{d.orderId} · requested {money(Math.round(d.requestedAmountPaisa / 100))}</small></span><span className="badge warning">{d.status}</span></div>
            )) : <p className="muted">Backend mein abhi dispute nahi.</p>) : (<>
            <div className="row"><span>Missing item<small>DRP-0998 · customer photo attached</small></span><span className="badge warning">Review</span></div>
            <div className="row"><span>Late delivery<small>DRP-0995 · rider delay reason pending</small></span><span className="badge warning">Review</span></div>
            <div className="row"><span>Quality issue<small>DRP-0991 · vendor response received</small></span><span className="badge">Decision</span></div>
            </>)}
            <p className="muted">Refund approve/reject reason customer, vendor aur ledger teeno ko clear jayega.</p>
          </article>
        </section>
      </section>
    </main>
  );
}
