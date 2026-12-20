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

## White + blue + orange (2026-12-20)
Sultan asked to try white, blue and orange. Recolored all panels and the
landing page: white background, blue primary (#0b4f9c, deep #072f5f,
bright #1473d1), orange accent/buttons (#f97316). Theme color, manifest
and icons updated to blue/orange. No new assets or fonts; vendor and
rider remain separate apps with no role switcher.
Bundle gzip unchanged: customer 73.0 KiB, admin 74.2 KiB, vendor
71.3 KiB, rider 71.5 KiB. Backend tests 60 pass, 0 fail; builds 5/5.
GitHub update only; no Cloudflare deploy.

## Bootstrap-style design system (2026-12-20)
Sultan order: apply the learned design system. Hand-trimmed Bootstrap-style
CSS only (`design-system/dropoo.css`, copied to each app `src/design.css`):
12-column grid, container for the customer website, container-fluid for
dashboards, cards, buttons, forms, tables, badges, alerts, chips, sidebar,
mobile bottom nav, utilities. White + blue + orange. No Bootstrap JS bundle
and no full Bootstrap CSS; duplicate panel CSS removed to offset the cost.
Vendor and rider remain separate apps with no role switcher; each build
excludes the other role's screen (verified). Customer service worker now
uses relative paths and stale-while-revalidate for hashed assets. Scale
path (lazy screens/images, cache headers at deploy, PostgreSQL-ready
backend) is documented in `design-system/README.md`. No Cloudflare deploy.

Bundle gzip (JS+CSS, KiB), before -> after:
| Panel | Before | After |
|---|---|---|
| Customer | 73.4 | 74.7 (incl. 0.6 service worker) |
| Admin | 74.2 | 75.1 |
| Vendor | 71.3 | 72.3 |
| Rider | 71.5 | 72.5 |

Backend tests 60 pass, 0 fail; builds backend, customer, admin, vendor,
rider 5/5 pass.
