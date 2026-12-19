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
  const [apiNote, setApiNote] = useState(opsToken() ? 'Backend offers load ho rahe hain…' : 'Prototype data — backend ke liye OTP login karo.');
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
      setApiNote('Backend live data (dev store). Pay floor se neeche kabhi nahi.');
    } catch (e) {
      if (isAccountNotLinked(e)) {
        // Fail-closed identity binding: no rider record for this mobile, so
        // show no offers at all instead of prototype data as if it were theirs.
        setBackendOffers([]);
        setEarnings(null);
        setCashInHand(null);
        setApiNote('Account not linked: ye mobile kisi rider record se linked nahi hai. Dropoo admin se apna number rider record par link karwao, phir dobara login karo.');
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
        if (isAccountNotLinked(e)) { setOnline(!value); setApiNote('Account not linked: online/offline nahi ho sakta. Dropoo admin se apna number rider record par link karwao.'); }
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
        setApiNote('Delivered. COD cash aur rider pay ledger mein record ho gaya.');
        await load();
      } catch (e) { setApiNote(e instanceof Error ? e.message : 'Delivery failed'); }
    } else {
      setApiNote('Prototype delivery complete. Backend ke liye OTP login karo.');
    }
  };

  const cashDrop = async () => {
    if (!opsToken()) { setApiNote('Cash-drop ke liye OTP login karo.'); return; }
    try {
      await api('/api/v1/rider/cash-drops', { method: 'POST', body: JSON.stringify({ amountPaisa: cashInHand ?? 0 }) });
      setApiNote('Cash-drop submit ho gaya, admin verify karega.');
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
          <IonCardTitle>Fair pay pehle clear</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <div className="toggle-row">
            <span>{online ? 'Online · lunch peak' : 'Offline'}</span>
            <IonToggle checked={online} onIonChange={(event) => void toggleOnline(event.detail.checked)} />
          </div>
          <p>Bid-down auction nahi. Job accept karne se pehle distance, wait, COD cash aur total pay clear.</p>
          <div className="stat-grid">
            <div><strong>{earnings !== null ? money(Math.round(earnings / 100)) : 'Rs 1,840'}</strong><span>{earnings !== null ? 'Ledger earnings' : 'Aaj earnings (prototype)'}</span></div>
            <div><strong>12</strong><span>Deliveries</span></div>
            <div><strong>4.9 ★</strong><span>Rating</span></div>
          </div>
        </IonCardContent>
      </IonCard>

      <IonCard>
        <IonCardHeader>
          <IonCardSubtitle>Job offers</IonCardSubtitle>
          <IonCardTitle>Pay floor se neeche kabhi nahi</IonCardTitle>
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
              <span><IonIcon icon={navigateOutline} /> Pickup par code dikhao: PK-731. Food photo confirm karo.</span>
              <IonButton expand="block" onClick={() => void pickup()}>Picked up</IonButton>
            </div>
          )}
          {accepted && step === 'delivered' && (
            <div className="success-box">
              <strong>Delivery step.</strong>
              <span><IonIcon icon={keyOutline} /> Customer OTP verify karo, phir COD cash record hoga.</span>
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
          <p className="muted">Limit ke andar ho. Shift end par cash-drop verify hoga, short/excess ledger mein clear dikhega.</p>
          <IonButton expand="block" fill="outline" onClick={() => void cashDrop()}>Cash-drop submit karo</IonButton>
        </IonCardContent>
      </IonCard>
    </div>
  );
}
