/* Nivelato — segmented payload assembler (DirecTV-style).
 * Fetches manifest.json, loads every chunk in parallel, concatenates, evals.
 * Drop one chunk (Worker ?drop=b) and the whole assembled script fails.
 */
(function () {
  'use strict';
  fetch('/assets/payloads/manifest.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (m) {
    return Promise.all(m.chunks.map(function (c) { return fetch(c, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('chunk ' + c); return r.text(); }); }));
  }).then(function (parts) {
    var src = parts.join('\n');
    new Function(src)();
  }).catch(function () {});
})();
