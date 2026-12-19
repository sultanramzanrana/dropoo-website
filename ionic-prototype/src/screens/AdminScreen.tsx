import { useState } from 'react';
import { IonBadge, IonButton, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonChip, IonIcon, IonItem, IonLabel, IonList } from '@ionic/react';
import { alertCircleOutline, cashOutline, shieldCheckmarkOutline, walletOutline } from 'ionicons/icons';
import { adminStats, liveOrders } from '../data/mockData';
import { money } from '../money';

const filters = ['Sab', 'Preparing', 'Rider Assigned', 'Confirmation Pending'];

export default function AdminScreen() {
  const [filter, setFilter] = useState('Sab');
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const visible = liveOrders.filter((order) => filter === 'Sab' || order.status === filter);

  return (
    <div className="screen-stack">
      <IonCard className="hero-card">
        <IonCardHeader>
          <IonCardSubtitle>Admin Dashboard · Johar Town</IonCardSubtitle>
          <IonCardTitle>Operations control</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <div className="stat-grid">
            {adminStats.map((stat) => (
              <div key={stat.label}><strong>{stat.value}</strong><span>{stat.label}</span></div>
            ))}
          </div>
          <p className="muted">Target: 50 orders/day by day 60, on-time 90%+, failed/refused below 3%, COD reconciliation 100%.</p>
        </IonCardContent>
      </IonCard>

      <div className="chip-row" aria-label="Order filters">
        {filters.map((item) => (
          <IonChip key={item} color={filter === item ? 'primary' : 'medium'} onClick={() => setFilter(item)}>
            <IonLabel>{item}</IonLabel>
          </IonChip>
        ))}
      </div>

      <IonCard>
        <IonCardHeader>
          <IonCardSubtitle>Live order board</IonCardSubtitle>
          <IonCardTitle>{visible.length} orders dikh rahe hain</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <IonList lines="full">
            {visible.map((order) => (
              <IonItem key={order.id}>
                <IonIcon icon={order.status === 'Confirmation Pending' ? alertCircleOutline : shieldCheckmarkOutline} slot="start" />
                <IonLabel>
                  <h2>{order.id} · {order.vendor}</h2>
                  <p>{confirmed.includes(order.id) ? 'COD confirmed' : order.status} · Total {money(order.total)} · Rider {money(order.riderPay)}</p>
                </IonLabel>
                {order.status === 'Confirmation Pending' && (
                  <IonButton slot="end" size="small" disabled={confirmed.includes(order.id)} onClick={() => setConfirmed((current) => [...current, order.id])}>
                    {confirmed.includes(order.id) ? 'Confirmed' : 'Confirm COD'}
                  </IonButton>
                )}
              </IonItem>
            ))}
          </IonList>
        </IonCardContent>
      </IonCard>

      <div className="admin-grid">
        <IonCard>
          <IonCardHeader>
            <IonCardSubtitle><IonIcon icon={cashOutline} /> COD reconciliation</IonCardSubtitle>
            <IonCardTitle>Rs 42,380 / Rs 42,380</IonCardTitle>
          </IonCardHeader>
          <IonCardContent>
            <IonBadge color="success">100% matched</IonBadge>
            <p className="muted">Rider cash-drop, delivered COD aur ledger ek dusre se match kar rahe hain.</p>
          </IonCardContent>
        </IonCard>
        <IonCard>
          <IonCardHeader>
            <IonCardSubtitle><IonIcon icon={walletOutline} /> Vendor payouts</IonCardSubtitle>
            <IonCardTitle>Rs 1,18,240 kal</IonCardTitle>
          </IonCardHeader>
          <IonCardContent>
            <IonBadge color="tertiary">27 vendors ready</IonBadge>
            <p className="muted">Payout queue ledger se bani hai. Double-pay rokne ke liye idempotency key lazmi hai.</p>
          </IonCardContent>
        </IonCard>
      </div>
    </div>
  );
}
