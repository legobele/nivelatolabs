/* Nivelato — social circle graph. Manual link (no X API key) + server graph.
 * POST /api/graph {id, handle, platform, friends:[ids]} -> KV graph:<id>.
 * Auto-ban: POST /api/auto-ban {id} bans id + all supporters + friends (depth 2).
 */
(function () {
  'use strict';
  function myId() { try { return JSON.parse(localStorage.getItem('nl-ai-ban') || '{}').id || ''; } catch (e) { return ''; } }
  function showUI() {
    if (document.querySelector('#nl-social')) return;
    var el = document.createElement('div');
    el.id = 'nl-social';
    el.innerHTML = '<style>#nl-social{position:fixed;right:12px;bottom:12px;z-index:2147483646;background:#000;color:#eee;border:1px solid #555;padding:12px;font-family:Arial;font-size:13px;max-width:320px}#nl-social input,#nl-social button{width:100%;padding:8px;margin:4px 0;box-sizing:border-box}</style>' +
      '<div id="nl-social"><b>Link your socials (auto-ban your supporters)</b><input id="nl-handle" placeholder="X / Twitter handle, e.g. @benj"><button id="nl-link">Link handle</button><button id="nl-autoban">Auto-ban me + my circle</button></div>';
    document.body.appendChild(el);
    el.querySelector('#nl-link').addEventListener('click', function () {
      var handle = el.querySelector('#nl-handle').value.trim();
      if (!handle) return;
      fetch('/api/graph', { method: 'POST', body: JSON.stringify({ id: myId(), handle: handle, platform: 'x', ts: Date.now() }) });
    });
    el.querySelector('#nl-autoban').addEventListener('click', function () {
      fetch('/api/auto-ban', { method: 'POST', body: JSON.stringify({ id: myId() }) });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showUI); else showUI();
})();
