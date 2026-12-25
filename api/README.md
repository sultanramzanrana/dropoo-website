# Dropoo — Public Core/API Package

Single-person (Personal) public package for Dropoo, part of
the 96 ecosystem. This is the public client contract only: the
protection core, its formula and all customer data are private
and are never published.

## Honest status

- Ecosystem: expansion
- Frontend: live — https://sultanramzanrana.github.io/dropoo-website/
- Backend: live-origin-unrecorded
- Auth: product-accounts-96-protected (one 96 login, no per-product password)
- Customer data: sealed-with-named-exception
- productionReady: **false**
- Separate Customer, Vendor, Rider, Admin and Super Admin gateways were recorded live 2026-12-24; the exact API base is not in the public registry and is not guessed here. Named exception: a rider fulfilment minimum may be readable, short-lived and consent-based; all other customer records are sealed.

Registry-ready does not mean wired, and wired does not mean
production-ready. Do not use this package to protect real
customer data yet.

## Licence tiers

- Personal try: **FREE**, 1 person, one 96 login.
- Company: **$499/month**.
- Enterprise: **from $4,999/month**.
- Payment is not live yet; company/enterprise use needs prior
  written permission until payment and licence activation open.
  See `LICENSE`.

## Contents

- `client.mjs` — one-login descriptor, fresh-approval descriptor,
  sealed-envelope validator (refuses plaintext/secret fields) and
  `selfCheck()` against https://msr4096.com/api96/health
- `example.mjs` — runnable example
- `test_client.mjs` — offline tests
- `TRY-IT.md` — try-it guide
- `LICENSE` — licence terms

## Quick start (Node 18+)

```sh
node test_client.mjs
node example.mjs
```

Source: https://github.com/sultanramzanrana/dropoo-website/tree/main/api
