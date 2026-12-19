# Dropoo Ionic Prototype

Lightweight Ionic React + TypeScript prototype for Dropoo.

## Run
```bash
npm install
npm run dev
```

## Build PWA
```bash
npm run build
```

## Later Android/iOS
```bash
npm install @capacitor/android @capacitor/ios
npx cap add android
npx cap add ios
npx cap sync
```

## Lightweight audit (2026-12-16, production build verified)

Role screens are lazy chunks now (`src/screens/`), so a customer never
downloads vendor/rider/admin code:

| Chunk | gzip |
|---|---|
| Customer screen | 774 B |
| Vendor screen | 544 B |
| Rider screen | 580 B |
| Admin screen | 451 B |
| **Ionic core (main chunk, first load)** | **~305 KB** |
| CSS | ~6.6 KB |

Honest finding: our own Dropoo code is tiny, but Ionic itself is not
lightweight on first load — `@ionic/react` registers its full component
set, so the main chunk stays ~305 KB gzip even after code-splitting.
After first load a PWA service worker caches it, so repeat visits are
fast; the cost is the very first open, which matters on slow mobile data
in Pakistan.

Options for Sultan to decide:
1. **Ionic everywhere** — one codebase, native feel, Android/iOS via
   Capacitor; accept ~305 KB gzip first load, cached after that.
2. **Hybrid (recommended to test)** — customer PWA in plain light React
   for fast first open; vendor/rider in Ionic+Capacitor where native
   feel and device features matter; admin as responsive web dashboard.
   Same backend/API/database either way, so no plan change.

Preview a panel directly: `/?role=vendor`, `/?role=rider`, `/?role=admin`.

Safety notes:
- No real customer/vendor/rider data in prototype.
- Money shown in rupees for prototype only; production API/database use paisa integers.
- Home-kitchen exact address is never shown publicly.
- Production auth, OTP, payment webhooks, and role checks must be enforced by backend API.

## Improved prototype screens (2026-12-16)
Customer, vendor, rider, and admin screens were upgraded from static cards to interactive prototype flows:
- Customer: search, category chips, add-to-cart, COD final-price quote, placed-order timeline, delivery OTP demo
- Vendor: open/close toggle, daily-cap progress, ready buttons, per-order ledger, next-day payout
- Rider: online toggle, fair-pay job offers, accept flow, pickup code, delivery OTP step, COD cash limit progress
- Admin: order filters, COD confirmation action, reconciliation card, payout queue card

Production build verified after upgrade. Role chunks remain small: Customer 1.74 KB gzip, Rider 1.72 KB, Admin 1.08 KB, Vendor 1.03 KB. Ionic core remains about 309 KB gzip on first load, so the hybrid customer-PWA decision is still open.
