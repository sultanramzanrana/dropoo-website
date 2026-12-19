import { useState } from 'react';
import { IonBadge, IonButton, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonIcon, IonItem, IonLabel, IonList, IonProgressBar, IonToggle } from '@ionic/react';
import { receiptOutline, storefrontOutline, walletOutline } from 'ionicons/icons';
import { liveOrders } from '../data/mockData';
import { money } from '../money';

export default function VendorScreen() {
  const [open, setOpen] = useState(true);
  const [ready, setReady] = useState<string[]>([]);

  return (
    <div className="screen-stack">
      <IonCard className="hero-card">
        <IonCardHeader>
          <IonCardSubtitle>Vendor Panel · Home Kitchen</IonCardSubtitle>
          <IonCardTitle>Hadia's Kitchen</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <div className="toggle-row">
            <span>{open ? 'Shop is open' : 'Shop is closed'}</span>
            <IonToggle checked={open} onIonChange={(event) => setOpen(event.detail.checked)} />
          </div>
          <p>Commission 8% · Next-day payout · Clear ledger for every order. The exact home address is never shown to customers.</p>
          <div className="stat-grid">
            <div><strong>18 / 20</strong><span>Daily cap</span></div>
            <div><strong>Rs 16,560</strong><span>Tomorrow payout</span></div>
            <div><strong>4.9 ★</strong><span>Rating</span></div>
          </div>
          <IonProgressBar value={0.9} color="primary" />
          <p className="muted">You are near the cap. The shop auto-pauses after 20 orders to protect quality.</p>
        </IonCardContent>
      </IonCard>

      <IonCard>
        <IonCardHeader>
          <IonCardSubtitle>Live orders</IonCardSubtitle>
          <IonCardTitle>Cooking queue</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <IonList lines="full">
            {liveOrders.map((order) => (
              <IonItem key={order.id}>
                <IonIcon icon={storefrontOutline} slot="start" />
                <IonLabel>
                  <h2>{order.id} · {ready.includes(order.id) ? 'Ready for rider' : order.status}</h2>
                  <p>{order.customerArea} · COD {money(order.cod)} · Prep timer 18 min</p>
                </IonLabel>
                <IonButton slot="end" size="small" disabled={ready.includes(order.id)} onClick={() => setReady((current) => [...current, order.id])}>
                  {ready.includes(order.id) ? 'Ready ✓' : 'Ready'}
                </IonButton>
              </IonItem>
            ))}
          </IonList>
        </IonCardContent>
      </IonCard>

      <IonCard>
        <IonCardHeader>
          <IonCardSubtitle><IonIcon icon={receiptOutline} /> Per-order ledger</IonCardSubtitle>
          <IonCardTitle>Every rupee clear</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <div className="price-row"><span>Food sales</span><strong>Rs 18,000</strong></div>
          <div className="price-row"><span>Commission 8%</span><span>- Rs 1,440</span></div>
          <div className="price-row"><span>Forced discount</span><span>Rs 0</span></div>
          <div className="price-row total-row"><span>Net payout</span><strong>Rs 16,560</strong></div>
          <IonBadge color="success"><IonIcon icon={walletOutline} /> Next-day payout scheduled</IonBadge>
        </IonCardContent>
      </IonCard>
    </div>
  );
}
