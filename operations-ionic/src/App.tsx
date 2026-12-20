import { Suspense, lazy, useState } from 'react';
import { opsToken, requestOtp, verifyOtp } from './api';
// Separate apps (Sultan order): build-time role lock, no role switcher,
// the other role's screen is excluded from each build.
const APP_ROLE: 'vendor' | 'rider' = import.meta.env.VITE_DROPOO_APP_ROLE === 'rider' ? 'rider' : 'vendor';
const VendorScreen = APP_ROLE === 'vendor' ? lazy(() => import('./screens/VendorScreen')) : null;
const RiderScreen = APP_ROLE === 'rider' ? lazy(() => import('./screens/RiderScreen')) : null;

export default function App() {
  const role = APP_ROLE;
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [nav, setNav] = useState('Home');
  const [msg, setMsg] = useState(opsToken() ? 'Signed in on this device.' : role === 'vendor'
    ? 'Owner or branch-manager mobile linked by the owner/admin. Otherwise prototype data is shown.'
    : 'Rider mobile linked by admin. Otherwise prototype data is shown.');
  return (
    <main className="container shell" id="top">
      <header className="topbar">
        <div className="brand"><span className="mark">D</span><div><strong>Dropoo {role === 'vendor' ? 'Vendor' : 'Rider'}</strong><small>{role === 'vendor' ? 'Orders · earnings · branches' : 'Offers · floor pay · cash-drop'}</small></div></div>
        <span className="pill">{role === 'vendor' ? 'Vendor app' : 'Rider app'}</span>
      </header>
      <section className="card login">
        <div className="fields">
          <label>Mobile<input className="form-control" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03xx xxxxxxx" inputMode="tel" autoComplete="tel" /></label>
          <label>Login code<input className="form-control" value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="6-digit" inputMode="numeric" autoComplete="one-time-code" /></label>
        </div>
        <div className="actions">
          <button className="btn ghost" onClick={async () => { try { await requestOtp(phone, role); setMsg('Login code sent (app-only verification; no WhatsApp/SMS).'); } catch (e) { setMsg(e instanceof Error ? e.message : 'Login code failed'); } }}>Send code</button>
          <button className="btn primary" onClick={async () => { try { await verifyOtp(phone, role, otp); setMsg('Signed in; loading your data.'); window.location.reload(); } catch (e) { setMsg(e instanceof Error ? e.message : 'Verify failed'); } }}>Verify</button>
        </div>
        <p className="muted">{msg}</p>
      </section>
      <Suspense fallback={<p className="muted center">Loading…</p>}>
        {role === 'vendor' && VendorScreen ? <VendorScreen /> : null}
        {role === 'rider' && RiderScreen ? <RiderScreen /> : null}
      </Suspense>
      <nav className="bottom-nav" aria-label="App"><a href="#top" className={nav === 'Home' ? 'active' : ''} aria-current={nav === 'Home' ? 'page' : undefined} onClick={() => setNav('Home')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/></svg><span>Home</span></a><a href="#work" className={nav === 'Work' ? 'active' : ''} aria-current={nav === 'Work' ? 'page' : undefined} onClick={() => setNav('Work')}>{role === 'vendor' ? <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 12H6.2L5 8zM9 8V6a3 3 0 0 1 6 0v2"/></svg><span>Orders</span></> : <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 16H6c1.5-1.7 2-3.2 2-6a4 4 0 0 1 8 0c0 2.8.5 4.3 2 6zM10 20a2.2 2.2 0 0 0 4 0"/></svg><span>Offers</span></>}</a><a href="#money" className={nav === 'Money' ? 'active' : ''} aria-current={nav === 'Money' ? 'page' : undefined} onClick={() => setNav('Money')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h13v3M3 7v10a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2zM16.5 14h.01"/></svg><span>{role === 'vendor' ? 'Ledger' : 'Cash-drop'}</span></a></nav>
      <p className="muted center">{role === 'vendor' ? 'Vendor app only: owner and owner-granted branch managers.' : 'Rider app only: offers, floor pay, pickup, delivery code and cash-drop.'}</p>
    </main>
  );
}
