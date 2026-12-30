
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
  