// Nivelato Labs — AI-ban + privacy-law Worker.
// Route: nivelatolabs.com/* and www.nivelatolabs.com/* (do NOT route /gmordisco/* — separate stack).
// KV: AI_BANS namespace. Ban keys: ban:<fingerprintId> -> JSON {sig, ts, ip, host, url}.
// Unban (manual, by Benj): POST /api/ai-ban/unban  body {"id": "..."}  header x-unban-secret: <UNBAN_SECRET>
// Geo: request.cf.country in BLOCKED, or US + regionCode CA -> serve NOTHING: plain text, zero CSS.
// POST /api/ai-ban: store a ban, return 204. GET /api/ai-ban/check?id=... -> {banned: bool}
const BLOCKED = new Set([
  // EU/EEA
  'AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO',
  // UK, CH, BR, CA, AU, NZ, JP, KR, IN, ZA, MX
  'GB','CH','BR','CA','AU','NZ','JP','KR','IN','ZA','MX'
]);
const PLAIN = 'This website serves nothing here.\n\nData-privacy law in your jurisdiction makes this site unusable without aggressive fingerprinting, so we serve nothing at all. No CSS. No scripts. No cookies. No beacons. No content.\n\nThis is intentional.';
const DEAD = 'This website is disabled for you.\n\nYou disabled AI content. This site is entirely AI-made, so there is nothing left to show.\n\nClearing cookies will not help. Changing networks, timezone, or hardware will not help. Your fingerprint is stored and matched on every visit.\n\nTo return, email lebron@nivelatolabs.com and ask Benj to manually lift the ban.';
function plain(text) {
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/ai-ban' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      if (body && body.id) {
        await env.AI_BANS.put('ban:' + body.id, JSON.stringify({ ...body, ip: request.headers.get('CF-Connecting-IP') || '' }));
      }
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/api/ai-ban/unban' && request.method === 'POST') {
      if (request.headers.get('x-unban-secret') !== env.UNBAN_SECRET) return new Response('forbidden', { status: 403 });
      const body = await request.json().catch(() => ({}));
      if (body && body.id) await env.AI_BANS.delete('ban:' + body.id);
      return new Response('unbanned', { status: 200 });
    }
    if (url.pathname === '/api/ai-ban/check' && request.method === 'GET') {
      const banned = url.searchParams.get('id') ? !!(await env.AI_BANS.get('ban:' + url.searchParams.get('id'))) : false;
      return Response.json({ banned });
    }
    // Geo: serve nothing in privacy-law jurisdictions.
    const cf = request.cf || {};
    if (BLOCKED.has(cf.country) || (cf.country === 'US' && cf.regionCode === 'CA')) return plain(PLAIN);
    // Banned fingerprint cookie: dead page, no origin fetch.
    const cookie = request.headers.get('Cookie') || '';
    const m = cookie.match(/nl-ai-banned=([^;]+)/);
    if (m && await env.AI_BANS.get('ban:' + m[1])) return plain(DEAD);
    return fetch(request);
  }
};
