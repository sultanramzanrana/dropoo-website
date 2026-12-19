import { useMemo, useState } from 'react';
import { IonBadge, IonButton, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonChip, IonIcon, IonItem, IonLabel, IonList, IonNote, IonSearchbar } from '@ionic/react';
import { locationOutline, shieldCheckmarkOutline, timeOutline } from 'ionicons/icons';
import { vendors } from '../data/mockData';
import { money } from '../money';

type CartLine = { vendor: string; name: string; price: number; qty: number };
const categories = ['All', 'Home Kitchen', 'Meal Plan', 'Bakery'];

export default function CustomerScreen() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState<CartLine[]>([
    { vendor: "Hadia's Kitchen", name: 'Chicken Biryani', price: 450, qty: 2 },
    { vendor: "Hadia's Kitchen", name: 'Daal Chawal Thali', price: 380, qty: 1 },
  ]);
  const [placed, setPlaced] = useState(false);

  const filtered = vendors.filter((vendor) => {
    const matchesCategory = category === 'All' || vendor.type === category || vendor.items.some((item) => item.name.toLowerCase().includes(category.toLowerCase()));
    const text = `${vendor.name} ${vendor.type} ${vendor.area} ${vendor.items.map((item) => item.name).join(' ')}`.toLowerCase();
    return matchesCategory && text.includes(query.toLowerCase());
  });

  const foodTotal = cart.reduce((sum, line) => sum + line.price * line.qty, 0);
  const quote = useMemo(() => {
    const serviceFee = Math.min(75, Math.max(20, Math.round(foodTotal * 0.04)));
    const deliveryFee = foodTotal > 0 ? 129 : 0;
    return { serviceFee, deliveryFee, total: foodTotal + serviceFee + deliveryFee };
  }, [foodTotal]);

  const addItem = (vendor: string, name: string, price: number) => {
    setPlaced(false);
    setCart((current) => {
      const existing = current.find((line) => line.vendor === vendor && line.name === name);
      if (existing) return current.map((line) => line === existing ? { ...line, qty: line.qty + 1 } : line);
      return [...current, { vendor, name, price, qty: 1 }];
    });
  };

  return (
    <div className="screen-stack">
      <section className="hero-panel">
        <p className="eyebrow">Johar Town Pilot · 4 km delivery</p>
        <h1>Home food, clear price.</h1>
        <p>Home kitchens, weekly meal plans and bakery pre-orders. No hidden charges; final total before you order.</p>
        <div className="trust-row">
          <span><IonIcon icon={shieldCheckmarkOutline} /> COD confirmation</span>
          <span><IonIcon icon={locationOutline} /> Area only, home address private</span>
          <span><IonIcon icon={timeOutline} /> Lunch + dinner slots</span>
        </div>
      </section>

      <IonSearchbar value={query} placeholder="Search biryani, thali, bakery" onIonInput={(event) => setQuery(event.detail.value ?? '')} />
      <div className="chip-row" aria-label="Categories">
        {categories.map((item) => (
          <IonChip key={item} color={category === item ? 'primary' : 'medium'} onClick={() => setCategory(item)}>
            <IonLabel>{item}</IonLabel>
          </IonChip>
        ))}
      </div>

      {filtered.map((vendor) => (
        <IonCard key={vendor.id} className="vendor-card">
          <div className="vendor-banner"><span>{vendor.type}</span><strong>{vendor.area}</strong></div>
          <IonCardHeader>
            <IonCardSubtitle>{vendor.type} · {vendor.area}</IonCardSubtitle>
            <IonCardTitle>{vendor.name}</IonCardTitle>
          </IonCardHeader>
          <IonCardContent>
            <div className="badge-row">
              <IonBadge color="success">★ {vendor.rating}</IonBadge>
              <IonBadge color="medium">{vendor.time}</IonBadge>
              <IonBadge color="tertiary">Vendor commission {vendor.commission}</IonBadge>
            </div>
            <IonList lines="none">
              {vendor.items.map((item) => (
                <IonItem key={item.name}>
                  <IonLabel>
                    <h3>{item.name}</h3>
                    <p>Made fresh to order</p>
                  </IonLabel>
                  <IonNote slot="end">{money(item.price)}</IonNote>
                  <IonButton slot="end" size="small" fill="outline" onClick={() => addItem(vendor.name, item.name, item.price)}>Add</IonButton>
                </IonItem>
              ))}
            </IonList>
          </IonCardContent>
        </IonCard>
      ))}

      <IonCard className="checkout-card">
        <IonCardHeader>
          <IonCardSubtitle>Cart · COD</IonCardSubtitle>
          <IonCardTitle>Final price, clear upfront</IonCardTitle>
        </IonCardHeader>
        <IonCardContent>
          {cart.length === 0 ? <p>Your cart is empty. Add an item above.</p> : cart.map((line) => (
            <div className="price-row" key={`${line.vendor}-${line.name}`}>
              <span>{line.name} × {line.qty}</span><strong>{money(line.price * line.qty)}</strong>
            </div>
          ))}
          <div className="price-row"><span>Service fee</span><span>{money(quote.serviceFee)}</span></div>
          <div className="price-row"><span>Delivery 2–3 km</span><span>{money(quote.deliveryFee)}</span></div>
          <div className="price-row total-row"><span>Total COD</span><strong>{money(quote.total)}</strong></div>
          <IonButton expand="block" disabled={cart.length === 0} onClick={() => setPlaced(true)}>
            Confirm COD order
          </IonButton>
          {placed && (
            <div className="success-box">
              <strong>Order DRP-1004 placed.</strong>
              <span>The kitchen starts cooking after in-app confirmation. Delivery code: 4821</span>
              <ol className="timeline"><li className="done">Placed</li><li className="active">Confirmation</li><li>Preparing</li><li>Rider</li><li>Delivered</li></ol>
            </div>
          )}
        </IonCardContent>
      </IonCard>
    </div>
  );
}
