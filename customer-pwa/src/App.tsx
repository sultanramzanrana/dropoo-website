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
  publicCoordinates?: { latitude: number; longitude: number };
};
type CartLine = { vendorId: string; vendorName: string; vendorType: VendorType; name: string; price: number; qty: number };
type Quote = { serviceFeePaisa: number; deliveryFeePaisa: number; salesTaxPaisa: number; salesTaxRateBps: number; withholdingTaxPaisa: number; totalPaisa: number; vendorNetPaisa: number; riderFloorPayPaisa: number };

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const categories = ['All', 'Home Kitchen', 'Meal Plan', 'Bakery'];

const fallbackVendors: Vendor[] = [
  {
    id: 'hadia-kitchen', name: "Hadia's Kitchen", vendorType: 'home_kitchen', typeLabel: 'Home Kitchen', publicArea: 'J2 Johar Town', rating: 4.9, time: '35–45 min', commission: '8%',
    status: 'verifying', orderable: false, orderabilityMessage: 'Not approved yet — ordering is closed', publicCoordinates: { latitude: 31.4697, longitude: 74.2728 }, items: [
      { name: 'Chicken Biryani', price: 450, note: 'Friday special, raita included' },
      { name: 'Lentil and Rice Thali', price: 380, note: 'Light home-style meal' },
      { name: 'Weekly Lunch Plan', price: 2400, note: '6 lunch, student/office friendly' },
    ],
  },
  {
    id: 'homely-bites', name: 'Homely Bites', vendorType: 'home_kitchen', typeLabel: 'Home Kitchen', publicArea: 'Johar Town', rating: 4.8, time: '30–40 min', commission: '8%',
    status: 'verifying', orderable: false, orderabilityMessage: 'Not approved yet — ordering is closed', publicCoordinates: { latitude: 31.4650, longitude: 74.2800 }, items: [
      { name: 'Home Roti and Vegetables', price: 350, note: 'Fresh daily menu' },
      { name: 'Chicken Qorma Meal', price: 620, note: 'Family dinner pack option' },
    ],
  },
  {
    id: 'crumbs-bakers', name: 'Crumbs The Bakers', vendorType: 'bakery', typeLabel: 'Bakery', publicArea: 'Johar Town', rating: 4.9, time: 'Pre-order', commission: '8%',
    status: 'verifying', orderable: false, orderabilityMessage: 'Not approved yet — ordering is closed', publicCoordinates: { latitude: 31.4720, longitude: 74.2650 }, items: [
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
export function haversineKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.latitude - a.latitude) / 2) ** 2
    + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)) * 1000) / 1000;
}
function localQuote(foodTotalRupees: number, distanceKm: number | null): Quote {
  const foodPaisa = foodTotalRupees * 100;
  const serviceFeePaisa = Math.min(7500, Math.max(2000, Math.round(foodPaisa * 0.04)));
  // Delivery fee from real distance band only; unknown distance = no fee
  // shown as final (location required), never a hardcoded default.
  const band = distanceKm === null ? null
    : distanceKm <= 2 ? { fee: 9900, rider: 12000 }
    : distanceKm <= 3 ? { fee: 12900, rider: 15000 }
    : distanceKm <= 4 ? { fee: 15900, rider: 18000 } : null;
  const deliveryFeePaisa = foodPaisa > 0 && band ? band.fee : 0;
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
    riderFloorPayPaisa: band ? band.rider : 0,
  };
}

