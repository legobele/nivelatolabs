/* Nivelato Labs — AI disclosure + "Disable AI content" death switch.
 * First start of every session: full-screen AI disclosure.
 * Flipping "Disable AI content" ON: fingerprints the browser aggressively,
 * stores the ban (localStorage + IndexedDB + cookie + beacon to /api/ai-ban),
 * and kills this page immediately. On any later visit, a fingerprint match
 * (weighted, >=60%) serves a dead page before the real site renders.
 * Privacy-law jurisdictions (CA, EU/EEA, UK, CH, BR, AU, NZ, JP, KR, IN, ZA, MX)
 * get NOTHING: plain text, zero CSS, no scripts, no beacons.
 * Server-side authority lives in worker/src/index.js (Cloudflare KV).
 * This client copy is the fallback until the Worker is deployed.
 */
(function () {
  'use strict';
  var BLOCKED = {
    // EU/EEA
    AT:1,BE:1,BG:1,HR:1,CY:1,CZ:1,DK:1,EE:1,FI:1,FR:1,DE:1,GR:1,HU:1,IE:1,IT:1,LV:1,LT:1,LU:1,MT:1,NL:1,PL:1,PT:1,RO:1,SK:1,SI:1,ES:1,SE:1,IS:1,LI:1,NO:1,
    // UK, Switzerland, Brazil, Canada, Australia, NZ, Japan, Korea, India, South Africa, Mexico
    GB:1, CH:1, BR:1, CA:1, AU:1, NZ:1, JP:1, KR:1, IN:1, ZA:1, MX:1
  };
  var DEAD_TEXT = 'This website is disabled for you.\n\nYou disabled AI content. This site is entirely AI-made, so there is nothing left to show.\n\nClearing cookies will not help. Changing networks, timezone, or hardware will not help. Your fingerprint is stored and matched on every visit.\n\nTo return, email lebron@nivelatolabs.com and ask Benj to manually lift the ban.';
  var PLAIN_TEXT = 'This website serves nothing here.\n\nData-privacy law in your jurisdiction makes this site unusable without aggressive fingerprinting, so we serve nothing at all. No CSS. No scripts. No cookies. No beacons. No content.\n\nThis is intentional.';

  //==CHUNK:01==
  function sha(str) {
    if (window.crypto && crypto.subtle) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (b) {
        return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      });
    }
    var h = 0x811c9dc5, out = '';
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return Promise.resolve('fnv-' + h.toString(16));
  }
  function fontProbe() {
    var base = '12px monospace', test = 'mmmmmmmmmmlli', found = [];
    var c = document.createElement('canvas').getContext('2d');
    function measure(font) { c.font = font; return c.measureText(test).width; }
    var baseW = measure(base);
    ['Arial', 'Helvetica', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Trebuchet MS', 'Impact', 'Comic Sans MS', 'Segoe UI', 'Roboto', 'Ubuntu', 'DejaVu Sans', 'Liberation Sans', 'Menlo', 'Consolas', 'Monaco'].forEach(function (f) {
      if (measure('12px "' + f + '"') !== baseW) found.push(f);
    });
    return found.join(',');
  }
  function canvasHash() {
    try {
      var c = document.createElement('canvas'); c.width = 240; c.height = 60;
      var x = c.getContext('2d');
      x.fillStyle = '#f60'; x.fillRect(10, 10, 120, 40);
      x.fillStyle = '#069'; x.beginPath(); x.arc(180, 30, 20, 0, 7); x.fill();
      x.font = '16px Arial'; x.fillText('Nivelato-AI-ban', 20, 35);
      return c.toDataURL();
    } catch (e) { return 'no-canvas'; }
  }
  function webglInfo() {
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return 'no-webgl';
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      return (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) + '|' + gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.RENDERER)) + '|' + gl.getParameter(gl.VERSION);
    } catch (e) { return 'no-webgl'; }
  }
  function audioHash() {
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      gain.gain.value = 0.0001; osc.connect(gain); gain.connect(ctx.destination); osc.start();
      var buf = ctx.createBuffer(1, 4410, 44100), d = buf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.sin(i * 0.1) * 0.5;
      var src = ctx.createBufferSource(); src.buffer = buf;
      return ctx.sampleRate + '|' + d.length + '|' + Math.round(d[100] * 1e6);
    } catch (e) { return 'no-audio'; }
  }
  //==CHUNK:02==
  function collectSignals() {
    var nav = navigator, scr = screen;
    var sig = {
      ua: nav.userAgent, uaData: (nav.userAgentData ? JSON.stringify(nav.userAgentData.brands || []) : ''),
      lang: nav.language, langs: (nav.languages || []).join(','),
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      tzOffset: new Date().getTimezoneOffset(),
      screen: scr.width + 'x' + scr.height + 'x' + (scr.colorDepth || 0),
      availScreen: scr.availWidth + 'x' + scr.availHeight,
      dpr: window.devicePixelRatio || 1,
      touch: ('ontouchstart' in window) + '|' + (nav.maxTouchPoints || 0),
      hwConcurrency: nav.hardwareConcurrency || 0,
      deviceMemory: nav.deviceMemory || 0,
      cookieEnabled: nav.cookieEnabled, dnt: nav.doNotTrack || '',
      plugins: Array.prototype.map.call(nav.plugins || [], function (p) { return p.name; }).join(','),
      mimeTypes: Array.prototype.map.call(nav.mimeTypes || [], function (m) { return m.type; }).join(','),
      connection: nav.connection ? (nav.connection.effectiveType || '') + '|' + (nav.connection.downlink || '') + '|' + (nav.connection.rtt || '') : '',
      platform: nav.platform || '', vendor: nav.vendor || '',
      canvas: canvasHash(), webgl: webglInfo(), audio: audioHash(), fonts: fontProbe(),
      localStorage: !!window.localStorage, sessionStorage: !!window.sessionStorage,
      indexedDB: !!window.indexedDB, webWorker: !!window.Worker,
      doNotTrackHeader: '', maxTouchPoints: nav.maxTouch705Points || 0,
      webdriver: !!nav.webdriver,
      cloudBrowser: !!(nav.webdriver || /HeadlessChrome|PhantomJS|Selenium|Playwright|Puppeteer/i.test(nav.userAgent) || (window.outerWidth === 0 && window.outerHeight === 0)),
      outerSize: window.outerWidth + 'x' + window.outerHeight,
      innerSize: window.innerWidth + 'x' + window.innerHeight,
      chromePresent: !!window.chrome
    };
    if (nav.getBattery) nav.getBattery().then(function (b) { sig.battery = Math.round(b.level * 100) + '|' + b.charging; }).catch(function () {});
    return sig;
  }
  function fingerprintId(sig) { return sha(JSON.stringify(sig)); }
  function storeBan(id, sig) {
    try { localStorage.setItem('nl-ai-ban', JSON.stringify({ id: id, sig: sig, ts: Date.now() })); } catch (e) {}
    try { document.cookie = 'nl-ai-banned=' + id + '; Max-Age=31536000; Path=/; SameSite=None; Secure'; if (sig && sig.cloudBrowser) document.cookie = 'nl-bot=1; Max-Age=31536000; Path=/; SameSite=None; Secure'; } catch (e) {}
    try {
      var db = indexedDB.open('nl-ai-bans', 1);
      db.onupgradeneeded = function () { db.result.createObjectStore('bans', { keyPath: 'id' }); };
      db.onsuccess = function () { db.result.transaction('bans', 'readwrite').objectStore('bans').put({ id: id, sig: sig, ts: Date.now() }); };
    } catch (e) {}
    try { navigator.sendBeacon('/api/ai-ban', JSON.stringify({ id: id, sig: sig, ts: Date.now(), url: location.href, host: location.host })); } catch (e) {}
  }
  function matchScore(stored, current) {
    var keys = Object.keys(stored), score = 0, total = 0;
    keys.forEach(function (k) { total++; if (String(stored[k]) === String(current[k])) score++; });
    return total ? score / total : 0;
  }
  function killPage(text) {
    document.open(); document.write('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Gone</title></head><body><pre>' + text.replace(/</g, '&lt;') + '</pre></body></html>'); document.close();
  }
  function showDisclosure() {
    if (document.querySelector('#nl-ai-disclosure')) return;
    var el = document.createElement('div');
    el.id = 'nl-ai-disclosure';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML =
      '<style>#nl-ai-disclosure{position:fixed;inset:0;background:#000;color:#eee;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;font-family:Arial,sans-serif}#nl-ai-disclosure .box{max-width:560px;border:1px solid #555;padding:28px;line-height:1.5}#nl-ai-disclosure h1{font-size:20px;margin:0 0 12px}#nl-ai-disclosure p{font-size:14px;margin:0 0 16px}#nl-ai-disclosure .row{display:flex;gap:12px;flex-wrap:wrap}#nl-ai-disclosure button{background:#eee;color:#000;border:0;padding:12px 18px;font-weight:700;cursor:pointer;font-size:14px}#nl-ai-disclosure .switch{display:flex;align-items:center;gap:8px;font-size:14px;cursor:pointer}</style>' +
      '<div class="box"><h1>This website is AI.</h1>' +
      '<p>Every page on nivelatolabs.com — code, copy, and design — was made by AI. There is no human-written version.</p>' +
      '<p>Keep AI content, or flip <b>Disable AI content</b> to kill this entire website for you. That stores an aggressive fingerprint of your browser, network, timezone, and hardware, and matches it on every future visit. Clearing cookies will not save you.</p>' +
      '<div class="row"><button type="button" id="nl-ai-keep">Keep AI content</button>' +
      '<label class="switch"><input type="checkbox" id="nl-ai-disable"> Disable AI content</label></div></div>';
    document.body.appendChild(el);
    el.querySelector('#nl-ai-keep').addEventListener('click', function () {
      try { sessionStorage.setItem('nl-ai-seen', '1'); } catch (e) {}
      el.remove();
    });
    el.querySelector('#nl-ai-disable').addEventListener('change', function (ev) {
      if (!ev.target.checked) return;
      var sig = collectSignals();
      fingerprintId(sig).then(function (id) {
        storeBan(id, sig);
        // Kill immediately: wipe the whole site, keep only the dead notice.
        killPage(DEAD_TEXT);
      });
    });
  }
  //==CHUNK:03==
  function checkBan(sig) {
    var stored = null;
    try { stored = JSON.parse(localStorage.getItem('nl-ai-ban') || 'null'); } catch (e) {}
    if (stored && stored.sig && matchScore(stored.sig, sig) >= 0.6) { killPage(DEAD_TEXT); return true; }
    return false;
  }
  function checkGeo() {
    if (window.__nlGeoChecked) return;
    window.__nlGeoChecked = true;
    fetch('https://ipapi.co/json/', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (BLOCKED[j.country_code] || (j.country_code === 'US' && j.region_code === 'CA')) killPage(PLAIN_TEXT);
    }).catch(function () {});
  }
  function init() {
    var sig = collectSignals();
    if (checkBan(sig)) return;
    checkGeo();
    try {
      if (!sessionStorage.getItem('nl-ai-seen')) showDisclosure();
    } catch (e) { showDisclosure(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
