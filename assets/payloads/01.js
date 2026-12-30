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
  