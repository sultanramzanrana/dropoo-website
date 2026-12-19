import { Suspense, lazy, useState } from 'react';
import {
  IonApp,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { homeOutline } from 'ionicons/icons';
import type { Role } from './data/mockData';

// Each role screen is its own lazy chunk: a customer never downloads
// the vendor/rider/admin code, and vice versa. Keeps first load light.
const CustomerScreen = lazy(() => import('./screens/CustomerScreen'));
const VendorScreen = lazy(() => import('./screens/VendorScreen'));
const RiderScreen = lazy(() => import('./screens/RiderScreen'));
const AdminScreen = lazy(() => import('./screens/AdminScreen'));

const roleLabels: Record<Role, string> = {
  customer: 'Customer',
  vendor: 'Vendor',
  rider: 'Rider',
  admin: 'Admin',
};

export default function App() {
  // ?role=vendor|rider|admin opens that panel directly (preview/testing).
  const initialRole = new URLSearchParams(window.location.search).get('role');
  const [role, setRole] = useState<Role>(
    initialRole === 'vendor' || initialRole === 'rider' || initialRole === 'admin' ? initialRole : 'customer',
  );

  return (
    <IonApp>
      <IonHeader>
        <IonToolbar color="primary">
          <IonIcon icon={homeOutline} slot="start" className="brand-icon" />
          <IonTitle>Dropoo</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={role} onIonChange={(event) => setRole(event.detail.value as Role)}>
            {(Object.keys(roleLabels) as Role[]).map((key) => (
              <IonSegmentButton key={key} value={key}>
                <IonLabel>{roleLabels[key]}</IonLabel>
              </IonSegmentButton>
            ))}
          </IonSegment>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen className="ion-padding app-content">
        <Suspense fallback={<p className="safety-note">Loading…</p>}>
          {role === 'customer' && <CustomerScreen />}
          {role === 'vendor' && <VendorScreen />}
          {role === 'rider' && <RiderScreen />}
          {role === 'admin' && <AdminScreen />}
        </Suspense>
        <p className="safety-note">Prototype only: no real data, no real orders, no payment. Production safety backend API se enforce hogi.</p>
      </IonContent>
    </IonApp>
  );
}
