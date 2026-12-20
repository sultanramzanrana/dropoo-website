# Dropoo Operations plain React (lightweight, Ionic removed 2026-12-20 for load) App

Vendor + rider plain React (lightweight, Ionic removed 2026-12-20 for load) React app, split from the four-role prototype per locked hybrid route.

Customer PWA is plain React in `../customer-pwa`.
Admin dashboard will be responsive web, not plain React (lightweight, Ionic removed 2026-12-20 for load).
Backend/API/database are shared from `../backend`.

## Run
```bash
npm install
npm run dev
```

Preview vendor: `/?role=vendor`
Preview rider: `/?role=rider`

## Build
```bash
npm run build
```

## Capacitor later
```bash
npm install @capacitor/android @capacitor/ios
npx cap add android
npx cap add ios
npm run cap:sync
```

## Safety
- Prototype data only; no real vendor/rider/customer data.
- Production login, role checks, order actions, cash-drop and payout actions must be enforced by backend API.
- Vendor exact home address must never be shown to customers.
- Rider job pay must never go below locked floor.

## Split verification (2026-12-16)
- Production build passed.
- Vendor chunk: 1.03 KB gzip. Rider chunk: 1.72 KB gzip.
- Customer/Admin screen code is not present in this app.
- plain React (lightweight, Ionic removed 2026-12-20 for load) core remains about 308 KB gzip, acceptable for repeated vendor/rider work use and Capacitor packaging, not for customer first-open acquisition.

## Backend wiring (2026-12-16)
OTP login bar added. Vendor screen loads backend orders/ledger and open/close/ready actions; rider screen loads offers/earnings/profile and accept/pickup/delivered/cash-drop actions. Prototype fallback remains labelled without login/backend.
Identity binding is fail-closed: if the logged-in mobile is not linked by admin to a vendor/rider record, the backend returns 403 `ACCOUNT_NOT_LINKED` and the screen shows an honest "Account not linked" message with no orders/offers, instead of prototype data.
Set `VITE_API_URL` in `.env` (see `.env.example`).
