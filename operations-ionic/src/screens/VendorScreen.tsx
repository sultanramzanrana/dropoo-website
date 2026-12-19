import { useEffect, useState } from 'react';
import { IonBadge, IonButton, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonIcon, IonItem, IonLabel, IonList, IonProgressBar, IonToggle } from '@ionic/react';
import { receiptOutline, storefrontOutline, walletOutline } from 'ionicons/icons';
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
  const [apiNote, setApiNote] = useState(opsToken() ? 'Backend orders load ho rahe hain…' : 'Prototype data — backend ke liye OTP login karo.');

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
        setApiNote('Account not linked: ye mobile kisi vendor record se linked nahi hai. Dropoo admin se apna number vendor record par link karwao, phir dobara login karo.');
      } else {
        setApiNote(e instanceof Error ? `Backend error: ${e.message} — prototype data dikh raha hai.` : 'Prototype data.');
      }
    }
  };
  useEffect(() => { void load(); }, []);

  const toggleOpen = async (value: boolean) => {
    setOpen(value);
    if (opsToken()) {
      try { await api(value ? '/api/v1/vendor/open' : '/api/v1/vendor/close', { method: 'POST', body: '{}' }); }
      catch (e) {
        if (isAccountNotLinked(e)) { setOpen(!value); setApiNote('Account not linked: shop open/close nahi ho sakta. Dropoo admin se apna number vendor record par link karwao.'); }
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
      <IonCard className="hero-card">
        <IonCardHeader>
          <IonCardSubtitle>Vendor Panel · Home Kitchen</IonCardSubtitle>
          <IonCardTitle>Hadia's Kitchen</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <div className="toggle-row">
            <span>{open ? 'Shop open hai' : 'Shop band hai'}</span>
            <IonToggle checked={open} onIonChange={(event) => void toggleOpen(event.detail.checked)} />
          </div>
          <p>Commission 8% · Next-day payout · Har order ka ledger clear. Exact home address customer ko nahi dikhta.</p>
          <div className="stat-grid">
            <div><strong>18 / 20</strong><span>Daily cap</span></div>
            <div><strong>{ledgerNet !== null ? money(Math.round(ledgerNet / 100)) : 'Rs 16,560'}</strong><span>{ledgerNet !== null ? 'Ledger net' : 'Kal payout (prototype)'}</span></div>
            <div><strong>4.9 ★</strong><span>Rating</span></div>
          </div>
          <IonProgressBar value={0.9} color="primary" />
          <p className="muted">Cap ke qareeb ho. 20 orders ke baad shop auto-pause, quality safe rahegi.</p>
        </IonCardContent>
      </IonCard>

      <IonCard>
        <IonCardHeader>
          <IonCardSubtitle>Owner · Branches · Managers</IonCardSubtitle>
          <IonCardTitle>Ek owner, zyada branches, zyada managers</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <p>Vendor restaurant owner hai. Manager owner ke neeche staff hai, sirf owner-granted branch(es) dekh sakta hai. Dusri branch tabhi dikhegi jab owner all-branch access de. Payout/commission/owner change manager nahi kar sakta.</p>
          <IonList lines="full">
            {(branches ?? [{ id: 'j2', name: 'J2 Main Branch (prototype)', publicArea: 'J2 Johar Town' }, { id: 'g1', name: 'G1 Branch (prototype)', publicArea: 'G1 Johar Town' }]).map((b: any) => (
              <IonItem key={b.id}><IonLabel><h2>{b.name}</h2><p>{b.publicArea}</p></IonLabel></IonItem>
            ))}
          </IonList>
          <p className="muted">{managers ? `Managers (owner view): ${managers.length}` : 'Manager list sirf owner ko dikhti hai. Manager access owner MSR 4096 approval se deta hai.'}</p>
        </IonCardContent>
      </IonCard>

      <IonCard>
        <IonCardHeader>
          <IonCardSubtitle>Live orders</IonCardSubtitle>
          <IonCardTitle>Cooking queue</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          <p className="muted">{apiNote}</p>
          <IonList lines="full">
            {displayOrders.map((order) => (
              <IonItem key={order.id}>
                <IonIcon icon={storefrontOutline} slot="start" />
                <IonLabel>
                  <h2>{order.label} · {ready.includes(order.id) ? 'Ready for rider' : order.status}</h2>
                  <p>{order.customerArea} · COD {money(order.cod)} · Prep timer 18 min</p>
                </IonLabel>
                <IonButton slot="end" size="small" disabled={ready.includes(order.id)} onClick={() => void markReady(order.raw)}>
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
          <IonCardTitle>Har rupee clear</IonCardTitle>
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
