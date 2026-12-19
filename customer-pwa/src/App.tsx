import { useEffect, useMemo, useState } from 'react';

type VendorType = 'home_kitchen' | 'small_restaurant' | 'bakery';
type MenuItem = { name: string; price: number; note: string };
type Vendor = {
  id: string;
  name: string;
  vendorType: VendorType;
  typeLabel: string;
  publicArea: string;
  rating: number;
  time: string;
  commission: string;
  items: MenuItem[];
  status?: string; orderable?: boolean; orderabilityMessage?: string;
};
type CartLine = { vendorId: string; vendorName: string; vendorType: VendorType; name: string; price: number; qty: number };
type Quote = { serviceFeePaisa: number; deliveryFeePaisa: number; salesTaxPaisa: number; salesTaxRateBps: number; withholdingTaxPaisa: number; totalPaisa: number; vendorNetPaisa: number; riderFloorPayPaisa: number };

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
const categories = ['All', 'Home Kitchen', 'Meal Plan', 'Bakery'];

const fallbackVendors: Vendor[] = [
  {
    id: 'hadia-kitchen', name: "Hadia's Kitchen", vendorType: 'home_kitchen', typeLabel: 'Home Kitchen', publicArea: 'J2 Johar Town', rating: 4.9, time: '35–45 min', commission: '8%',
    status: 'verifying', orderable: false, orderabilityMessage: 'Not approved yet — ordering is closed', items: [
      { name: 'Chicken Biryani', price: 450, note: 'Friday special, raita included' },
      { name: 'Lentil and Rice Thali', price: 380, note: 'Light home-style meal' },
      { name: 'Weekly Lunch Plan', price: 2400, note: '6 lunch, student/office friendly' },
    ],
  },
  {
    id: 'homely-bites', name: 'Homely Bites', vendorType: 'home_kitchen', typeLabel: 'Home Kitchen', publicArea: 'Johar Town', rating: 4.8, time: '30–40 min', commission: '8%',
    status: 'verifying', orderable: false, orderabilityMessage: 'Not approved yet — ordering is closed', items: [
      { name: 'Home Roti and Vegetables', price: 350, note: 'Fresh daily menu' },
      { name: 'Chicken Qorma Meal', price: 620, note: 'Family dinner pack option' },
    ],
  },
  {
    id: 'crumbs-bakers', name: 'Crumbs The Bakers', vendorType: 'bakery', typeLabel: 'Bakery', publicArea: 'Johar Town', rating: 4.9, time: 'Pre-order', commission: '8%',
    status: 'verifying', orderable: false, orderabilityMessage: 'Not approved yet — ordering is closed', items: [
      { name: 'Sourdough Loaf', price: 850, note: 'Fresh-to-order' },
      { name: 'Banana Bread', price: 650, note: 'Tea time favourite' },
    ],
  },
];

function moneyFromRupees(value: number) {
  return `Rs ${value.toLocaleString('en-PK')}`;
}
function moneyFromPaisa(value: number) {
  return moneyFromRupees(Math.round(value / 100));
}
function localQuote(foodTotalRupees: number): Quote {
  const foodPaisa = foodTotalRupees * 100;
  const serviceFeePaisa = Math.min(7500, Math.max(2000, Math.round(foodPaisa * 0.04)));
  const deliveryFeePaisa = foodPaisa > 0 ? 12900 : 0;
  // Punjab COD default: PRA sales tax 16% on food+service fee, shown separately.
  const salesTaxPaisa = Math.round((foodPaisa + serviceFeePaisa) * 0.16);
  const withholdingTaxPaisa = Math.round((foodPaisa + salesTaxPaisa) * 0.04); // unknown ATL = non-ATL preview
  return {
    serviceFeePaisa,
    deliveryFeePaisa,
    salesTaxPaisa,
    salesTaxRateBps: 1600,
    withholdingTaxPaisa,
    totalPaisa: foodPaisa + serviceFeePaisa + deliveryFeePaisa + salesTaxPaisa,
    vendorNetPaisa: foodPaisa - Math.round(foodPaisa * 0.08) - withholdingTaxPaisa,
    riderFloorPayPaisa: 15000,
  };
}

