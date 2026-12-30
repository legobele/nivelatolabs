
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
