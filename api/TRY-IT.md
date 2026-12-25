# Try Dropoo — Personal Package

One person, one 96 login. Personal try is **FREE** for 1 person.
Company use is $499/month and enterprise is from $4,999/month;
payment is not live yet, so company/enterprise use needs prior
written permission (see `LICENSE`).

Honest limit first: the server reports `productionReady: false`.
Separate Customer, Vendor, Rider, Admin and Super Admin gateways were recorded live 2026-12-24; the exact API base is not in the public registry and is not guessed here. Named exception: a rider fulfilment minimum may be readable, short-lived and consent-based; all other customer records are sealed. Nothing here should protect real customer data yet.

## 1. Live check (no account, no key)

```sh
curl -s https://msr4096.com/api96/health
```

## 2. Run it (Node 18+)

```sh
git clone https://github.com/sultanramzanrana/dropoo-website.git
cd dropoo-website/api
node test_client.mjs
node example.mjs
```

```js
import { createClient } from "./client.mjs";
const client = createClient({ username: "your-96-username" });
console.log(client.oneLogin);
console.log(client.freshApproval({ action: "payout-change", target: "item-reference-1" }));
console.log(await client.selfCheck());
```

## 3. Rules that never bend

1. One login. No per-product signup, password or account.
2. Customer data stays with the customer, sealed on their device.
   Only opaque references and sealed envelopes travel.
3. Fresh confirmation is bound to the exact product, action and
   target. One product's approval never opens another.
4. Refused, expired, offline or mismatched means nothing changes.
5. Quantum wording is "quantum-ready, both required" once
   deployed. No stronger claim is made.

Report issues on https://github.com/sultanramzanrana/dropoo-website — never send
passwords, passphrases, recovery phrases, private keys or
customer data.
