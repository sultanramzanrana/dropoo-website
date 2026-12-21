import { useEffect, useState } from 'react';
import { liveOrders } from '../data/mockData';
import { money } from '../money';
import { api, isAccountNotLinked, opsToken } from '../api';

export default function VendorScreen() {
  const [open, setOpen] = useState(true);
  const [ready, setReady] = useState<string[]>([]);
  const [backendOrders, setBackendOrders] = useState<any[] | null>(null);
  const [ledgerNet, setLedgerNet] = useState<number | null>(null);
  const [branches, setBranches] = useState<any[] | null>(null);
  const [managers, setManagers] = useState<any[] | null>(null);
  const [apiNote, setApiNote] = useState(opsToken() ? 'Loading backend orders…' : 'Prototype data — sign in with a login code for backend data.');

  const load = async () => {
    if (!opsToken()) return;
    try {
      const orders = await api('/api/v1/vendor/orders');
      setBackendOrders(orders.data ?? []);
      // Ledger/managers are owner-only (manager only if owner grants ledger).
      try { const ledger = await api('/api/v1/vendor/ledger'); setLedgerNet(ledger.vendorNetPaisa ?? null); } catch { setLedgerNet(null); }
      try { const b = await api('/api/v1/vendor/branches'); setBranches(b.data ?? []); } catch { setBranches(null); }
      try { const m = await api('/api/v1/vendor/managers'); setManagers(m.data ?? []); } catch { setManagers(null); }
      setApiNote('Backend live data (dev store).');
    } catch (e) {
      if (isAccountNotLinked(e)) {
        // Fail-closed identity binding: no vendor record for this mobile, so
        // show no orders at all instead of prototype data as if it were theirs.
        setBackendOrders([]);
        setLedgerNet(null);
        setApiNote('Account not linked: this mobile is not linked to any vendor record. Ask the Dropoo admin to link your number to the vendor record, then sign in again.');
      } else {
        setApiNote(e instanceof Error ? `Backend error: ${e.message} — showing prototype data.` : 'Prototype data.');
      }
    }
  };
  useEffect(() => { void load(); }, []);

  const toggleOpen = async (value: boolean) => {
    setOpen(value);
    if (opsToken()) {
      try { await api(value ? '/api/v1/vendor/open' : '/api/v1/vendor/close', { method: 'POST', body: '{}' }); }
      catch (e) {
        if (isAccountNotLinked(e)) { setOpen(!value); setApiNote('Account not linked: the shop cannot open or close. Ask the Dropoo admin to link your number to the vendor record.'); }
      }
    }
  };
  const markReady = async (order: any) => {
    setReady((current) => [...current, order.id]);
    if (opsToken() && backendOrders) {
      try {
        if (order.status === 'confirmed') await api(`/api/v1/vendor/orders/${order.id}/accept`, { method: 'POST', body: '{}' });
        await api(`/api/v1/vendor/orders/${order.id}/ready`, { method: 'POST', body: '{}' });
        await load();
      } catch (e) { setApiNote(e instanceof Error ? e.message : 'Ready failed'); }
    }
  };
  const displayOrders = backendOrders
    ? backendOrders.map((o) => ({ id: o.id, label: o.orderNumber, customerArea: o.customerArea, status: o.status, cod: Math.round((o.quote?.totalPaisa ?? 0) / 100), raw: o }))
    : liveOrders.map((o) => ({ ...o, label: o.id, raw: o }));

  return (
    <div className="screen-stack">
      <section className="card hero">
        <div className="card-head">
          <p className="eyebrow">Vendor Panel · Home Kitchen</p>
          <h2>Hadia's Kitchen</h2>
        </div>
        <div>
          <div className="toggle-row">
            <span>{open ? 'Shop is open' : 'Shop is closed'}</span>
            <button className={open ? "switch on" : "switch"} aria-pressed={open} onClick={() => void toggleOpen(!open)}>{open ? "Open" : "Closed"}</button>
          </div>
          <p>Commission 8% · Next-day payout · Clear ledger for every order. The exact home address is never shown to customers.</p>
          <div className="stat-grid">
            <div><strong>18 / 20</strong><span>Daily cap</span></div>
            <div><strong>{ledgerNet !== null ? money(Math.round(ledgerNet / 100)) : 'Rs 16,560'}</strong><span>{ledgerNet !== null ? 'Ledger net' : 'Tomorrow payout (prototype)'}</span></div>
            <div><strong>4.9 ★</strong><span>Rating</span></div>
          </div>
          <div className="bar"><span className="bar-fill-90" /></div>
          <p className="muted">You are near the cap. The shop auto-pauses after 20 orders to protect quality.</p>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <p className="eyebrow">Owner · Branches · Managers</p>
          <h2>One owner, many branches, many managers</h2>
        </div>
        <div>
          <p>The vendor is the restaurant owner. A manager is staff under the owner and sees only owner-granted branch(es). Other branches appear only if the owner grants all-branch access. A manager cannot change payouts, commission or ownership.</p>
          <ul className="list">
            {(branches ?? [{ id: 'j2', name: 'J2 Main Branch (prototype)', publicArea: 'J2 Johar Town' }, { id: 'g1', name: 'G1 Branch (prototype)', publicArea: 'G1 Johar Town' }]).map((b: any) => (
              <li key={b.id} className="row"><div className="grow"><h2>{b.name}</h2><p>{b.publicArea}</p></div></li>
            ))}
          </ul>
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
          <ul className="list">
            {displayOrders.map((order) => (
              <li key={order.id} className="row">
                
                <div className="grow">
                  <h2>{order.label} · {ready.includes(order.id) ? 'Ready for rider' : order.status}</h2>
                  <p>{order.customerArea} · COD {money(order.cod)} · Prep timer 18 min</p>
                </div>
                <button className="btn primary" disabled={ready.includes(order.id)} onClick={() => void markReady(order.raw)}>
                  {ready.includes(order.id) ? 'Ready ✓' : 'Ready'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card" id="money">
        <div className="card-head">
          <p className="eyebrow"> Per-order ledger</p>
          <h2>Every rupee, clear</h2>
        </div>
        <div>
          <div className="price-row"><span>Food sales</span><strong>Rs 18,000</strong></div>
          <div className="price-row"><span>Commission 8%</span><span>- Rs 1,440</span></div>
          <div className="price-row"><span>Forced discount</span><span>Rs 0</span></div>
          <div className="price-row total-row"><span>Net payout</span><strong>Rs 16,560</strong></div>
          <span className="badge"> Next-day payout scheduled</span>
        </div>
      </section>
    </div>
  );
}
