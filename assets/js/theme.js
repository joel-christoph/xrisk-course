/* Runs before the page is drawn, so that the chosen colours and the text size are there from the first moment */
document.documentElement.dataset.js = '1';
/* Somebody came over an old link that begins with http:. Without encryption, the browser cannot open the lectures and the team area. The same page with encryption takes its place. */
if (location.protocol === 'http:' && !window.isSecureContext && !location.port) location.replace('https' + location.href.slice(4));
try { const d = document.documentElement.dataset, l = localStorage.getItem('xr-look'), z = localStorage.getItem('xr-size'); if (l === 'light' || l === 'dark') d.look = l; if (/^(-1|[1-4])$/.test(z)) d.size = z; /* This browser can open the lectures, so the page keeps a place for the video */ if (localStorage.getItem('xr-key') || localStorage.getItem('xr-sample')) d.course = '1'; } catch {}
/* From a list to a unit and back, the small drawing grows into the large one. The reader sees that both are the same. The browser needs one name for the two drawings. */
(function () {
  if (!('onpagereveal' in window)) return;
  function name(url, change) {
    var m = String(url).match(/\/units\/(\d+)\/(?:[?#]|$)/), l, d, i, r; if (!m || document.querySelector('.unit-f')) return;
    l = document.querySelectorAll('a[href*="units/' + m[1] + '/"] .disc');
    for (i = 0; i < l.length && !d; i++) { r = l[i].getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight) d = l[i]; } if (!d) return;
    d.style.viewTransitionName = 'plate'; change.finished.then(function () { d.style.viewTransitionName = ''; }, function () {});
  }
  /* A browser that skips the change, for example in a hidden window, should not report a fault */
  function calm(t) { ['ready', 'finished', 'updateCallbackDone'].forEach(function (k) { if (t && t[k] && t[k].catch) t[k].catch(function () {}); }); }
  /* The page of a unit leaves its address for the next page, which deletes it at once */
  addEventListener('pageswap', function (e) { calm(e.viewTransition); if (document.querySelector('.unit-f')) try { sessionStorage.setItem('xr-from', location.pathname); } catch (x) {} if (e.viewTransition && e.activation && e.activation.entry) name(e.activation.entry.url, e.viewTransition); });
  addEventListener('pagereveal', function (e) { calm(e.viewTransition); try { var from = sessionStorage.getItem('xr-from'); sessionStorage.removeItem('xr-from'); if (e.viewTransition && from) name(from, e.viewTransition); } catch (x) {} });
})();
