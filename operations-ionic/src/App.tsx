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
      <nav className="bottom-nav" aria-label="App"><a href="#top">Home</a><a href="#work">{role === 'vendor' ? 'Orders' : 'Offers'}</a><a href="#money">{role === 'vendor' ? 'Ledger' : 'Cash-drop'}</a></nav>
      <p className="muted center">{role === 'vendor' ? 'Vendor app only: owner and owner-granted branch managers.' : 'Rider app only: offers, floor pay, pickup, delivery code and cash-drop.'}</p>
    </main>
  );
}
