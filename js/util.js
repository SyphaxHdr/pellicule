/* Pellicule — utilitaires communs */
(function (B) {
  'use strict';
  B.views = B.views || {};

  // Générateur pseudo-aléatoire déterministe (mulberry32)
  B.rng = function (seed) {
    var a = typeof seed === 'string' ? B.hash(seed) : (seed >>> 0);
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  B.hash = function (s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  B.pick = function (arr, rnd) { return arr[Math.floor((rnd || Math.random)() * arr.length)]; };
  B.shuffle = function (arr, rnd) {
    rnd = rnd || Math.random;
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };
  B.sample = function (arr, n, rnd) {
    if (arr.length <= n) return B.shuffle(arr.slice(), rnd);
    var out = [], seen = {};
    rnd = rnd || Math.random;
    var guard = 0;
    while (out.length < n && guard++ < n * 50) {
      var i = Math.floor(rnd() * arr.length);
      if (!seen[i]) { seen[i] = 1; out.push(arr[i]); }
    }
    return out;
  };
  B.clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };

  // Dates (fuseau local)
  B.today = function (d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  B.dayDiff = function (a, b) {
    var da = new Date(a + 'T12:00:00'), db = new Date(b + 'T12:00:00');
    return Math.round((db - da) / 86400000);
  };
  B.weekKey = function (d) {
    d = d ? new Date(d) : new Date();
    var day = (d.getDay() + 6) % 7; // lundi = 0
    d.setDate(d.getDate() - day);
    return B.today(d);
  };
  B.nextMonday = function () {
    var d = new Date(); var day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() + (7 - day)); d.setHours(0, 0, 0, 0); return d.getTime();
  };
  B.duration = function (ms) {
    if (ms <= 0) return 'maintenant';
    var s = Math.ceil(ms / 1000);
    var j = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    if (j) return j + ' j ' + h + ' h';
    if (h) return h + ' h ' + String(m).padStart(2, '0');
    if (m) return m + ' min ' + String(sec).padStart(2, '0');
    return sec + ' s';
  };
  B.ago = function (t) {
    var s = Math.round((Date.now() - t) / 1000);
    if (s < 45) return 'à l’instant';
    if (s < 3600) return 'il y a ' + Math.round(s / 60) + ' min';
    if (s < 86400) return 'il y a ' + Math.round(s / 3600) + ' h';
    return 'il y a ' + Math.round(s / 86400) + ' j';
  };

  // Format
  B.fmt = function (n) { return Math.round(n).toLocaleString('fr-FR'); };
  B.pct = function (p) {
    if (p >= 0.1) return (p * 100).toFixed(1).replace('.', ',').replace(',0', '') + ' %';
    if (p >= 0.0001) return (p * 100).toFixed(p >= 0.01 ? 2 : 3).replace('.', ',') + ' %';
    return '< 0,01 %';
  };
  B.money = function (usd) {
    if (!usd) return '—';
    if (usd >= 1e9) return (usd / 1e9).toFixed(2).replace('.', ',') + ' Md $';
    if (usd >= 1e6) return Math.round(usd / 1e6) + ' M$';
    return B.fmt(usd) + ' $';
  };
  B.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  B.norm = function (s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  };
  B.initials = function (name) {
    var parts = String(name).replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  // DOM
  B.$ = function (sel, root) { return (root || document).querySelector(sel); };
  B.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  B.h = function (html) {
    var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild;
  };

  // Petit bus d'événements
  var handlers = {};
  B.on = function (ev, fn) { (handlers[ev] || (handlers[ev] = [])).push(fn); };
  B.emit = function (ev, data) { (handlers[ev] || []).forEach(function (fn) { try { fn(data); } catch (e) { console.error(e); } }); };

  // Toasts
  B.toast = function (html, kind) {
    var box = document.getElementById('toasts');
    if (!box) return;
    var el = B.h('<div class="toast ' + (kind || '') + '">' + html + '</div>');
    box.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, 3800);
    setTimeout(function () { el.remove(); }, 4400);
  };

  // Fenêtre modale
  B.modal = function (html, opts) {
    opts = opts || {};
    var wrap = B.h('<div class="modal-wrap"><div class="modal ' + (opts.cls || '') + '"><button class="modal-x" aria-label="Fermer">×</button>' + html + '</div></div>');
    document.body.appendChild(wrap);
    function close() { wrap.remove(); if (opts.onClose) opts.onClose(); }
    wrap.addEventListener('click', function (e) { if (e.target === wrap || e.target.classList.contains('modal-x')) close(); });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
    return { el: wrap.firstElementChild, close: close };
  };
  B.confirm = function (msg, okLabel) {
    return new Promise(function (resolve) {
      var m = B.modal('<p class="modal-msg">' + msg + '</p><div class="row end"><button class="btn ghost" data-k="0">Annuler</button><button class="btn" data-k="1">' + (okLabel || 'Confirmer') + '</button></div>', {
        onClose: function () { resolve(false); }
      });
      B.$$('button[data-k]', m.el).forEach(function (b) {
        b.onclick = function () { var v = b.dataset.k === '1'; m.close(); resolve(v); };
      });
    });
  };
})(window.Pellicule = window.Pellicule || {});
