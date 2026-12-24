import { useEffect, useState } from 'react';
import { money } from '../money';
import { api, isAccountNotLinked, opsToken } from '../api';

// Live PostgreSQL data only. No prototype/mock numbers: when signed out or
// the backend fails, the screen shows empty states, never invented stats.
// Optimistic updates always roll back on backend error.
export default function VendorScreen() {
  const [profile, setProfile] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState<string[]>([]);
  const [busy, setBusy] = useState<string[]>([]);
  const [backendOrders, setBackendOrders] = useState<any[] | null>(null);
  const [ledger, setLedger] = useState<any[] | null>(null);
  const [ledgerNet, setLedgerNet] = useState<number | null>(null);
  const [branches, setBranches] = useState<any[] | null>(null);
  const [managers, setManagers] = useState<any[] | null>(null);
  const [apiNote, setApiNote] = useState(opsToken() ? 'Loading live orders…' : 'Sign in with a linked login to load live data. Nothing is shown before sign-in.');

  const load = async () => {
    if (!opsToken()) return;
    try {
      const [prof, orders] = await Promise.all([api('/api/v1/vendor/profile'), api('/api/v1/vendor/orders')]);
      setProfile(prof);
      setOpen(Boolean(prof.isOpen));
      setBackendOrders(orders.data ?? []);
      try { const l = await api('/api/v1/vendor/ledger'); setLedger(l.data ?? []); setLedgerNet(l.vendorNetPaisa ?? null); } catch { setLedger(null); setLedgerNet(null); }
      try { const b = await api('/api/v1/vendor/branches'); setBranches(b.data ?? []); } catch { setBranches(null); }
      try { const m = await api('/api/v1/vendor/managers'); setManagers(m.data ?? []); } catch { setManagers(null); }
      setApiNote('Live data from the Dropoo database.');
    } catch (e) {
      setBackendOrders([]);
      setLedger(null); setLedgerNet(null); setBranches(null); setManagers(null);
      setApiNote(isAccountNotLinked(e)
        ? 'Account not linked: this mobile is not linked to any vendor record. Ask the Dropoo admin to link your number, then sign in again.'
        : `Backend error: ${e instanceof Error ? e.message : 'unavailable'} — no data shown.`);
    }
  };
  useEffect(() => { void load(); }, []);

  const toggleOpen = async (value: boolean) => {
    if (!opsToken()) { setApiNote('Sign in first. The shop state was not changed.'); return; }
    const previous = open;
    setOpen(value); // optimistic
    try {
      const updated = await api(value ? '/api/v1/vendor/open' : '/api/v1/vendor/close', { method: 'POST', body: '{}' });
      setOpen(Boolean(updated.isOpen ?? value));
      setProfile((p: any) => (p ? { ...p, isOpen: Boolean(updated.isOpen ?? value) } : p));
    } catch (e) {
      setOpen(previous); // rollback
      setApiNote(isAccountNotLinked(e)
        ? 'Account not linked: the shop cannot open or close.'
        : `Could not ${value ? 'open' : 'close'} the shop: ${e instanceof Error ? e.message : 'backend error'}. State rolled back.`);
    }
  };

  const markReady = async (order: any) => {
    if (!opsToken() || !backendOrders) { setApiNote('Sign in first. Nothing was marked ready.'); return; }
    if (busy.includes(order.id) || ready.includes(order.id)) return;
    setBusy((c) => [...c, order.id]);
    setReady((c) => [...c, order.id]); // optimistic
    try {
      if (order.status === 'confirmed') await api(`/api/v1/vendor/orders/${order.id}/accept`, { method: 'POST', body: '{}' });
      await api(`/api/v1/vendor/orders/${order.id}/ready`, { method: 'POST', body: '{}' });
      await load();
    } catch (e) {
      setReady((c) => c.filter((id) => id !== order.id)); // rollback
      setApiNote(`Ready failed and was rolled back: ${e instanceof Error ? e.message : 'backend error'}`);
    } finally {
      setBusy((c) => c.filter((id) => id !== order.id));
    }
  };

  const sum = (type: string) => (ledger ?? []).filter((e) => e.entryType === type).reduce((a, e) => a + e.amountPaisa, 0);
  const commissionPct = profile?.commissionRateBps != null ? profile.commissionRateBps / 100 : null;
  const cap = profile?.dailyOrderCap ?? null;
  const today = profile?.ordersToday ?? null;
  const capPct = cap && today != null ? Math.min(100, Math.round((today / cap) * 100)) : 0;

  return (
    <div className="screen-stack">
      <section className="card hero">
        <div className="card-head">
          <p className="eyebrow">Vendor Panel{profile?.vendorType ? ` · ${String(profile.vendorType).replace(/_/g, ' ')}` : ''}</p>
          <h2>{profile?.name ?? 'Vendor sign-in required'}</h2>
        </div>
        <div>
          <div className="toggle-row">
            <span>{open ? 'Shop is open' : 'Shop is closed'}</span>
            <button className={open ? 'switch on' : 'switch'} aria-pressed={open} onClick={() => void toggleOpen(!open)}>{open ? 'Open' : 'Closed'}</button>
          </div>
          <p>{commissionPct != null ? `Commission ${commissionPct}% · ` : ''}Next-day payout · Clear ledger for every order. The exact home address is never shown to customers.</p>
          <div className="stat-grid">
            <div><strong>{today != null && cap != null ? `${today} / ${cap}` : '—'}</strong><span>Daily cap</span></div>
            <div><strong>{ledgerNet !== null ? money(Math.round(ledgerNet / 100)) : '—'}</strong><span>Ledger net</span></div>
            <div><strong>{profile?.rating ? `${profile.rating} ★` : '—'}</strong><span>Rating</span></div>
          </div>
          {cap != null && today != null && (<>
            <div className="bar"><span className={`bar-fill-${Math.round(capPct / 10) * 10}`} /></div>
            <p className="muted">{today >= cap ? 'Daily cap reached. The shop auto-pauses to protect quality.' : `${cap - today} orders left in today's cap.`}</p>
          </>)}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <p className="eyebrow">Owner · Branches · Managers</p>
          <h2>One owner, many branches, many managers</h2>
        </div>
        <div>
          <p>The vendor is the restaurant owner. A manager is staff under the owner and sees only owner-granted branch(es). A manager cannot change payouts, commission or ownership.</p>
          {branches === null
            ? <p className="muted">Branches load after sign-in.</p>
            : branches.length === 0
              ? <p className="muted">No branches on this account yet.</p>
              : (<ul className="list">{branches.map((b: any) => (
                  <li key={b.id} className="row"><div className="grow"><h2>{b.name}</h2><p>{b.publicArea} · {b.isOpen ? 'Open' : 'Closed'}</p></div></li>
                ))}</ul>)}
          <p className="muted">{managers ? `Managers (owner view): ${managers.length}` : 'The manager list is visible to the owner only. The owner grants manager access with MSR 4096 approval.'}</p>
        </div>
      </section>

      <section className="card" id="work">
        <div className="card-head">
          <p className="eyebrow">Live orders</p>
          <h2>Cooking queue</h2>
        </div>
        <div>
          <p className="muted">{apiNote}</p>
          {!backendOrders || backendOrders.length === 0
            ? <p className="muted">No live orders right now.</p>
            : (<ul className="list">{backendOrders.map((order) => (
                <li key={order.id} className="row">
                  <div className="grow">
                    <h2>{order.orderNumber} · {ready.includes(order.id) ? 'Ready for rider' : order.status}</h2>
                    <p>{order.customerArea} · COD {money(Math.round((order.quote?.totalPaisa ?? 0) / 100))}{profile?.preparationTimeMinutes ? ` · Prep ${profile.preparationTimeMinutes} min` : ''}</p>
                  </div>
                  <button className="btn primary" disabled={ready.includes(order.id) || busy.includes(order.id)} onClick={() => void markReady(order)}>
                    {busy.includes(order.id) ? 'Sending…' : ready.includes(order.id) ? 'Ready ✓' : 'Ready'}
                  </button>
                </li>
              ))}</ul>)}
        </div>
      </section>

      <section className="card" id="money">
        <div className="card-head">
          <p className="eyebrow">Per-order ledger</p>
          <h2>Every rupee, clear</h2>
        </div>
        <div>
          {ledger === null
            ? <p className="muted">Ledger loads after owner sign-in (managers need an owner grant).</p>
            : (<>
              <div className="price-row"><span>Food sales</span><strong>{money(Math.round(sum('gross_food_sales') / 100))}</strong></div>
              <div className="price-row"><span>Commission{commissionPct != null ? ` ${commissionPct}%` : ''}</span><span>{money(Math.round(sum('vendor_commission') / 100))}</span></div>
              <div className="price-row"><span>Forced discount</span><span>{money(0)}</span></div>
              <div className="price-row total-row"><span>Net (ledger)</span><strong>{ledgerNet !== null ? money(Math.round(ledgerNet / 100)) : '—'}</strong></div>
              <span className="badge">Next-day payout, paid only with a real payment reference</span>
            </>)}
        </div>
      </section>
    </div>
  );
}
