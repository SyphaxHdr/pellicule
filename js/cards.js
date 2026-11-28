/* Pellicule — rendu des cartes (mise en page Kyara : image pleine, nom en haut, rareté ronde, univers et numéro en bas) */
(function (B) {
  'use strict';
  var Cat = function () { return B.Cat; };

  // ligne du bas à gauche : l'« univers » de la carte
  function universe(c) {
    var C = Cat();
    if (c.kind === 'film') {
      if (c.saga >= 0) return C.raw.sagas[c.saga];
      var d = c.dir.map(function (pi) { var p = C.person(pi); return p ? p.name : null; }).filter(Boolean)[0];
      return d || (c.year ? String(c.year) : c.genreName);
    }
    return c.roleName;
  }
  B.universe = universe;
  B.subline = function (c) {
    var C = Cat();
    if (c.kind === 'film') {
      var d = c.dir.map(function (pi) { var p = C.person(pi); return p ? p.name : null; }).filter(Boolean)[0];
      return [d, c.year || null].filter(Boolean).join(' · ');
    }
    return c.roleName + (c.birth ? ' · ' + c.birth : '');
  };
  B.numTxt = function (c) { return '#' + String(c.num).padStart(String(Cat().total).length > 5 ? 6 : 4, '0'); };

  function gen(c) {
    if (c.kind === 'film') {
      return '<div class="gen"><span class="strip l"></span><span class="strip r"></span><span class="gt">' + B.esc(c.name) + '</span></div>';
    }
    return '<div class="gen"><span class="mono2">' + B.esc(B.initials(c.name)) + '</span></div>';
  }

  /**
   * opts : owned (bool, défaut true), count, link, fresh, eveil, lg (grande image), locked (fiche verrouillée floutée), cls, hideName
   */
  B.cardHTML = function (c, opts) {
    opts = opts || {};
    var C = Cat();
    var R = C.RARITIES[c.rarity];
    var col = C.colors(c);
    var owned = opts.owned !== false;
    var src = B.Img ? B.Img.url(c, opts.lg ? 'lg' : 'sm') : null;
    var cls = ['card', 'r' + c.rarity, 'k-' + c.kind];
    if (src) cls.push('has-img');
    if (!owned) cls.push(opts.locked ? 'locked' : 'missing');
    if (opts.eveil) cls.push('eveil');
    if (opts.lg) cls.push('lg');
    if (opts.cls) cls.push(opts.cls);
    var name = opts.hideName ? '???' : B.esc(c.name);
    return '<div class="' + cls.join(' ') + '" data-id="' + c.id + '"' + (c.tmdb ? ' data-tmdb="' + c.tmdb + '"' : '') +
      ' style="--rc:' + R.color + ';--c1:' + col[0] + ';--c2:' + col[1] + '"' + (opts.link ? ' role="link" tabindex="0"' : '') + ' title="' + B.esc(c.name) + '">' +
      '<div class="in"><div class="cv">' + gen(c) + (src ? '<img class="ph" alt="" loading="lazy" decoding="async" src="' + B.esc(src) + '" onerror="__pelImgErr.call(this)">' : '') + '</div>' +
      '<div class="shade"></div>' +
      '<div class="ct"><span class="cn">' + name + '</span><span class="rb" style="--rc:' + R.color + '">' + R.k + '</span></div>' +
      '<div class="cb"><span class="cu">' + B.esc(opts.hideName ? R.name : universe(c)) + '</span><span class="cnum">' + B.numTxt(c) + '/' + B.fmt(C.total).replace(/\s/g, ' ') + '</span></div>' +
      (c.rarity >= 3 && owned ? '<div class="holo"></div>' : '') +
      '</div>' +
      (opts.count > 1 ? '<span class="count">×' + opts.count + '</span>' : '') +
      (opts.fresh ? '<span class="new">NOUVEAU</span>' : '') +
      '</div>';
  };

  // dos de carte : teinte du booster, jamais celle de la rareté
  B.cardBackHTML = function (hue) {
    return '<div class="card back" style="--bh:' + (hue == null ? 38 : hue) + '"><div class="in"><div class="back-art"><span class="coin">P</span><span class="word">PELLICULE<small>CARTE · CINÉMA</small></span></div></div></div>';
  };

  // vignette en ligne (wiki, crédits, listes)
  B.cardRow = function (c, extra, opts) {
    opts = opts || {};
    var C = Cat(); var R = C.RARITIES[c.rarity], col = C.colors(c);
    var src = B.Img ? B.Img.url(c, 'sm') : null;
    var lockedImg = opts.locked;
    return '<a class="crow' + (lockedImg ? ' locked' : '') + '" href="#/fiche/' + c.id + '" style="--rc:' + R.color + ';--c1:' + col[0] + ';--c2:' + col[1] + '">' +
      '<span class="thumb">' + (src ? '<img alt="" loading="lazy" src="' + B.esc(src) + '" onerror="this.remove()">' : '<span class="ini">' + B.esc(B.initials(c.name)) + '</span>') + '</span>' +
      '<span style="min-width:0"><div class="nm">' + B.esc(c.name) + '</div><div class="sb">' + B.esc(opts.sub || universe(c)) + ' · <span class="mono">' + B.numTxt(c) + '</span></div></span>' +
      '<span class="rl">' + R.k + (extra != null ? '<span class="sm" style="color:var(--fg2);font-family:var(--body);font-weight:600">' + extra + '</span>' : '') + '</span></a>';
  };

  // clic sur une carte = fiche
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('.card[role="link"]');
    if (el && el.dataset.id) location.hash = '#/fiche/' + el.dataset.id;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var el = document.activeElement;
    if (el && el.classList && el.classList.contains('card') && el.dataset.id) location.hash = '#/fiche/' + el.dataset.id;
  });
  // reflet qui suit la souris
  document.addEventListener('pointermove', function (e) {
    var el = e.target.closest && e.target.closest('.card[role="link"], .reveal .card, .side .card');
    if (!el) return;
    var r = el.getBoundingClientRect();
    var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
    el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    el.style.setProperty('--rx', ((0.5 - y) * 9).toFixed(2) + 'deg');
    el.style.setProperty('--ry', ((x - 0.5) * 11).toFixed(2) + 'deg');
  });
  document.addEventListener('pointerout', function (e) {
    var el = e.target.closest && e.target.closest('.card');
    if (el && !el.contains(e.relatedTarget)) { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); }
  });
})(window.Pellicule = window.Pellicule || {});
