# Dropoo Lightweight Design (2026-12-20)

Sultan feedback: heavy load, not looking good. Coder-first, GitHub update only.
No Cloudflare deploy (last, only when Sultan says). No money. WhatsApp removed.

## Cause
Vendor/rider used Ionic: each app shipped ~1.37 MB JS (about 306 KB gzip)
plus 44.8 KB CSS (7.2 KB gzip) before the screen code.

## Fix
- Vendor/rider rewritten as plain React like customer (Ionic, Ionicons and
  Capacitor web deps removed from operations package).
- Separate vendor and rider builds remain separate; no role switcher; the
  other role's screen is excluded from each build; screens stay lazy chunks.
- Design system: deep green #064e2b + white + orange #f97316 accent,
  system font only, no web fonts, no heavy images, small CSS.
- Big clear prices/buttons: customer orange Add + 26px total, vendor
  orders/earnings stats, rider big Accept/Picked up/Delivered buttons,
  admin clean tables with clear stat numbers.

## Bundle gzip (JS+CSS, KiB)
| Panel | Before | After |
|---|---|---|
| Customer | 73.0 | 73.0 |
| Admin | 74.2 | 74.2 |
| Vendor | ~311 | 71.3 |
| Rider | ~312 | 71.5 |

Vendor/rider load cut by about 77%. Remaining size is mostly React itself.

## Verification
- Backend tests 60 pass, 0 fail; backend build pass.
- Builds: customer, admin, vendor, rider pass.
- No Ionic string in vendor/rider built output; vendor build has no rider
  screen and rider build has no vendor screen.
