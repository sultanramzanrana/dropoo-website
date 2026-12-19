import { Suspense, lazy, useState } from 'react';
import { IonApp, IonButton, IonCard, IonCardContent, IonContent, IonHeader, IonIcon, IonInput, IonLabel, IonSegment, IonSegmentButton, IonTitle, IonToolbar } from '@ionic/react';
import { opsToken, requestOtp, verifyOtp } from './api';
import { bicycleOutline, storefrontOutline } from 'ionicons/icons';

type OpsRole = 'vendor' | 'rider';

// Vendor and rider are separate lazy chunks. Customer code is not in this
// app at all; customer PWA is plain React per locked hybrid route.
const VendorScreen = lazy(() => import('./screens/VendorScreen'));
const RiderScreen = lazy(() => import('./screens/RiderScreen'));

export default function App() {
  const initialRole = new URLSearchParams(window.location.search).get('role');
  const [role, setRole] = useState<OpsRole>(initialRole === 'rider' ? 'rider' : 'vendor');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loginMessage, setLoginMessage] = useState(opsToken() ? 'Backend login token saved.' : 'Sign in with a login code for backend orders; otherwise prototype data is shown.');

  return (
    <IonApp>
      <IonHeader>
        <IonToolbar color="primary">
          <IonIcon icon={role === 'vendor' ? storefrontOutline : bicycleOutline} slot="start" className="brand-icon" />
          <IonTitle>Dropoo Ops</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={role} onIonChange={(event) => setRole(event.detail.value as OpsRole)}>
            <IonSegmentButton value="vendor"><IonLabel>Vendor</IonLabel></IonSegmentButton>
            <IonSegmentButton value="rider"><IonLabel>Rider</IonLabel></IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen className="ion-padding app-content">
        <IonCard><IonCardContent>
          <div className="toggle-row">
            <IonInput label="Mobile" labelPlacement="stacked" value={phone} onIonInput={(e) => setPhone(e.detail.value ?? '')} placeholder="03xx xxxxxxx" />
            <IonInput label="OTP" labelPlacement="stacked" value={otp} onIonInput={(e) => setOtp(e.detail.value ?? '')} placeholder="6-digit" />
          </div>
          <div className="toggle-row">
            <IonButton size="small" onClick={async () => { try { await requestOtp(phone, role); setLoginMessage('Login code sent (dev: backend console).'); } catch (e) { setLoginMessage(e instanceof Error ? e.message : 'OTP failed'); } }}>Send code</IonButton>
            <IonButton size="small" color="success" onClick={async () => { try { await verifyOtp(phone, role, otp); setLoginMessage('Signed in; backend data will load.'); window.location.reload(); } catch (e) { setLoginMessage(e instanceof Error ? e.message : 'Verify failed'); } }}>Verify</IonButton>
          </div>
          <p className="muted">{loginMessage}</p>
        </IonCardContent></IonCard>
        <Suspense fallback={<p className="safety-note">Loading…</p>}>
          {role === 'vendor' ? <VendorScreen /> : <RiderScreen />}
        </Suspense>
        <p className="safety-note">Operations prototype only: real login, orders, cash-drop and payouts are enforced by the backend API.</p>
      </IonContent>
    </IonApp>
  );
}
