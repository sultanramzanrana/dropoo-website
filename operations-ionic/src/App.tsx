import { Suspense, lazy, useState } from 'react';
import { IonApp, IonButton, IonCard, IonCardContent, IonContent, IonHeader, IonIcon, IonInput, IonTitle, IonToolbar } from '@ionic/react';
import { opsToken, requestOtp, verifyOtp } from './api';
// Build-time constant: Vite replaces this, so the other role's screen
// chunk is excluded from each separate app build.
const APP_ROLE: 'vendor' | 'rider' = import.meta.env.VITE_DROPOO_APP_ROLE === 'rider' ? 'rider' : 'vendor';
import { bicycleOutline, storefrontOutline } from 'ionicons/icons';

// Vendor and rider are SEPARATE apps (Sultan order): each build is locked
// to one role via VITE_DROPOO_APP_ROLE at build time. There is no role
// switcher, and the other role's screen is not included in the build.
// Vendor app = vendor owner + branch managers under the owner.
// Rider app = rider only. Customer code is not in either app.
const VendorScreen = APP_ROLE === 'vendor' ? lazy(() => import('./screens/VendorScreen')) : null;
const RiderScreen = APP_ROLE === 'rider' ? lazy(() => import('./screens/RiderScreen')) : null;

export default function App() {
  const role = APP_ROLE;
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loginMessage, setLoginMessage] = useState(
    opsToken()
      ? 'Backend login token saved for this app.'
      : role === 'vendor'
        ? 'Vendor sign in: owner or branch manager mobile linked by the owner/admin. Otherwise prototype data is shown.'
        : 'Rider sign in: mobile linked by admin. Otherwise prototype data is shown.',
  );

  return (
    <IonApp>
      <IonHeader>
        <IonToolbar color="primary">
          <IonIcon icon={role === 'vendor' ? storefrontOutline : bicycleOutline} slot="start" className="brand-icon" />
          <IonTitle>{role === 'vendor' ? 'Dropoo Vendor' : 'Dropoo Rider'}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen className="ion-padding app-content">
        <IonCard><IonCardContent>
          <div className="toggle-row">
            <IonInput label="Mobile" labelPlacement="stacked" value={phone} onIonInput={(e) => setPhone(e.detail.value ?? '')} placeholder="03xx xxxxxxx" />
            <IonInput label="Login code" labelPlacement="stacked" value={otp} onIonInput={(e) => setOtp(e.detail.value ?? '')} placeholder="6-digit" />
          </div>
          <div className="toggle-row">
            <IonButton size="small" onClick={async () => { try { await requestOtp(phone, role); setLoginMessage('Login code sent (app-only verification; no WhatsApp/SMS).'); } catch (e) { setLoginMessage(e instanceof Error ? e.message : 'Login code failed'); } }}>Send code</IonButton>
            <IonButton size="small" color="success" onClick={async () => { try { await verifyOtp(phone, role, otp); setLoginMessage('Signed in; backend data will load.'); window.location.reload(); } catch (e) { setLoginMessage(e instanceof Error ? e.message : 'Verify failed'); } }}>Verify</IonButton>
          </div>
          <p className="muted">{loginMessage}</p>
        </IonCardContent></IonCard>
        <Suspense fallback={<p className="safety-note">Loading…</p>}>
          {role === 'vendor' && VendorScreen ? <VendorScreen /> : null}
          {role === 'rider' && RiderScreen ? <RiderScreen /> : null}
        </Suspense>
        <p className="safety-note">
          {role === 'vendor'
            ? 'Vendor app only: owner and owner-granted branch managers. Rider work is in the separate Dropoo Rider app.'
            : 'Rider app only: offers, floor pay, pickup, delivery code and cash-drop. Vendor work is in the separate Dropoo Vendor app.'}
        </p>
      </IonContent>
    </IonApp>
  );
}
