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

## White + blue + orange — LOCKED (2026-12-20)
Sultan locked white, blue and orange on 2026-12-20: this stays, do not
change it. Recolored all panels and the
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

## Footer / bottom nav buttons (2026-12-20)
Sultan: footer buttons looked like plain text. Bottom nav is now a floating
white pill bar; each item is a real button card (soft-blue background, border,
shadow, 58px tap area, SVG icon + label). Active item is orange filled,
pressed state blue. Admin sidebar links use the same pill-button treatment.
White + blue + orange locked; panel load cap 75-80 KB gzip.

## Dashboard workflow (2026-12-20, Bootstrap + WordPress pattern)
Sidebar ordered by daily workflow: Dashboard, Orders, Vendors, Riders,
Payouts (admin only), Disputes, Settings last. Topbar with order search,
actionable alerts count and profile chip. KPI cards first; login notice only
when signed out (actionable). Orders table: badge status, row action
(Confirm COD), search/filter, pagination 5 per page. Role-based menu
visibility is UI only; backend authorization stays real. Mobile: sidebar
drawer + bottom nav real pill buttons. Vendor/rider already KPI hero first,
then work queue, then money.

## Quality inspection A-Z (2026-12-21)
Checklist-first inspection of the existing build (no new app). Fixed defects:
all gradients removed (solid white/blue/orange only), inline styles removed
(admin login inputs, vendor/rider progress bars), landing page style block
moved to docs/landing.css, small tap targets raised to 44px+ (btn-sm, chip,
switch; bottom nav already 58px), global focus-visible outline, missing
labels added (search, admin login, delivery code), empty states added
(customer search no-match, empty cart). Automation gate added:
tools/check_theme.py fails on inline style, style blocks, gradients,
theme-copy drift, missing bottom-nav pill rules, localStorage use.
Verified: theme check pass; backend tests 60 pass 0 fail; builds backend,
customer, admin, vendor, rider 5/5; vendor build contains no rider screen
and rider build contains no vendor screen; anchors resolve in every panel;
role scope, ledger/payout honesty and distance pricing covered by backend
tests. Bundle gzip JS+CSS: customer 77.4 KiB, admin 79.4 KiB, vendor
75.5 KiB, rider 75.8 KiB (cap 75-80 KiB). GitHub update only; no
Cloudflare deploy. Unconfirmed: real-device phone tap test by Sultan,
live backend still older code until Sultan orders Cloudflare deploy.
