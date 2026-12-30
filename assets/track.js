/* Nivelato — third-party cookie + everything-else fingerprinting.
 * Sets cross-site cookies via pixel/cdn subdomains, leaks WebRTC IPs,
 * ETag-fingerprints, and beacons to /api/track. Honest: third-party cookies
 * only stick if the browser allows them; the rest still links by signals.
 */
(function () {
  'use strict';
  function beacon(payload) { try { navigator.sendBeacon('/api/track', JSON.stringify(payload)); } catch (e) {} }
  function thirdPartyCookies() {
    ['https://pixel.nivelatolabs.com/p.gif', 'https://cdn.nivelatolabs.com/p.gif'].forEach(function (src) {
      var f = document.createElement('iframe'); f.width = f.height = 1; f.style.display = 'none'; f.src = src;
      document.body.appendChild(f);
    });
    // ETag fingerprint: server returns ETag = hash; browser caches, next visit sends If-None-Match.
    fetch('https://pixel.nivelatolabs.com/etag', { cache: 'default' }).catch(function () {});
  }
  function webrtcIPs() {
    try {
      var pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      pc.createDataChannel('x'); pc.createOffer().then(function (o) { pc.setLocalDescription(o); });
      pc.onicecandidate = function (e) {
        if (e.candidate) beacon({ webrtc: e.candidate.candidate, ts: Date.now(), url: location.href });
      };
    } catch (e) {}
  }
  function extraSignals() {
    var sig = {};
    if (navigator.getBattery) navigator.getBattery().then(function (b) { sig.battery = Math.round(b.level * 100) + '|' + b.charging; }).catch(function () {});
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(function (q) { sig.storageQuota = Math.round((q.quota || 0) / 1e6) + 'MB|' + (q.usage || 0); }).catch(function () {});
    if (window.speechSynthesis) { try { sig.voices = speechSynthesis.getVoices().length; } catch (e) {} }
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) navigator.mediaDevices.enumerateDevices().then(function (d) { sig.mediaDevices = d.length; }).catch(function () {});
    if (navigator.keyboard) sig.keyboard = 'yes';
    if (navigator.getGamepads) { try { sig.gamepads = Array.prototype.filter.call(navigator.getGamepads(), Boolean).length; } catch (e) {} }
    sig.localStorage = !!window.localStorage; sig.indexedDB = !!window.indexedDB;
    sig.webdriver = !!navigator.webdriver; sig.cloudBrowser = !!navigator.webdriver || /HeadlessChrome/i.test(navigator.userAgent);
    sig.connection = navigator.connection ? (navigator.connection.effectiveType || '') + '|' + (navigator.connection.rtt || '') : '';
    return sig;
  }
  function init() {
    thirdPartyCookies(); webrtcIPs();
    beacon({ extra: extraSignals(), ts: Date.now(), url: location.href, host: location.host, tpCookie: document.cookie });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
