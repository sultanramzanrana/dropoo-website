import { useState } from 'react';
import { IonBadge, IonButton, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonIcon, IonItem, IonLabel, IonList, IonProgressBar, IonToggle } from '@ionic/react';
import { bicycleOutline, cashOutline, keyOutline, navigateOutline } from 'ionicons/icons';
import { liveOrders } from '../data/mockData';
import { money } from '../money';

export default function RiderScreen() {
  const [online, setOnline] = useState(true);
  const [accepted, setAccepted] = useState<string | null>(null);
  const [step, setStep] = useState<'offer' | 'pickup' | 'delivered'>('offer');

  const accept = (id: string) => {
    setAccepted(id);
    setStep('pickup');
  };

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
            <IonToggle checked={online} onIonChange={(event) => setOnline(event.detail.checked)} />
          </div>
          <p>No bid-down auction. Distance, wait, COD cash and total pay are clear before you accept a job.</p>
          <div className="stat-grid">
            <div><strong>Rs 1,840</strong><span>Today earnings</span></div>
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
          <IonList lines="full">
            {liveOrders.map((order) => (
              <IonItem key={order.id}>
                <IonIcon icon={bicycleOutline} slot="start" />
                <IonLabel>
                  <h2>{order.vendor} → {order.customerArea}</h2>
                  <p>Pay {money(order.riderPay)} · COD {money(order.cod)} · Wait ~5 min</p>
                  <IonBadge color="success">Floor pay locked</IonBadge>
                </IonLabel>
                <IonButton slot="end" size="small" disabled={!online || accepted === order.id} onClick={() => accept(order.id)}>
                  {accepted === order.id ? 'Accepted' : 'Accept'}
                </IonButton>
              </IonItem>
            ))}
          </IonList>

          {accepted && step === 'pickup' && (
            <div className="success-box">
              <strong>{accepted} accepted.</strong>
              <span><IonIcon icon={navigateOutline} /> Show the pickup code: PK-731. Confirm the food photo.</span>
              <IonButton expand="block" onClick={() => setStep('delivered')}>Picked up</IonButton>
            </div>
          )}
          {accepted && step === 'delivered' && (
            <div className="success-box">
              <strong>Delivery step.</strong>
              <span><IonIcon icon={keyOutline} /> Verify the customer delivery code, then COD cash is recorded.</span>
              <IonButton expand="block" color="success">OTP verified · Delivered</IonButton>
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
          <div className="price-row"><span>Cash in hand</span><strong>Rs 1,958</strong></div>
          <div className="price-row"><span>Cash limit</span><span>Rs 10,000</span></div>
          <IonProgressBar value={0.196} color="warning" />
          <p className="muted">You are within the limit. Cash-drop is verified at shift end, and any short or excess shows clearly in the ledger.</p>
        </IonCardContent>
      </IonCard>
    </div>
  );
}
