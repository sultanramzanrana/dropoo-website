import { useEffect, useState } from 'react';
import { money } from '../money';
import { api, isAccountNotLinked, opsToken } from '../api';

// Live PostgreSQL data only. No prototype/mock numbers: signed out or on
// backend error the screen shows empty states. Every optimistic update
// (online toggle, accept, pickup) rolls back on backend error.
export default function RiderScreen() {
  const [profile, setProfile] = useState<any>(null);
  const [online, setOnline] = useState(false);
  const [accepted, setAccepted] = useState<string | null>(null);
  const [step, setStep] = useState<'offer' | 'pickup' | 'delivered'>('offer');
  const [backendOffers, setBackendOffers] = useState<any[] | null>(null);
  const [earnings, setEarnings] = useState<number | null>(null);
  const [deliveries, setDeliveries] = useState<number | null>(null);
  const [cashInHand, setCashInHand] = useState<number | null>(null);
  const [apiNote, setApiNote] = useState(opsToken() ? 'Loading live offers…' : 'Sign in with a linked login to load live data. Nothing is shown before sign-in.');
  const [deliveryOtp, setDeliveryOtp] = useState('');
  const [activeOrder, setActiveOrder] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!opsToken()) return;
    try {
      const [offers, earn, prof, active] = await Promise.all([
        api('/api/v1/rider/offers'), api('/api/v1/rider/earnings'), api('/api/v1/rider/profile'),
        api('/api/v1/rider/orders/active').catch(() => null),
      ]);
      setBackendOffers(offers.data ?? []);
      setEarnings(earn.earningsPaisa ?? earn.totalPaisa ?? null);
      setDeliveries(earn.deliveries ?? null);
      setProfile(prof);
      setCashInHand(prof.cashInHandPaisa ?? null);
      setOnline(Boolean(prof.isAvailable));
      if (active) { setActiveOrder(active); setAccepted(active.id); setStep(active.status === 'picked_up' ? 'delivered' : 'pickup'); }
      setApiNote('Live data from the Dropoo database. Pay never goes below the floor.');
    } catch (e) {
      setBackendOffers([]); setEarnings(null); setDeliveries(null); setCashInHand(null); setProfile(null);
      setApiNote(isAccountNotLinked(e)
        ? 'Account not linked: this mobile is not linked to any rider record. Ask the Dropoo admin to link your number, then sign in again.'
        : `Backend error: ${e instanceof Error ? e.message : 'unavailable'} — no data shown.`);
    }
  };
  useEffect(() => { void load(); }, []);

  const toggleOnline = async (value: boolean) => {
    if (!opsToken()) { setApiNote('Sign in first. Online state was not changed.'); return; }
    const previous = online;
    setOnline(value); // optimistic
    try {
      const updated = await api('/api/v1/rider/availability', { method: 'POST', body: JSON.stringify({ isAvailable: value }) });
      setOnline(Boolean(updated.isAvailable ?? value));
      setProfile(updated);
    } catch (e) {
      setOnline(previous); // rollback
      setApiNote(isAccountNotLinked(e)
        ? 'Account not linked: you cannot go online or offline.'
        : `Could not go ${value ? 'online' : 'offline'}: ${e instanceof Error ? e.message : 'backend error'}. State rolled back.`);
    }
  };

  const accept = async (offer: any) => {
    if (!opsToken() || !backendOffers) { setApiNote('Sign in first. Nothing was accepted.'); return; }
    if (busy) return;
    setBusy(true);
    const prevAccepted = accepted; const prevStep = step;
    setAccepted(offer.id); setStep('pickup'); // optimistic
    try {
      const result = await api(`/api/v1/rider/offers/${offer.id}/accept`, { method: 'POST', body: '{}' });
      setActiveOrder(result.order);
      setAccepted(result.order?.id ?? offer.id);
      await load();
    } catch (e) {
      setAccepted(prevAccepted); setStep(prevStep); // rollback
      setApiNote(`Accept failed and was rolled back: ${e instanceof Error ? e.message : 'backend error'}`);
    } finally { setBusy(false); }
  };

  const pickup = async () => {
    if (!opsToken() || !activeOrder || busy) { setApiNote('No active backend order to pick up.'); return; }
    setBusy(true);
    const prevStep = step;
    setStep('delivered'); // optimistic
    try {
      const order = await api(`/api/v1/rider/orders/${activeOrder.id}/picked-up`, {
        method: 'POST', body: JSON.stringify({ pickupCode: activeOrder.pickupCode }),
      });
      setActiveOrder(order);
    } catch (e) {
      setStep(prevStep); // rollback
      setApiNote(`Pickup failed and was rolled back: ${e instanceof Error ? e.message : 'backend error'}`);
    } finally { setBusy(false); }
  };

  const deliver = async () => {
    if (!opsToken() || !activeOrder || busy) { setApiNote('Sign in and accept a live order first. Nothing was delivered.'); return; }
    setBusy(true);
    try {
      const order = await api(`/api/v1/rider/orders/${activeOrder.id}/delivered`, {
        method: 'POST',
        body: JSON.stringify({ deliveryOtp, codCollectedPaisa: activeOrder.quote?.totalPaisa ?? 0 }),
      });
      setActiveOrder(order);
      setAccepted(null); setStep('offer'); setDeliveryOtp('');
      setApiNote('Delivered. COD cash and rider pay are recorded in the ledger.');
      await load();
    } catch (e) {
      // No optimistic state was applied, so nothing to roll back; the
      // delivery step stays open for a corrected code.
      setApiNote(`Delivery not recorded: ${e instanceof Error ? e.message : 'backend error'}`);
    } finally { setBusy(false); }
  };

  const cashDrop = async () => {
    if (!opsToken()) { setApiNote('Sign in with a linked login for cash-drop.'); return; }
    if (busy) return;
    setBusy(true);
    try {
      await api('/api/v1/rider/cash-drops', {
        method: 'POST',
        headers: { 'Idempotency-Key': `cashdrop-${Date.now()}` },
        body: JSON.stringify({ amountPaisa: cashInHand ?? 0 }),
      });
      setApiNote('Cash-drop submitted; admin will verify it.');
      await load();
    } catch (e) { setApiNote(e instanceof Error ? e.message : 'Cash-drop failed'); }
    finally { setBusy(false); }
  };

  const cashLimit = profile?.cashLimitPaisa ?? null;
  const cashPct = cashLimit && cashInHand != null ? Math.min(100, Math.round((cashInHand / cashLimit) * 100)) : 0;

  return (
    <div className="screen-stack">
      <section className="card hero">
        <div className="card-head">
          <p className="eyebrow">Rider Panel · Johar Town</p>
          <h2>{profile?.name ? `${profile.name} · fair pay, clear upfront` : 'Fair pay, clear upfront'}</h2>
        </div>
        <div>
          <div className="toggle-row">
            <span>{online ? 'Online' : 'Offline'}</span>
            <button className={online ? 'switch on' : 'switch'} aria-pressed={online} onClick={() => void toggleOnline(!online)}>{online ? 'Online' : 'Offline'}</button>
          </div>
          <p>No bid-down auction. Distance, wait, COD cash and total pay are clear before you accept a job.</p>
          <div className="stat-grid">
            <div><strong>{earnings !== null ? money(Math.round(earnings / 100)) : '—'}</strong><span>Ledger earnings</span></div>
            <div><strong>{deliveries !== null ? deliveries : '—'}</strong><span>Deliveries</span></div>
            <div><strong>{profile?.rating ? `${profile.rating} ★` : '—'}</strong><span>Rating</span></div>
          </div>
        </div>
      </section>

      <section className="card" id="work">
        <div className="card-head">
          <p className="eyebrow">Job offers</p>
          <h2>Pay never below the floor</h2>
        </div>
        <div>
          <p className="muted">{apiNote}</p>
          {!backendOffers || backendOffers.length === 0
            ? <p className="muted">No live offers right now.</p>
            : (<ul className="list">{backendOffers.map((offer) => (
                <li key={offer.id} className="row">
                  <div className="grow">
                    <h2>{offer.pickupArea} → {offer.dropArea}</h2>
                    <p>Pay {money(Math.round(offer.offeredPayPaisa / 100))} · COD {money(Math.round(offer.codCashPaisa / 100))}</p>
                    <span className="badge">Floor pay locked</span>
                  </div>
                  <button className="btn primary" disabled={!online || busy || accepted === offer.id} onClick={() => void accept(offer)}>
                    {accepted === offer.id ? 'Accepted' : 'Accept'}
                  </button>
                </li>
              ))}</ul>)}

          {activeOrder && step === 'pickup' && (
            <div className="success-box">
              <strong>{activeOrder.orderNumber ?? 'Order'} accepted.</strong>
              <span> Show the pickup code{activeOrder.pickupCode ? `: ${activeOrder.pickupCode}` : ''}. Confirm the food photo.</span>
              <button className="btn primary big" disabled={busy} onClick={() => void pickup()}>{busy ? 'Sending…' : 'Picked up'}</button>
            </div>
          )}
          {activeOrder && step === 'delivered' && (
            <div className="success-box">
              <strong>Delivery step.</strong>
              <span> Verify the customer delivery code, then COD cash is recorded.</span>
              <input value={deliveryOtp} onChange={(e) => setDeliveryOtp(e.target.value)} placeholder="Delivery code" aria-label="Delivery code" inputMode="numeric" autoComplete="one-time-code" className="code-input" />
              <button className="btn primary big" disabled={busy || !deliveryOtp} onClick={() => void deliver()}>{busy ? 'Sending…' : 'Verify code · Delivered'}</button>
            </div>
          )}
        </div>
      </section>

      <section className="card" id="money">
        <div className="card-head">
          <p className="eyebrow">COD cash safety</p>
          <h2>Same-day cash-drop</h2>
        </div>
        <div>
          <div className="price-row"><span>Cash in hand</span><strong>{cashInHand !== null ? money(Math.round(cashInHand / 100)) : '—'}</strong></div>
          <div className="price-row"><span>Cash limit</span><span>{cashLimit !== null ? money(Math.round(cashLimit / 100)) : '—'}</span></div>
          {cashLimit !== null && cashInHand !== null && (<>
            <div className="bar"><span className={`bar-fill-${Math.round(cashPct / 10) * 10}`} /></div>
            <p className="muted">{cashInHand >= cashLimit
              ? 'Cash limit reached. Submit a cash-drop before taking more COD orders.'
              : 'You are within the limit. Cash-drop is verified at shift end, and any short or excess shows clearly in the ledger.'}</p>
          </>)}
          <button className="btn primary big" disabled={busy || !cashInHand} onClick={() => void cashDrop()}>Submit cash-drop</button>
        </div>
      </section>
    </div>
  );
}
