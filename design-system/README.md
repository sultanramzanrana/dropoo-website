# Dropoo Design System

Bootstrap-style, hand-trimmed to only what Dropoo uses. No Bootstrap JS
bundle and no full Bootstrap CSS: `dropoo.css` (about 1.9 KiB gzip) carries
the 12-column grid, `container` (website) / `container-fluid` (dashboards),
cards, buttons, forms, tables, badges, alerts, chips, sidebar, mobile
bottom nav and spacing/flex/text utilities. White + blue (#0b4f9c) +
orange (#f97316), system font only.

Source of truth: `design-system/dropoo.css`. Each app keeps a copy at
`src/design.css`, imported before its panel `styles.css` (panel rules win).
Edit the source, then copy to customer-pwa, admin-dashboard and
operations-ionic.

## Scale path (prepared, not live)
- Code split per screen: vendor/rider screens are lazy chunks and each app
  build excludes the other role. Keep new screens lazy.
- Lazy images: no raster images ship today; when vendor/menu photos land,
  use `loading="lazy"` + width/height (CSS already caps img to container).
- Cache: customer service worker (`customer-pwa/public/sw.js`) caches the
  shell and hashed assets stale-while-revalidate with relative paths.
  At deploy time (Cloudflare last, only when Sultan says) set immutable
  cache headers for hashed `/assets/*` and no-cache for HTML.
- Database path: backend already runs PostgreSQL-ready (migrations in
  `backend/migrations`, `DATABASE_URL` switch, in-memory prototype until
  then). Design work needs no schema change; live database is its own
  board issue, gated with legal/tax confirmation before launch.
