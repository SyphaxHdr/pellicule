/* Pellicule — rendu des cartes */
(function (B) {
  'use strict';
  var Cat = function () { return B.Cat; };

  function titleSize(s) {
    var n = s.length;
    return n <= 10 ? 'xl' : n <= 18 ? 'l' : n <= 30 ? 'm' : n <= 48 ? 's' : 'xs';
  }

  function subline(c) {
    var C = Cat();
    if (c.kind === 'film') {
      var d = c.dir.map(function (pi) { var p = C.person(pi); return p ? p.name : null; }).filter(Boolean)[0];
      return [d, c.year || null].filter(Boolean).join(' · ');
    }
    return c.roleName + (c.birth ? ' · ' + c.birth : '');
  }
  B.subline = subline;

  /**
   * opts : { owned (bool), count, small, link (bool), fresh, eveil, hideName, cls }
   */
  B.cardHTML = function (c, opts) {
    opts = opts || {};
    var C = Cat();
    var R = C.RARITIES[c.rarity];
    var col = C.colors(c);
    var owned = opts.owned !== false;
    var cls = ['card', 'r' + c.rarity, 'k-' + c.kind];
    if (!owned) cls.push('missing');
    if (opts.small) cls.push('small');
    if (opts.eveil) cls.push('eveil');
    if (opts.cls) cls.push(opts.cls);
    var art;
    if (c.kind === 'film') {
      art = '<div class="poster"><span class="strip l"></span><span class="strip r"></span>' +
        '<span class="p-genre">' + B.esc(c.genreName) + '</span>' +
        '<span class="p-title t-' + titleSize(c.name) + '">' + B.esc(c.name) + '</span>' +
        (c.year ? '<span class="p-year">' + c.year + '</span>' : '') + '</div>';
    } else {
      art = '<div class="portrait"><span class="halo"></span><span class="mono">' + B.esc(B.initials(c.name)) + '</span>' +
        '<span class="role-ico">' + C.ROLES[c.role].icon + '</span>' +
        '<span class="p-genre">' + B.esc(c.roleName) + '</span></div>';
    }
    var name = opts.hideName ? '???' : B.esc(c.name);
    var html = '<div class="' + cls.join(' ') + '" data-id="' + c.id + '" style="--c1:' + col[0] + ';--c2:' + col[1] + ';--rc:' + R.color + '"' +
      (opts.link ? ' role="link" tabindex="0"' : '') + '>' +
      '<div class="card-in">' +
      '<div class="card-top"><span class="rb">' + R.k + '</span><span class="num">#' + String(c.num).padStart(4, '0') + '</span></div>' +
      '<div class="art">' + art + '</div>' +
      '<div class="card-foot"><div class="card-name">' + name + '</div><div class="card-sub">' + B.esc(opts.hideName ? R.name : subline(c)) + '</div></div>' +
      (c.rarity >= 3 ? '<div class="holo"></div>' : '') +
      (opts.eveil ? '<div class="dc">DIRECTOR’S CUT</div>' : '') +
      '</div>' +
      (opts.count > 1 ? '<span class="count">×' + opts.count + '</span>' : '') +
      (opts.fresh ? '<span class="new">NOUVEAU</span>' : '') +
      '</div>';
    return html;
  };

  // dos de carte (teinte du booster)
  B.cardBackHTML = function (hue) {
    return '<div class="card back" style="--bh:' + (hue || 38) + '"><div class="card-in"><div class="back-art"><span class="reel"></span><span class="seal">P</span><span class="back-word">PELLICULE</span></div></div></div>';
  };

  // vignette compacte (ligne de liste)
  B.cardRow = function (c, extra) {
    var C = Cat(); var R = C.RARITIES[c.rarity];
    return '<a class="crow" href="#/fiche/' + c.id + '"><span class="rb r' + c.rarity + '" style="--rc:' + R.color + '">' + R.k + '</span>' +
      '<span class="crow-name">' + B.esc(c.name) + '</span><span class="crow-sub">' + B.esc(subline(c)) + '</span>' +
      (extra ? '<span class="crow-x">' + extra + '</span>' : '') + '</a>';
  };

  // délégation : clic sur une carte = ouvrir la fiche
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('.card[role="link"]');
    if (el && el.dataset.id) location.hash = '#/fiche/' + el.dataset.id;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var el = document.activeElement;
    if (el && el.classList && el.classList.contains('card') && el.dataset.id) location.hash = '#/fiche/' + el.dataset.id;
  });

  // effet de reflet qui suit la souris
  document.addEventListener('pointermove', function (e) {
    var el = e.target.closest && e.target.closest('.card.r3, .card.r4, .card.r5, .card.eveil');
    if (!el) return;
    var r = el.getBoundingClientRect();
    var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
    el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    el.style.setProperty('--rx', ((0.5 - y) * 10).toFixed(2) + 'deg');
    el.style.setProperty('--ry', ((x - 0.5) * 12).toFixed(2) + 'deg');
  });
  document.addEventListener('pointerout', function (e) {
    var el = e.target.closest && e.target.closest('.card');
    if (el && !el.contains(e.relatedTarget)) { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); }
  });
})(window.Pellicule = window.Pellicule || {});
