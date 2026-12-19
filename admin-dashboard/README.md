# Dropoo Admin Dashboard

Responsive web dashboard for Dropoo operations. Plain React, no Ionic, per locked hybrid route.

## Run
```bash
npm install
cp .env.example .env
npm run dev
```

Backend should run separately from `../backend` on port 4000.

## Features
- Operations KPIs: orders, on-time, failed/refused, COD reconciliation
- Live order board with status filters
- COD confirmation action prototype
- Rider cash-drop reconciliation panel
- Vendor payout queue panel
- Vendor/rider verification queues
- Dispute/refund queue
- Backend admin orders fetch with prototype fallback data

## Production gates
- Admin login and role permissions enforced by backend
- Every money/rate/verification action writes audit log with reason
- Payout approval and refund decisions require idempotency keys
- Private documents use signed URLs and restricted storage
- Live PostgreSQL data replaces prototype fallback

## Build verification (2026-12-16)
- Production build passed.
- JS gzip and CSS gzip are recorded in the build output shown to Sultan.
- Dashboard uses backend admin orders when available and clearly labels prototype fallback data when backend is offline.

## Backend wiring (2026-12-16)
Admin login added; dashboard/orders/reconciliation/payouts/disputes load from protected backend APIs after login. COD confirm and payout generate/approve/mark-paid call backend with audit/idempotency. Prototype fallback remains labelled before login/offline.
