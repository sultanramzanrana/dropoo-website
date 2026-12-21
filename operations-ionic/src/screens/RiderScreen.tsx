import { useEffect, useState } from 'react';
import { liveOrders } from '../data/mockData';
import { money } from '../money';
import { api, isAccountNotLinked, opsToken } from '../api';

export default function RiderScreen() {
  const [online, setOnline] = useState(true);
  const [accepted, setAccepted] = useState<string | null>(null);
  const [step, setStep] = useState<'offer' | 'pickup' | 'delivered'>('offer');
  const [backendOffers, setBackendOffers] = useState<any[] | null>(null);
  const [earnings, setEarnings] = useState<number | null>(null);
  const [cashInHand, setCashInHand] = useState<number | null>(null);
  const [apiNote, setApiNote] = useState(opsToken() ? 'Loading backend offers…' : 'Prototype data — sign in with a login code for backend data.');
  const [deliveryOtp, setDeliveryOtp] = useState('');
  const [activeOrder, setActiveOrder] = useState<any>(null);

  const load = async () => {
    if (!opsToken()) return;
    try {
      const [offers, earn, profile] = await Promise.all([
        api('/api/v1/rider/offers'), api('/api/v1/rider/earnings'), api('/api/v1/rider/profile'),
      ]);
      setBackendOffers(offers.data ?? []);
      setEarnings(earn.totalPaisa ?? null);
      setCashInHand(profile.cashInHandPaisa ?? null);
      setOnline(Boolean(profile.isAvailable));
      setApiNote('Backend live data (dev store). Pay never goes below the floor.');
    } catch (e) {
      if (isAccountNotLinked(e)) {
        // Fail-closed identity binding: no rider record for this mobile, so
        // show no offers at all instead of prototype data as if it were theirs.
        setBackendOffers([]);
        setEarnings(null);
        setCashInHand(null);
        setApiNote('Account not linked: this mobile is not linked to any rider record. Ask the Dropoo admin to link your number to the rider record, then sign in again.');
      } else {
        setApiNote(e instanceof Error ? `Backend error: ${e.message} — prototype data.` : 'Prototype data.');
      }
    }
  };
  useEffect(() => { void load(); }, []);

  const toggleOnline = async (value: boolean) => {
    setOnline(value);
    if (opsToken()) {
      try { await api('/api/v1/rider/availability', { method: 'POST', body: JSON.stringify({ isAvailable: value }) }); }
      catch (e) {
        if (isAccountNotLinked(e)) { setOnline(!value); setApiNote('Account not linked: you cannot go online or offline. Ask the Dropoo admin to link your number to the rider record.'); }
      }
    }
  };

  const accept = async (offer: any) => {
    setAccepted(offer.id);
    setStep('pickup');
    if (opsToken() && backendOffers) {
      try {
        const result = await api(`/api/v1/rider/offers/${offer.id}/accept`, { method: 'POST', body: '{}' });
        setActiveOrder(result.order);
        await load();
      } catch (e) { setApiNote(e instanceof Error ? e.message : 'Accept failed'); }
    }
  };

  const pickup = async () => {
    setStep('delivered');
    if (opsToken() && activeOrder) {
      try {
        const order = await api(`/api/v1/rider/orders/${activeOrder.id}/picked-up`, {
          method: 'POST', body: JSON.stringify({ pickupCode: activeOrder.pickupCode }),
        });
        setActiveOrder(order);
      } catch (e) { setApiNote(e instanceof Error ? e.message : 'Pickup failed'); }
    }
  };

  const deliver = async () => {
    if (opsToken() && activeOrder) {
      try {
        const order = await api(`/api/v1/rider/orders/${activeOrder.id}/delivered`, {
          method: 'POST',
          body: JSON.stringify({ deliveryOtp, codCollectedPaisa: activeOrder.quote?.totalPaisa ?? 0 }),
        });
        setActiveOrder(order);
        setApiNote('Delivered. COD cash and rider pay are recorded in the ledger.');
        await load();
      } catch (e) { setApiNote(e instanceof Error ? e.message : 'Delivery failed'); }
    } else {
      setApiNote('Prototype delivery complete. Sign in with a login code for backend data.');
    }
  };

  const cashDrop = async () => {
    if (!opsToken()) { setApiNote('Sign in with a login code for cash-drop.'); return; }
    try {
      await api('/api/v1/rider/cash-drops', { method: 'POST', body: JSON.stringify({ amountPaisa: cashInHand ?? 0 }) });
      setApiNote('Cash-drop submitted; admin will verify it.');
    } catch (e) { setApiNote(e instanceof Error ? e.message : 'Cash-drop failed'); }
  };

  const displayOffers = backendOffers
    ? backendOffers.map((o) => ({
        id: o.id, vendor: o.pickupArea, customerArea: o.dropArea,
        riderPay: Math.round(o.offeredPayPaisa / 100), cod: Math.round(o.codCashPaisa / 100),
        status: `attempt ${o.attempt}`, raw: o,
      }))
    : liveOrders.map((o) => ({ ...o, raw: o }));

  return (
    <div className="screen-stack">
      <section className="card hero">
        <div className="card-head">
          <p className="eyebrow">Rider Panel · Johar Town</p>
          <h2>Fair pay, clear upfront</h2>
        </div>
        <div>
          <div className="toggle-row">
            <span>{online ? 'Online · lunch peak' : 'Offline'}</span>
            <button className={online ? "switch on" : "switch"} aria-pressed={online} onClick={() => void toggleOnline(!online)}>{online ? "Online" : "Offline"}</button>
          </div>
          <p>No bid-down auction. Distance, wait, COD cash and total pay are clear before you accept a job.</p>
          <div className="stat-grid">
            <div><strong>{earnings !== null ? money(Math.round(earnings / 100)) : 'Rs 1,840'}</strong><span>{earnings !== null ? 'Ledger earnings' : 'Today earnings (prototype)'}</span></div>
            <div><strong>12</strong><span>Deliveries</span></div>
            <div><strong>4.9 ★</strong><span>Rating</span></div>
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
          <ul className="list">
            {displayOffers.map((order) => (
              <li key={order.id} className="row">
                
                <div className="grow">
                  <h2>{order.vendor} → {order.customerArea}</h2>
                  <p>Pay {money(order.riderPay)} · COD {money(order.cod)} · Wait ~5 min</p>
                  <span className="badge">Floor pay locked</span>
                </div>
                <button className="btn primary" disabled={!online || accepted === order.id} onClick={() => void accept(order.raw)}>
                  {accepted === order.id ? 'Accepted' : 'Accept'}
                </button>
              </li>
            ))}
          </ul>

          {accepted && step === 'pickup' && (
            <div className="success-box">
              <strong>{accepted} accepted.</strong>
              <span> Show the pickup code: PK-731. Confirm the food photo.</span>
              <button className="btn primary big" onClick={() => void pickup()}>Picked up</button>
            </div>
          )}
          {accepted && step === 'delivered' && (
            <div className="success-box">
              <strong>Delivery step.</strong>
              <span> Verify the customer delivery code, then COD cash is recorded.</span>
              <input value={deliveryOtp} onChange={(e) => setDeliveryOtp(e.target.value)} placeholder="Delivery OTP" aria-label="Delivery code" inputMode="numeric" autoComplete="one-time-code" className="code-input" />
              <button className="btn primary big" onClick={() => void deliver()}>OTP verify · Delivered</button>
            </div>
          )}
        </div>
      </section>

      <section className="card" id="money">
        <div className="card-head">
          <p className="eyebrow"> COD cash safety</p>
          <h2>Same-day cash-drop</h2>
        </div>
        <div>
          <div className="price-row"><span>Cash in hand</span><strong>{cashInHand !== null ? money(Math.round(cashInHand / 100)) : 'Rs 1,958 (prototype)'}</strong></div>
          <div className="price-row"><span>Cash limit</span><span>Rs 10,000</span></div>
          <div className="bar"><span className="bar-fill-20" /></div>
          <p className="muted">You are within the limit. Cash-drop is verified at shift end, and any short or excess shows clearly in the ledger.</p>
          <button className="btn primary big" onClick={() => void cashDrop()}>Submit cash-drop</button>
        </div>
      </section>
    </div>
  );
}
