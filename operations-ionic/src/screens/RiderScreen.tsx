import { useEffect, useState } from 'react';
import { IonBadge, IonButton, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonIcon, IonItem, IonLabel, IonList, IonProgressBar, IonToggle } from '@ionic/react';
import { bicycleOutline, cashOutline, keyOutline, navigateOutline } from 'ionicons/icons';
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
      <IonCard className="hero-card">
        <IonCardHeader>
          <IonCardSubtitle>Rider Panel · Johar Town</IonCardSubtitle>
          <IonCardTitle>Fair pay, clear upfront</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <div className="toggle-row">
            <span>{online ? 'Online · lunch peak' : 'Offline'}</span>
            <IonToggle checked={online} onIonChange={(event) => void toggleOnline(event.detail.checked)} />
          </div>
          <p>No bid-down auction. Distance, wait, COD cash and total pay are clear before you accept a job.</p>
          <div className="stat-grid">
            <div><strong>{earnings !== null ? money(Math.round(earnings / 100)) : 'Rs 1,840'}</strong><span>{earnings !== null ? 'Ledger earnings' : 'Today earnings (prototype)'}</span></div>
            <div><strong>12</strong><span>Deliveries</span></div>
            <div><strong>4.9 ★</strong><span>Rating</span></div>
          </div>
        </IonCardContent>
      </IonCard>

      <IonCard>
        <IonCardHeader>
          <IonCardSubtitle>Job offers</IonCardSubtitle>
          <IonCardTitle>Pay never below the floor</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <p className="muted">{apiNote}</p>
          <IonList lines="full">
            {displayOffers.map((order) => (
              <IonItem key={order.id}>
                <IonIcon icon={bicycleOutline} slot="start" />
                <IonLabel>
                  <h2>{order.vendor} → {order.customerArea}</h2>
                  <p>Pay {money(order.riderPay)} · COD {money(order.cod)} · Wait ~5 min</p>
                  <IonBadge color="success">Floor pay locked</IonBadge>
                </IonLabel>
                <IonButton slot="end" size="small" disabled={!online || accepted === order.id} onClick={() => void accept(order.raw)}>
                  {accepted === order.id ? 'Accepted' : 'Accept'}
                </IonButton>
              </IonItem>
            ))}
          </IonList>

          {accepted && step === 'pickup' && (
            <div className="success-box">
              <strong>{accepted} accepted.</strong>
              <span><IonIcon icon={navigateOutline} /> Show the pickup code: PK-731. Confirm the food photo.</span>
              <IonButton expand="block" onClick={() => void pickup()}>Picked up</IonButton>
            </div>
          )}
          {accepted && step === 'delivered' && (
            <div className="success-box">
              <strong>Delivery step.</strong>
              <span><IonIcon icon={keyOutline} /> Verify the customer delivery code, then COD cash is recorded.</span>
              <input value={deliveryOtp} onChange={(e) => setDeliveryOtp(e.target.value)} placeholder="Delivery OTP" inputMode="numeric" style={{ padding: 12, borderRadius: 12, border: '1px solid #cbd5e1' }} />
              <IonButton expand="block" color="success" onClick={() => void deliver()}>OTP verify · Delivered</IonButton>
            </div>
          )}
        </IonCardContent>
      </IonCard>

      <IonCard>
        <IonCardHeader>
          <IonCardSubtitle><IonIcon icon={cashOutline} /> COD cash safety</IonCardSubtitle>
          <IonCardTitle>Same-day cash-drop</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <div className="price-row"><span>Cash in hand</span><strong>{cashInHand !== null ? money(Math.round(cashInHand / 100)) : 'Rs 1,958 (prototype)'}</strong></div>
          <div className="price-row"><span>Cash limit</span><span>Rs 10,000</span></div>
          <IonProgressBar value={0.196} color="warning" />
          <p className="muted">You are within the limit. Cash-drop is verified at shift end, and any short or excess shows clearly in the ledger.</p>
          <IonButton expand="block" fill="outline" onClick={() => void cashDrop()}>Submit cash-drop</IonButton>
        </IonCardContent>
      </IonCard>
    </div>
  );
}
