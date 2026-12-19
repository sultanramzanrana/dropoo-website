# Dropoo Customer PWA

Plain lightweight React PWA for Dropoo customers. No Ionic on customer side, per locked hybrid route.

## Run
```bash
npm install
cp .env.example .env
npm run dev
```

Backend should run separately from `../backend` on port 4000.

## Build
```bash
npm run build
```

## Features
- Johar Town vendor list from backend API with local fallback seed for prototype preview
- Search and category filters
- Add-to-cart
- Backend cart quote with local fallback calculation
- COD checkout form
- Order submission with idempotency key
- PWA manifest, icon, and service worker cache
- Home-kitchen exact address never shown; public area only

## Honest limits
- Real orders need backend running with PostgreSQL and approved vendors.
- OTP login, WhatsApp confirmation provider, payment provider, and live tracking are next integrations.
- If backend is offline, checkout shows an error instead of pretending the order was placed.

## Build verification (2026-12-16)
- Production build passed.
- JS: 228.45 KB, gzip 71.75 KB.
- CSS: 4.89 KB, gzip 1.62 KB.
- Compared with Ionic prototype core at about 309 KB gzip, customer first-load JS is about 4.3x lighter.
- PostgreSQL integration already exists in backend; live database still needs DATABASE_URL, migrations, and approved vendors before real orders.

## Backend wiring (2026-12-16)
OTP login, zone check, address save, order history and dispute actions connect to backend APIs. Prototype fallback vendors remain labelled when backend is offline.