export default function App() {
  const [vendors, setVendors] = useState<Vendor[]>(fallbackVendors);
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'fallback'>('checking');
  const [query, setQuery] = useState('');
  const [nav, setNav] = useState('Home');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerCoordinates, setCustomerCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [cartMessage, setCartMessage] = useState('');
  const [quote, setQuote] = useState<Quote>(() => localQuote(1280, null));
  const [form, setForm] = useState({ name: '', phone: '', block: 'J', area: 'Johar Town', address: '' });
  const [orderState, setOrderState] = useState<'idle' | 'msr96' | 'sending' | 'placed' | 'error'>('idle');
  const [orderMessage, setOrderMessage] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  // Token in sessionStorage only (cleared when tab/app closes), never localStorage.
  const [token, setToken] = useState(() => sessionStorage.getItem('dropoo_customer_token') ?? '');
  const [otp, setOtp] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [zoneMessage, setZoneMessage] = useState('');
  const [lastOrderId, setLastOrderId] = useState('');
  const [msrToken, setMsrToken] = useState('');
  const [msrApprover, setMsrApprover] = useState('');

  const foodTotal = cart.reduce((sum, line) => sum + line.price * line.qty, 0);
  const primaryVendor = cart[0];
  const primaryVendorRecord = vendors.find((v) => v.id === primaryVendor?.vendorId);
  const distanceKm = customerCoordinates && primaryVendorRecord?.publicCoordinates
    ? haversineKm(primaryVendorRecord.publicCoordinates, customerCoordinates) : null;
  const primaryOrderable = vendors.find((v) => v.id === primaryVendor?.vendorId)?.orderable === true;

  useEffect(() => {
    fetch(`${API_URL}/api/v1/customer/vendors`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('API offline')))
      .then((data) => {
        setApiStatus('online');
        if (Array.isArray(data.data)) {
          setVendors((current) => [...current.map((v) => {
            const live = data.data.find((x: any) => x.id === v.id);
            return live ? { ...v, name: live.name ?? v.name, publicArea: live.publicArea ?? v.publicArea, status: live.status, orderable: live.orderable === true, orderabilityMessage: live.orderability?.message, publicCoordinates: live.publicCoordinates ?? v.publicCoordinates } : v;
          }), ...data.data.filter((x: any) => !current.some((v) => v.id === x.id)).map((x: any) => ({ id: x.id, name: x.name, vendorType: x.vendorType || 'home_kitchen', publicArea: x.publicArea || 'Johar Town', publicBlock: x.publicBlock || '', rating: x.rating || 0, categories: x.categories || [], status: x.status, orderable: x.orderable === true, orderabilityMessage: x.orderability?.message, publicCoordinates: x.publicCoordinates, items: [] }))]);
          // Live menu per vendor (production panel-read API); prototype
          // fallback items stay only when the API has no menu yet.
          for (const live of data.data) {
            fetch(`${API_URL}/api/v1/customer/vendors/${live.id}/menu`)
              .then((r) => (r.ok ? r.json() : null))
              .then((menu) => {
                if (menu?.items?.length) setVendors((current) => current.map((v) => v.id === live.id
                  ? { ...v, items: menu.items.map((i: any) => ({ name: i.name, price: Math.round(i.pricePaisa / 100), note: i.description ?? i.category ?? '' })) }
                  : v));
              })
              .catch(() => undefined);
          }
        }
      })
      .catch(() => setApiStatus('fallback'));
  }, []);

  useEffect(() => {
    setQuote(localQuote(foodTotal, distanceKm));
    if (!primaryVendor || foodTotal === 0 || !customerCoordinates) return;
    const controller = new AbortController();
    fetch(`${API_URL}/api/v1/customer/cart/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vendorId: primaryVendor.vendorId, vendorType: primaryVendor.vendorType, foodSubtotalPaisa: foodTotal * 100, customerCoordinates, paymentMethod: 'cod' }),
      signal: controller.signal,
    })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Quote offline')))
      .then((data) => {
        setQuote(data);
        setApiStatus('online');
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [foodTotal, primaryVendor?.vendorType, customerCoordinates, distanceKm]);

  const filtered = useMemo(() => vendors.filter((vendor) => {
    const matchesCategory = category === 'All' || vendor.typeLabel === category || vendor.items.some((item) => item.name.toLowerCase().includes(category.toLowerCase()));
    const text = `${vendor.name} ${vendor.typeLabel} ${vendor.publicArea} ${vendor.items.map((item) => item.name).join(' ')}`.toLowerCase();
    return matchesCategory && text.includes(query.toLowerCase());
  }), [vendors, category, query]);

  const addItem = (vendor: Vendor, item: MenuItem) => {
    // One-vendor cart: mixing vendors in one order is blocked clearly.
    if (cart.length > 0 && cart[0].vendorId !== vendor.id) {
      setCartMessage(`One order can contain items from one vendor only. Your cart has ${cart[0].vendorName}; please finish or clear that order before adding from ${vendor.name}.`);
      return;
    }
    setCartMessage('');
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
      if (!token) throw new Error('Please sign in first; orders are placed from your customer account.');
      if (!customerCoordinates) throw new Error('Please share your location so delivery distance and price are calculated from your real location.');
      const response = await fetch(`${API_URL}/api/v1/customer/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey,
          Authorization: `Bearer ${token}`,
          // Prototype approval header is sent ONLY in local dev builds.
          // Production builds never send it; the backend gate fails closed
          // until real MSR 4096 device + fingerprint is integrated.
          ...(import.meta.env.DEV ? { 'x-msr96-approval': 'prototype-approved' } : (msrToken ? { 'x-msr96-approval': msrToken, 'x-msr96-approver': msrApprover } : {})),
        },
        body: JSON.stringify({
          customerName: form.name,
          customerPhone: form.phone,
          vendorId: primaryVendor.vendorId,
          vendorType: primaryVendor.vendorType,
          customerCoordinates,
          address: { block: form.block, area: form.area, fullAddress: form.address },
          items: cart.map((line) => ({ vendorId: line.vendorId, name: line.name, unitPricePaisa: line.price * 100, quantity: line.qty })),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error?.message ?? 'Order failed');
      setOrderState('placed'); setCart([]); setMsrToken('');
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
      sessionStorage.setItem('dropoo_customer_token', data.accessToken);
      sessionStorage.setItem('dropoo_customer_refresh', data.refreshToken);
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

  async function googleLogin() {
    if (!GOOGLE_CLIENT_ID) { setOtpMessage('Google login setup is pending; use the login code for now.'); return; }
    try {
      const w = window as any;
      if (!w.google?.accounts?.id) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://accounts.google.com/gsi/client';
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Google sign-in could not load.'));
          document.head.appendChild(script);
        });
      }
      w.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response: any) => {
          const result = await fetch(`${API_URL}/api/v1/auth/google`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken: response.credential, role: 'customer' }),
          });
          const data = await result.json().catch(() => ({}));
          if (!result.ok || !data.accessToken) {
            setOtpMessage(data?.error?.message ?? 'Google login failed. Please retry.');
            return;
          }
          sessionStorage.setItem('dropoo_customer_token', data.accessToken);
          setToken(data.accessToken);
          setOtpMessage('Signed in with Google.');
        },
      });
      w.google.accounts.id.prompt();
    } catch (error) {
      setOtpMessage(error instanceof Error ? error.message : 'Google login failed.');
    }
  }


  return (
    <main className="container app-shell" id="top">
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

      <section className="toolbar" id="search" aria-label="Search and categories">
        <input className="form-control" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search biryani, thali, bakery" aria-label="Search food" />
        <div className="chip-row">
          {categories.map((item) => <button key={item} className={category === item ? 'chip active' : 'chip'} onClick={() => setCategory(item)}>{item}</button>)}
        </div>
      </section>

      <section className="row vendor-grid" id="menu">
        {filtered.length === 0 && <p className="alert alert-info message" role="status">No vendor matches this search. Try another dish or category.</p>}
        {filtered.map((vendor) => (
          <div className="col-md-6 col-lg-4 mb-3" key={vendor.id}><article className="card vendor-card">
            <div className="vendor-banner"><span>{vendor.typeLabel}</span><strong>{vendor.publicArea}</strong></div>
            <div className="card-body">
              <div className="vendor-head"><div><h2>{vendor.name}</h2><p>{vendor.publicArea} · {vendor.time}</p></div><span className="badge rating">★ {vendor.rating}</span></div>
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
          </article></div>
        ))}
      </section>

      <section className="card checkout" id="account">
        <div>
          <p className="eyebrow dark">Login · Zone</p>
          <h2>{token ? 'Signed in' : 'Sign in with Google or a login code'}</h2>
          <p className="muted">Google/email login is the pilot route. The login code below is the backup route; your mobile number is only for rider contact.</p>
          <div className="form-grid">
            <button className="btn btn-primary primary w-100" type="button" disabled={!GOOGLE_CLIENT_ID} onClick={() => void googleLogin()}>{GOOGLE_CLIENT_ID ? 'Sign in with Google' : 'Google login setup pending'}</button>
            <button className="btn btn-primary primary w-100" type="button" onClick={() => void requestOtp()}>Send login code</button>
            <button className="btn btn-primary primary w-100" type="button" onClick={() => void checkZone()}>Check zone</button>
          </div>
          {zoneMessage && <p className="alert alert-info message success">{zoneMessage}</p>}
        </div>
        <form onSubmit={(event) => { event.preventDefault(); void verifyOtp(); }}>
          <label>Login code<input className="form-control" value={otp} onChange={(event) => setOtp(event.target.value)} placeholder="6-digit code" inputMode="numeric" /></label>
          <button className="btn btn-primary primary w-100" type="submit">Verify code</button>
          {otpMessage && <p className="alert alert-info message success">{otpMessage}</p>}
          {history.length > 0 && (
            <div>
              <h3>My orders</h3>
              {history.map((order) => (
                <div className="price-row" key={order.id}>
                  <span>{order.orderNumber} · {order.status}</span>
                  <button type="button" className="btn btn-sm" onClick={() => void raiseDispute(order.id)}>Dispute</button>
                </div>
              ))}
            </div>
          )}
          {token && <button type="button" className="btn btn-sm" onClick={() => { sessionStorage.removeItem('dropoo_customer_token'); setToken(''); setHistory([]); }}>Sign out</button>}
          {lastOrderId && !history.length && <button type="button" className="btn btn-sm" onClick={() => void raiseDispute(lastOrderId)}>Dispute last order</button>}
        </form>
      </section>

      <section className="card checkout" id="cart">
        <div>
          <p className="eyebrow dark">Cart · COD</p>
          <h2>Final price, clear upfront</h2>
          {cartMessage && <p className="alert alert-danger message error">{cartMessage}</p>}
          <div className="price-row"><span>Delivery distance</span><span>{distanceKm === null ? 'Location required' : `${distanceKm.toFixed(2)} km (vendor to you)`}</span></div>
          <button type="button" className="btn btn-primary primary w-100" onClick={() => {
            if (!navigator.geolocation) { setCartMessage('Location is not available on this device; delivery price cannot be calculated without it.'); return; }
            navigator.geolocation.getCurrentPosition(
              (pos) => setCustomerCoordinates({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
              () => setCartMessage('Location permission denied; delivery distance and final price need your location.'),
            );
          }}>{customerCoordinates ? 'Location set ✓' : 'Use my location for delivery price'}</button>
          {cart.length === 0 && <p className="muted" role="status">Your cart is empty. Add an item from an approved vendor above.</p>}
          {cart.map((line) => <div className="price-row" key={`${line.vendorId}-${line.name}`}><span>{line.name} × {line.qty}</span><strong>{moneyFromRupees(line.price * line.qty)}</strong><button type="button" className="btn btn-sm" aria-label={`Remove one ${line.name}`} onClick={() => setCart((c) => c.map((l) => l === line ? { ...l, qty: l.qty - 1 } : l).filter((l) => l.qty > 0))}>−</button></div>)}
          {cart.length > 0 && <button type="button" className="btn btn-sm" onClick={() => setCart([])}>Clear cart</button>}
          <div className="price-row"><span>Service fee</span><span>{moneyFromPaisa(quote.serviceFeePaisa)}</span></div>
          <div className="price-row"><span>Delivery{distanceKm === null ? ' (location required)' : ` (${distanceKm.toFixed(2)} km)`}</span><span>{moneyFromPaisa(quote.deliveryFeePaisa)}</span></div>
          <div className="price-row"><span>PRA Punjab sales tax ({(quote.salesTaxRateBps ?? 1600) / 100}% COD)</span><span>{moneyFromPaisa(quote.salesTaxPaisa ?? 0)}</span></div>
          <div className="price-row total"><span>Total COD</span><strong>{moneyFromPaisa(quote.totalPaisa)}</strong></div>
          <p className="muted">Tax is a separate line in the final price. Vendor net preview after commission and FBR withholding {moneyFromPaisa(quote.vendorNetPaisa)} · Rider floor {moneyFromPaisa(quote.riderFloorPayPaisa)}</p>
        </div>
        <form onSubmit={(event) => { event.preventDefault(); setOrderState('msr96'); }}>
          <label>Name<input className="form-control" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Your name" /></label>
          <label>Mobile (rider contact)<input className="form-control" required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="03xx xxxxxxx" inputMode="tel" /></label>
          <div className="form-grid">
            <label>Block<input className="form-control" required value={form.block} onChange={(event) => setForm({ ...form, block: event.target.value })} /></label>
            <label>Area<input className="form-control" required value={form.area} onChange={(event) => setForm({ ...form, area: event.target.value })} /></label>
          </div>
          <label>Full address<textarea className="form-control" required value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} placeholder="House, street, landmark" /></label>
          <button className="btn btn-primary primary w-100" disabled={orderState === 'sending' || cart.length === 0 || !primaryOrderable}>{!primaryOrderable ? 'Vendor not approved — ordering closed' : orderState === 'sending' ? 'Sending order…' : 'Confirm COD payment'}</button>
          {orderState === 'msr96' && (
            <div className="message" role="dialog" aria-label="MSR 4096 payment approval">
              <strong>MSR 4096 payment approval</strong>
              <p>Device and fingerprint approval is required before final COD payment confirmation. Browsing, menu and cart stay easy; 96 applies only to payment confirmation. Paste the fresh approval token from your 96 approval page (valid 120 seconds) with your 96 username. Without it the backend blocks the order, fail-closed.</p>
              <label>96 username<input className="form-control" value={msrApprover} onChange={(event) => setMsrApprover(event.target.value)} autoComplete="username" /></label>
              <label>Approval token<input className="form-control" value={msrToken} onChange={(event) => setMsrToken(event.target.value)} autoComplete="off" /></label>
              <button type="button" className="btn btn-primary primary w-100" onClick={() => void submitOrder()}>{import.meta.env.DEV ? 'Approve with device and fingerprint (prototype-dev)' : 'Approve with device and fingerprint'}</button>
              <button type="button" className="btn btn-sm" onClick={() => setOrderState('idle')}>Cancel</button>
            </div>
          )}
          {orderMessage && <p className={orderState === 'placed' ? 'message success' : 'message error'}>{orderMessage}</p>}
          {orderState === 'placed' && <ol className="timeline"><li className="done">Placed</li><li className="active">Confirmation</li><li>Preparing</li><li>Rider</li><li>Delivered</li></ol>}
        </form>
      </section>

      <nav className="bottom-nav" aria-label="Customer"><a href="#top" className={nav === 'Home' ? 'active' : ''} aria-current={nav === 'Home' ? 'page' : undefined} onClick={() => setNav('Home')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/></svg><span>Home</span></a><a href="#menu" className={nav === 'Menu' ? 'active' : ''} aria-current={nav === 'Menu' ? 'page' : undefined} onClick={() => setNav('Menu')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg><span>Menu</span></a><a href="#cart" className={nav === 'Cart' ? 'active' : ''} aria-current={nav === 'Cart' ? 'page' : undefined} onClick={() => setNav('Cart')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 12.2A2 2 0 0 0 9.4 18h7.9a2 2 0 0 0 2-1.6L21 8H6M9 21h.01M18 21h.01"/></svg><span>Cart</span></a><a href="#account" className={nav === 'Account' ? 'active' : ''} aria-current={nav === 'Account' ? 'page' : undefined} onClick={() => setNav('Account')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1.5-4 5-6 8-6s6.5 2 8 6"/></svg><span>Account</span></a></nav>
      <footer>Prototype: a real order goes through only with an approved vendor and the PostgreSQL backend online.</footer>
    </main>
  );
}