export default function App() {
  const [vendors, setVendors] = useState<Vendor[]>(fallbackVendors);
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'fallback'>('checking');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState<CartLine[]>([
    { vendorId: 'hadia-kitchen', vendorName: "Hadia's Kitchen", vendorType: 'home_kitchen', name: 'Chicken Biryani', price: 450, qty: 2 },
    { vendorId: 'hadia-kitchen', vendorName: "Hadia's Kitchen", vendorType: 'home_kitchen', name: 'Lentil and Rice Thali', price: 380, qty: 1 },
  ]);
  const [quote, setQuote] = useState<Quote>(() => localQuote(1280));
  const [form, setForm] = useState({ name: '', phone: '', block: 'J', area: 'Johar Town', address: '' });
  const [orderState, setOrderState] = useState<'idle' | 'msr96' | 'sending' | 'placed' | 'error'>('idle');
  const [orderMessage, setOrderMessage] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [token, setToken] = useState(() => localStorage.getItem('dropoo_customer_token') ?? '');
  const [otp, setOtp] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [zoneMessage, setZoneMessage] = useState('');
  const [lastOrderId, setLastOrderId] = useState('');

  const foodTotal = cart.reduce((sum, line) => sum + line.price * line.qty, 0);
  const primaryVendor = cart[0];
  const primaryOrderable = vendors.find((v) => v.id === primaryVendor?.vendorId)?.orderable === true;

  useEffect(() => {
    fetch(`${API_URL}/api/v1/customer/vendors`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('API offline')))
      .then((data) => {
        setApiStatus('online');
        if (Array.isArray(data.data)) setVendors((current) => current.map((v) => {
          const live = data.data.find((x: any) => x.id === v.id);
          return live ? { ...v, status: live.status, orderable: live.orderable === true, orderabilityMessage: live.orderability?.message } : v;
        }));
      })
      .catch(() => setApiStatus('fallback'));
  }, []);

  useEffect(() => {
    setQuote(localQuote(foodTotal));
    if (!primaryVendor || foodTotal === 0) return;
    const controller = new AbortController();
    fetch(`${API_URL}/api/v1/customer/cart/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vendorId: primaryVendor.vendorId, vendorType: primaryVendor.vendorType, foodSubtotalPaisa: foodTotal * 100, distanceKm: 2.6, paymentMethod: 'cod' }),
      signal: controller.signal,
    })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Quote offline')))
      .then((data) => {
        setQuote(data);
        setApiStatus('online');
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [foodTotal, primaryVendor?.vendorType]);

  const filtered = useMemo(() => vendors.filter((vendor) => {
    const matchesCategory = category === 'All' || vendor.typeLabel === category || vendor.items.some((item) => item.name.toLowerCase().includes(category.toLowerCase()));
    const text = `${vendor.name} ${vendor.typeLabel} ${vendor.publicArea} ${vendor.items.map((item) => item.name).join(' ')}`.toLowerCase();
    return matchesCategory && text.includes(query.toLowerCase());
  }), [vendors, category, query]);

  const addItem = (vendor: Vendor, item: MenuItem) => {
    setOrderState('idle');
    setIdempotencyKey(crypto.randomUUID());
    setCart((current) => {
      const existing = current.find((line) => line.vendorId === vendor.id && line.name === item.name);
      if (existing) return current.map((line) => line === existing ? { ...line, qty: line.qty + 1 } : line);
      return [...current, { vendorId: vendor.id, vendorName: vendor.name, vendorType: vendor.vendorType, name: item.name, price: item.price, qty: 1 }];
    });
  };

  const submitOrder = async () => {
    if (!primaryVendor) return;
    setOrderState('sending');
    setOrderMessage('');
    try {
      const response = await fetch(`${API_URL}/api/v1/customer/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey, 'x-msr96-approval': 'prototype-approved' },
        body: JSON.stringify({
          customerName: form.name,
          customerPhone: form.phone,
          vendorId: primaryVendor.vendorId,
          vendorType: primaryVendor.vendorType,
          distanceKm: 2.6,
          address: { block: form.block, area: form.area, fullAddress: form.address },
          items: cart.map((line) => ({ name: line.name, unitPricePaisa: line.price * 100, quantity: line.qty })),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error?.message ?? 'Order failed');
      setOrderState('placed');
      setLastOrderId(data.id ?? '');
      setOrderMessage(`${data.orderNumber} placed. Order confirmed after MSR 4096 payment approval; the kitchen starts cooking after in-app confirmation.${data.deliveryOtpDemo ? ` Demo delivery OTP: ${data.deliveryOtpDemo}` : ''}`);
      if (token) void loadHistory(token);
      setIdempotencyKey(crypto.randomUUID());
    } catch (error) {
      setOrderState('error');
      setOrderMessage(error instanceof Error ? `${error.message} Try again when the backend is online; no duplicate order will be created.` : 'Order did not go through. Please try again.');
    }
  };

  const authHeaders = (value = token) => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${value}` });

  const requestOtp = async () => {
    setOtpMessage('Sending login code…');
    try {
      const response = await fetch(`${API_URL}/api/v1/auth/otp/request`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: form.phone, role: 'customer', purpose: 'login' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error?.message ?? 'OTP request failed');
      setOtpMessage('Login code sent (in dev mode, check the backend console). The pilot will use Google/email login, with no WhatsApp or SMS.');
    } catch (error) {
      setOtpMessage(error instanceof Error ? error.message : 'OTP request failed');
    }
  };

  const verifyOtp = async () => {
    try {
      const response = await fetch(`${API_URL}/api/v1/auth/otp/verify`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: form.phone, role: 'customer', purpose: 'login', otp }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error?.message ?? 'OTP verify failed');
      localStorage.setItem('dropoo_customer_token', data.accessToken);
      localStorage.setItem('dropoo_customer_refresh', data.refreshToken);
      setToken(data.accessToken);
      setOtpMessage('Signed in. Your address and order history are now linked to your account.');
      void loadHistory(data.accessToken);
      void saveAddress(data.accessToken);
    } catch (error) {
      setOtpMessage(error instanceof Error ? error.message : 'OTP verify failed');
    }
  };

  const loadHistory = async (value = token) => {
    if (!value) return;
    try {
      const response = await fetch(`${API_URL}/api/v1/customer/orders`, { headers: authHeaders(value) });
      if (!response.ok) return;
      const data = await response.json();
      setHistory(Array.isArray(data.data) ? data.data : []);
    } catch { /* honest fallback: history stays empty */ }
  };

  const saveAddress = async (value = token) => {
    if (!value || !form.address) return;
    await fetch(`${API_URL}/api/v1/customer/addresses`, {
      method: 'POST', headers: authHeaders(value),
      body: JSON.stringify({ block: form.block, area: form.area, fullAddress: form.address, isDefault: true }),
    }).catch(() => undefined);
  };

  const checkZone = async () => {
    try {
      const response = await fetch(`${API_URL}/api/v1/customer/zones/check?block=${encodeURIComponent(form.block)}&area=${encodeURIComponent(form.area)}`);
      const data = await response.json();
      setZoneMessage(data.covered ? `Covered: ${data.zone}, max ${data.maxRadiusKm} km.` : 'This block is outside the pilot zone for now.');
    } catch {
      setZoneMessage('Zone check backend is offline.');
    }
  };

  const raiseDispute = async (orderId: string) => {
    if (!token) { setOtpMessage('Sign in with your login code before raising a dispute.'); return; }
    const response = await fetch(`${API_URL}/api/v1/customer/orders/${orderId}/dispute`, {
      method: 'POST', headers: authHeaders(),
      body: JSON.stringify({ issueType: 'missing_item', description: 'Customer reported from PWA', photoUrls: [], requestedAmountPaisa: 0 }),
    }).catch(() => null);
    setOtpMessage(response?.ok ? 'Dispute sent to the admin queue.' : 'Dispute did not go through; please check the backend.');
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">D</span><div><strong>Dropoo</strong><small>Johar Town pilot</small></div></div>
        <span className={`api-pill ${apiStatus}`}>{apiStatus === 'online' ? 'Backend online' : apiStatus === 'checking' ? 'Backend check…' : 'Prototype data'}</span>
      </header>

      <section className="hero">
        <p className="eyebrow">Home kitchens · Meal plans · Bakery</p>
        <h1>Home food, clear price.</h1>
        <p>Final total before you order. Cooking starts after COD confirmation. The home kitchen exact address stays private; only the area is shown.</p>
        <div className="trust-row"><span>✓ COD confirmation</span><span>✓ Rider fair pay</span><span>✓ Vendor ledger clear</span></div>
      </section>

      <section className="toolbar" aria-label="Search and categories">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search biryani, thali, bakery" />
        <div className="chip-row">
          {categories.map((item) => <button key={item} className={category === item ? 'chip active' : 'chip'} onClick={() => setCategory(item)}>{item}</button>)}
        </div>
      </section>

      <section className="vendor-grid">
        {filtered.map((vendor) => (
          <article className="vendor-card" key={vendor.id}>
            <div className="vendor-banner"><span>{vendor.typeLabel}</span><strong>{vendor.publicArea}</strong></div>
            <div className="card-body">
              <div className="vendor-head"><div><h2>{vendor.name}</h2><p>{vendor.publicArea} · {vendor.time}</p></div><span className="rating">★ {vendor.rating}</span></div>
              <p className="commission">Vendor commission {vendor.commission} · no forced discount</p>
              <p className="commission">{vendor.orderable ? '✓ Approved · ordering open' : `⛔ Not orderable: ${vendor.orderabilityMessage ?? 'Vendor is not approved or open'}`}</p>
              <ul className="menu-list">
                {vendor.items.map((item) => (
                  <li key={item.name}>
                    <div><strong>{item.name}</strong><small>{item.note}</small></div>
                    <span>{moneyFromRupees(item.price)}</span>
                    <button disabled={!vendor.orderable} onClick={() => addItem(vendor, item)}>{vendor.orderable ? 'Add' : 'Closed'}</button>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>

      <section className="checkout">
        <div>
          <p className="eyebrow dark">Login · Zone</p>
          <h2>{token ? 'Signed in' : 'Sign in with a login code'}</h2>
          <p className="muted">Use the mobile number from checkout. The login code comes from the backend; in dev mode it appears in the backend console. The pilot will use Google/email login.</p>
          <div className="form-grid">
            <button className="primary" type="button" onClick={() => void requestOtp()}>Send login code</button>
            <button className="primary" type="button" onClick={() => void checkZone()}>Check zone</button>
          </div>
          {zoneMessage && <p className="message success">{zoneMessage}</p>}
        </div>
        <form onSubmit={(event) => { event.preventDefault(); void verifyOtp(); }}>
          <label>Login code<input value={otp} onChange={(event) => setOtp(event.target.value)} placeholder="6-digit code" inputMode="numeric" /></label>
          <button className="primary" type="submit">Verify code</button>
          {otpMessage && <p className="message success">{otpMessage}</p>}
          {history.length > 0 && (
            <div>
              <h3>My orders</h3>
              {history.map((order) => (
                <div className="price-row" key={order.id}>
                  <span>{order.orderNumber} · {order.status}</span>
                  <button type="button" onClick={() => void raiseDispute(order.id)}>Dispute</button>
                </div>
              ))}
            </div>
          )}
          {lastOrderId && !history.length && <button type="button" onClick={() => void raiseDispute(lastOrderId)}>Dispute last order</button>}
        </form>
      </section>

      <section className="checkout">
        <div>
          <p className="eyebrow dark">Cart · COD</p>
          <h2>Final price, clear upfront</h2>
          {cart.map((line) => <div className="price-row" key={`${line.vendorId}-${line.name}`}><span>{line.name} × {line.qty}</span><strong>{moneyFromRupees(line.price * line.qty)}</strong></div>)}
          <div className="price-row"><span>Service fee</span><span>{moneyFromPaisa(quote.serviceFeePaisa)}</span></div>
          <div className="price-row"><span>Delivery 2–3 km</span><span>{moneyFromPaisa(quote.deliveryFeePaisa)}</span></div>
          <div className="price-row"><span>PRA Punjab sales tax ({(quote.salesTaxRateBps ?? 1600) / 100}% COD)</span><span>{moneyFromPaisa(quote.salesTaxPaisa ?? 0)}</span></div>
          <div className="price-row total"><span>Total COD</span><strong>{moneyFromPaisa(quote.totalPaisa)}</strong></div>
          <p className="muted">Tax is a separate line in the final price. Vendor net preview after commission and FBR withholding {moneyFromPaisa(quote.vendorNetPaisa)} · Rider floor {moneyFromPaisa(quote.riderFloorPayPaisa)}</p>
        </div>
        <form onSubmit={(event) => { event.preventDefault(); setOrderState('msr96'); }}>
          <label>Name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Your name" /></label>
          <label>Mobile (rider contact)<input required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="03xx xxxxxxx" inputMode="tel" /></label>
          <div className="form-grid">
            <label>Block<input required value={form.block} onChange={(event) => setForm({ ...form, block: event.target.value })} /></label>
            <label>Area<input required value={form.area} onChange={(event) => setForm({ ...form, area: event.target.value })} /></label>
          </div>
          <label>Full address<textarea required value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} placeholder="House, street, landmark" /></label>
          <button className="primary" disabled={orderState === 'sending' || cart.length === 0 || !primaryOrderable}>{!primaryOrderable ? 'Vendor not approved — ordering closed' : orderState === 'sending' ? 'Sending order…' : 'Confirm COD payment'}</button>
          {orderState === 'msr96' && (
            <div className="message" role="dialog" aria-label="MSR 4096 payment approval">
              <strong>MSR 4096 payment approval</strong>
              <p>Device and fingerprint approval is required before final COD payment confirmation. Browsing, menu and cart stay easy; 96 applies only to payment confirmation. In this prototype the button simulates approval; the real 96 interface connects later.</p>
              <button type="button" className="primary" onClick={() => void submitOrder()}>Approve with device and fingerprint (prototype)</button>
              <button type="button" onClick={() => setOrderState('idle')}>Cancel</button>
            </div>
          )}
          {orderMessage && <p className={orderState === 'placed' ? 'message success' : 'message error'}>{orderMessage}</p>}
          {orderState === 'placed' && <ol className="timeline"><li className="done">Placed</li><li className="active">Confirmation</li><li>Preparing</li><li>Rider</li><li>Delivered</li></ol>}
        </form>
      </section>

      <footer>Prototype: a real order goes through only with an approved vendor and the PostgreSQL backend online.</footer>
    </main>
  );
}
