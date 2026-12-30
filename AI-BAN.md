# AI disclosure + "Disable AI content" ban

## What it does
- **Every first start of a session** (sessionStorage, so every new tab/session): full-screen disclosure — the whole site is AI. Buttons: *Keep AI content* (dismiss) and a **Disable AI content** switch.
- Flipping the switch: collects ~25 fingerprint signals (canvas, WebGL renderer, fonts, audio, screen/DPR, timezone, language, hardware, battery, connection, UA, plugins, storage APIs…), SHA-256s them, stores the ban in localStorage + IndexedDB + a 1-year cookie, beacons it to `POST /api/ai-ban`, and kills the page immediately with a dead notice.
- Later visits: if ≥60% of the stored signals still match, the dead page replaces the site before real content shows. Clearing cookies alone does nothing — the fingerprint is the ban.
- **Privacy-law jurisdictions** (EU/EEA, UK, Switzerland, Brazil, Canada, Australia, NZ, Japan, Korea, India, South Africa, Mexico, California): serve **nothing** — plain text, zero CSS, no scripts/cookies/beacons. Client: ipapi.co lookup. Server (authoritative): the Worker below.

## Deploy
1. `python3 scripts/inject_ai_disclosure.py` then commit + push (GitHub Pages).
2. Cloudflare: create KV namespace, put its ID in `worker/wrangler.toml`, `wrangler secret put UNBAN_SECRET`, `wrangler deploy`. Route `nivelatolabs.com/*` and `www.nivelatolabs.com/*` — **not** `/gmordisco/*` (separate stack).
3. Manual unban (Benj): `curl -X POST https://nivelatolabs.com/api/ai-ban/unban -H "x-unban-secret: $SECRET" -d '{"id":"<fingerprintId>"}'`.

## Honest limits
- Fingerprinting cannot literally force someone to rebuild their digital life; it makes casual return (clear cookies, new tab, new IP) fail. The Worker KV ban + cookie is the strong half; the client-only fallback is weaker until the Worker is live.
- `dashboard.nivelatolabs.com`, `demo-elroble.nivelatolabs.com`, `models.nivelatolabs.com` are separate stacks — copy `assets/ai-disclosure.js` into them and route the Worker there too.
