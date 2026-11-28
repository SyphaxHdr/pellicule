/* Pellicule — boosters : logique d'ouverture, accueil, animation */
(function (B) {
  'use strict';
  var S = B.State, Cat = B.Cat;
  var PITY = 250, GOLD_EVERY = 10, DIVINE = 1 / 2000;

  var BO = B.Boosters = {};

  // Peut-on ouvrir ce booster ? renvoie { ok, how, cost, why }
  BO.can = function (b, how) {
    var d = S.data;
    if (how === 'daily') {
      return d.dailyPack === B.today() ? { ok: false, why: 'Déjà ouvert aujourd’hui' } : { ok: true, how: 'daily' };
    }
    if (b.until && Date.now() > b.until) return { ok: false, why: 'Édition terminée' };
    if (b.price) return d.popcorn >= b.price ? { ok: true, how: 'shop', cost: b.price } : { ok: false, why: 'Il te faut ' + b.price + ' 🍿' };
    S.tickStock();
    if (d.stock.n > 0) return { ok: true, how: 'free' };
    return { ok: false, why: 'Prochain booster gratuit dans ' + B.duration(S.nextFreeIn()) };
  };

  /** Ouvre un booster et met à jour la sauvegarde. how : free | daily | shop | gift */
  BO.open = function (b, how, extra) {
    var d = S.data, o = d.opened;
    extra = extra || {};
    if (how === 'free') {
      S.tickStock();
      if (d.stock.n <= 0) return null;
      if (d.stock.n >= S.FREE_MAX) d.stock.last = Date.now();
      d.stock.n--;
    } else if (how === 'shop') {
      if (!S.spend(b.price)) return null;
    } else if (how === 'daily') {
      if (d.dailyPack === B.today()) return null;
      d.dailyPack = B.today();
    }
    var standard = b.special !== 'star';
    o.sinceGolden++;
    var golden = extra.golden || (standard && o.sinceGolden >= GOLD_EVERY) || how === 'daily';
    if (golden && !extra.golden && how !== 'daily') o.sinceGolden = 0;
    o.sincePity++;
    var pity = o.sincePity >= PITY;
    var divine = Math.random() < DIVINE;
    var cards = Cat.draw(b, { golden: golden, pity: pity, divine: divine });
    var gotMyth = cards.some(function (c) { return c.rarity === 5; });
    if (gotMyth) o.sincePity = 0;
    o.total++; o.cycle++;
    if (golden) o.golden++;
    if (divine) o.divine++;
    // cartes « Director's Cut » (après une Renaissance)
    var evChance = d.ren.level ? 0.004 * Math.min(5, d.ren.level) : 0;
    var res = cards.map(function (c) {
      var ev = evChance && Math.random() < evChance;
      var isNew = S.addCard(c.id, 1, ev);
      if (c.rarity >= 4) { o.legendPlus++; S.feed(c, b.name); }
      return { card: c, isNew: isNew, eveil: ev };
    });
    S.save();
    B.emit('booster', { booster: b, how: how, cards: cards, golden: golden, divine: divine, pity: pity });
    return { booster: b, results: res, golden: golden, divine: divine, pity: pity };
  };

  // ---------------------------------------------------------------- sachet de booster
  B.packHTML = function (b, opts) {
    opts = opts || {};
    return '<div class="pack dark" style="--bh:' + b.hue + '"><span class="brand">PELLICULE</span><span class="emb">' + B.esc(b.glyph) + '</span>' +
      '<span class="pn">' + B.esc(opts.title || b.name) + '</span><span class="ps">' + B.esc(b.sub) + '</span><span class="pc">5 cartes</span></div>';
  };
  function priceLabel(b, isDaily) {
    if (isDaily) return S.data.dailyPack === B.today() ? 'Demain' : 'Offert';
    return b.price ? b.price + ' 🍿' : 'Gratuit';
  }
  BO.start = function (b, how) { location.hash = '#/ouvrir/' + b.id + (how === 'daily' ? '/jour' : ''); };

  // ---------------------------------------------------------------- effets « juicy »
  var FX_N = [6, 10, 16, 30, 48, 80];
  function burst(host, color, n, opts) {
    opts = opts || {};
    var r = host.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var cols = opts.rainbow ? ['#ff4d2e', '#f5c518', '#3fbf7f', '#4d9bff', '#b072ff', '#ff4d9e'] : [color, '#ffffff', color];
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i');
      p.className = 'pt' + (Math.random() < 0.3 ? ' star' : '');
      var ang = Math.random() * Math.PI * 2, dist = (opts.dist || 160) * (0.4 + Math.random());
      p.style.left = cx + 'px'; p.style.top = cy + 'px';
      p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      p.style.setProperty('--dy', Math.sin(ang) * dist - 40 + 'px');
      p.style.setProperty('--s', (4 + Math.random() * 7).toFixed(1) + 'px');
      p.style.setProperty('--c', cols[i % cols.length]);
      p.style.animationDuration = (650 + Math.random() * 700) + 'ms';
      document.body.appendChild(p);
      setTimeout(function (x) { x.remove(); }.bind(null, p), 1500);
    }
  }
  function shake(el, strong) { el.classList.remove('jolt', 'jolt2'); void el.offsetWidth; el.classList.add(strong ? 'jolt2' : 'jolt'); }
  function flash(color) { var f = B.h('<div class="flash" style="background:' + (color || '#fff') + '"></div>'); document.body.appendChild(f); setTimeout(function () { f.remove(); }, 750); }
  B.fx = { burst: burst, shake: shake, flash: flash };

  // ---------------------------------------------------------------- page d'ouverture (comme /ouvrir sur Kyara)
  B.views.open = function (el, params) {
    var b = Cat.boosterById[params[0]];
    if (!b) return B.views.notfound(el);
    var daily = params[1] === 'jour';
    el.dataset.title = 'Ouvrir ' + b.name;
    var page = B.h('<div class="open-page" style="--bh:' + b.hue + '"></div>');
    document.body.appendChild(page);
    document.body.style.overflow = 'hidden';
    B.onLeave(function () { page.remove(); document.body.style.overflow = ''; });
    var mult = 1, results = [], idx = 0, view = -1, stage = 'pack', busy = false, curShown = false;
    var how = daily ? 'daily' : b.price ? 'shop' : 'free';

    function top() {
      return '<div class="bar-top"><a href="#/" class="btn ghost sm">‹ Boosters</a><div class="t"><span class="g">' + B.esc(b.glyph) + '</span>' + B.esc(daily ? 'Pack du jour : ' + b.name : b.name) + '</div>' +
        '<div class="wallet" style="height:36px">' + S.data.stock.n + ' 🎬<span class="sep"></span><span class="cur">' + B.fmt(S.data.popcorn) + ' 🍿</span></div></div>' +
        '<div class="wm">' + B.esc(b.glyph) + '</div>';
    }
    function available() {
      if (how === 'daily') return S.data.dailyPack === B.today() ? 0 : 1;
      if (how === 'shop') return Math.floor(S.data.popcorn / b.price);
      S.tickStock(); return S.data.stock.n;
    }
    function openBtn(label) {
      var n = available(), can = n > 0;
      var sub = how === 'daily' ? (can ? 'Offert aujourd’hui' : 'Revient demain') : how === 'shop' ? (b.price * Math.min(mult, Math.max(n, 1))) + ' 🍿' : 'Gratuit · ' + n + ' restant' + (n > 1 ? 's' : '');
      if (!can && how === 'free') sub = 'Prochain dans ' + B.duration(S.nextFreeIn());
      return '<button class="btn lg" id="go"' + (can ? '' : ' disabled') + '>' + label + '<span class="sub">' + sub + '</span></button>';
    }
    function multHTML() {
      if (how === 'daily') return '';
      return '<div class="mult">' + [1, 5, 10].map(function (m) { return '<button data-m="' + m + '" class="' + (m === mult ? 'on' : '') + '">×' + m + '</button>'; }).join('') + '</div>';
    }
    function bindMult() {
      B.$$('.mult button', page).forEach(function (x) { x.onclick = function () { mult = +x.dataset.m; render(); }; });
    }
    function doOpen() {
      if (busy) return;
      var n = Math.min(how === 'daily' ? 1 : mult, available());
      if (n <= 0) { B.toast(BO.can(b, how).why || 'Plus de booster disponible', 'bad'); return; }
      busy = true;
      results = []; var specials = [];
      for (var i = 0; i < n; i++) {
        var o = BO.open(b, how);
        if (!o) break;
        // comme dans Pokémon : la plus rare se révèle en dernier
        o.results.slice().sort(function (x, y) { return x.card.rarity - y.card.rarity; }).forEach(function (r) { results.push(r); });
        if (o.divine) specials.push('BOOSTER DIVIN'); else if (o.pity) specials.push('MYTHIQUE GARANTIE'); else if (o.golden && how !== 'daily') specials.push('BOOSTER DORÉ');
      }
      B.refreshHeader();
      page.dataset.special = specials[0] || '';
      idx = 0; view = -1; curShown = false;
      var best = results.reduce(function (m, r) { return Math.max(m, r.card.rarity); }, 0);
      var pk = B.$('.pk', page);
      var go = function () { busy = false; stage = results.length > 5 ? 'grid' : 'reveal'; render(); };
      if (!pk) return go();
      // le sachet tremble (plus fort s'il cache une grosse carte), se déchire, puis éclate
      pk.classList.add(best >= 4 ? 'charge2' : 'charge');
      setTimeout(function () {
        pk.classList.add('torn');
        burst(pk, best >= 4 ? Cat.RARITIES[best].color : 'hsl(' + b.hue + ',90%,65%)', best >= 4 ? 40 : 18, { dist: 220 });
        flash(best >= 4 ? Cat.RARITIES[best].color + '66' : '#ffffff55');
      }, best >= 4 ? 900 : 600);
      setTimeout(go, best >= 4 ? 1450 : 1100);
    }
    function label(r) {
      var R = Cat.RARITIES[r.card.rarity];
      return '<div class="nm">' + B.esc(r.card.name) + '</div><div class="sm"><span class="rname" style="--rc:' + R.color + '">' + R.name + '</span> · ' +
        (r.isNew ? '<b style="color:var(--acc)">Nouvelle carte !</b>' : '<span class="mut">déjà ×' + S.count(r.card.id) + '</span>') + (r.eveil ? ' · <b>Director’s Cut</b>' : '') + '</div>';
    }
    function thumbs() {
      return '<div class="thumbs">' + results.map(function (x, i) {
        if (i < idx || (i === idx && curShown)) return '<button class="th' + (i === view ? ' on' : '') + '" data-v="' + i + '" title="' + B.esc(x.card.name) + '">' + B.cardHTML(x.card) + '</button>';
        return '<span class="th' + (i === idx ? ' cur' : '') + '">' + B.cardBackHTML(b.hue) + '</span>';
      }).join('') + '</div>';
    }
    function bindThumbs() {
      B.$$('.thumbs [data-v]', page).forEach(function (t) {
        t.onclick = function (e) { e.stopPropagation(); var v = +t.dataset.v; view = view === v ? -1 : v; render(); };
      });
    }
    function revealFx(r, card) {
      var R = Cat.RARITIES[r.card.rarity], rr = r.card.rarity;
      burst(card, R.color, FX_N[rr], { rainbow: rr === 5, dist: 140 + rr * 40 });
      if (rr >= 3) page.classList.add('rays-on');
      page.style.setProperty('--ray', R.color);
      if (rr >= 4) { shake(page, rr === 5); flash(rr === 5 ? '#ffffff' : '#fff3c0'); }
      if (rr === 5) setTimeout(function () { burst(card, R.color, 60, { rainbow: true, dist: 320 }); }, 250);
    }
    function render() {
      var spec = page.dataset.special ? '<span class="special-banner">' + page.dataset.special + '</span>' : '';
      page.classList.remove('rays-on');
      if (stage === 'pack') {
        page.innerHTML = top() + '<div class="stage"><div class="pk">' + B.packHTML(b, { title: daily ? 'Pack du jour' : null }) + '<span class="glare"></span></div>' +
          '<div class="hint">Clique sur le booster pour le déchirer</div>' + multHTML() + openBtn('Ouvrir') +
          '<div class="hint mono">Mythique garantie dans ' + Math.max(1, PITY - S.data.opened.sincePity) + ' boosters au plus · ' + Math.max(1, GOLD_EVERY - S.data.opened.sinceGolden) + ' avant le doré</div></div>';
        B.$('.pk', page).onclick = doOpen; B.$('#go', page).onclick = doOpen; bindMult();
      } else if (stage === 'reveal') {
        var showing = view >= 0 ? results[view] : results[idx];
        var done = view >= 0 || curShown, peek = view >= 0;
        var r = showing, R = Cat.RARITIES[r.card.rarity];
        page.innerHTML = top() + '<div class="stage">' + spec + '<div class="rv-wrap" style="--rc:' + R.color + '"><div class="rays"></div>' +
          '<div class="reveal' + (done ? ' still' : '') + '"><div class="flip' + (done ? ' shown' : ' tease r' + r.card.rarity) + '"><div class="glow"></div><div class="face">' + B.cardBackHTML(b.hue) + '</div><div class="face front">' + B.cardHTML(r.card, { lg: true, eveil: r.eveil }) + '</div></div></div></div>' +
          '<div class="rev-label" id="lbl">' + (done ? label(r) : '') + '</div>' + thumbs() +
          '<div class="row" style="justify-content:center">' + (peek ? '<button class="btn ghost sm" id="back">Revenir à la carte en cours</button>' : '<span class="hint">' + (done ? 'Touche la carte pour passer à la suivante' : 'Touche la carte pour la retourner') + '</span>') + '<button class="btn ghost sm" id="all">Tout révéler</button></div>' +
          '<div class="hint mono">Espace : suivante · Échap : tout révéler · touche une miniature pour la revoir</div></div>';
        if (done) page.classList.toggle('rays-on', r.card.rarity >= 3);
        var fl = B.$('.flip', page);
        bindThumbs();
        var bk = B.$('#back', page); if (bk) bk.onclick = function () { view = -1; render(); };
        B.$('#all', page).onclick = function () { stage = 'summary'; render(); };
        B.$('.reveal', page).onclick = step;
        function step() {
          if (view >= 0) { view = -1; render(); return; }
          if (!fl.classList.contains('shown')) {
            fl.classList.add('shown'); fl.classList.remove('tease'); curShown = true;
            B.$('#lbl', page).innerHTML = label(r);
            revealFx(r, fl);
            var t = B.$('.thumbs', page); t.outerHTML = thumbs(); bindThumbs();
          } else { idx++; curShown = false; if (idx >= results.length) stage = 'summary'; render(); }
        }
        page.step = step;
      } else if (stage === 'grid') {
        page.innerHTML = top() + '<div class="stage">' + spec + '<div class="hint">' + results.length / 5 + ' boosters · ' + results.length + ' cartes · touche une carte pour la retourner</div><div class="grid-reveal">' + results.map(function (r, i) {
          return '<div class="reveal" style="width:auto;animation-delay:' + (i * 25) + 'ms"><div class="flip tease r' + r.card.rarity + '"><div class="glow"></div><div class="face">' + B.cardBackHTML(b.hue) + '</div><div class="face front">' + B.cardHTML(r.card, { eveil: r.eveil }) + '</div></div></div>';
        }).join('') + '</div><div class="row"><button class="btn" id="all">Tout révéler</button></div></div>';
        var flips = B.$$('.flip', page);
        function turn(i, fx) {
          var f = flips[i]; if (f.classList.contains('shown')) return;
          f.classList.add('shown'); f.classList.remove('tease');
          var rr = results[i].card.rarity;
          if (fx || rr >= 3) burst(f, Cat.RARITIES[rr].color, Math.round(FX_N[rr] / 2), { rainbow: rr === 5, dist: 90 + rr * 20 });
          if (rr >= 4) shake(page, rr === 5);
        }
        flips.forEach(function (f, i) { f.parentNode.onclick = function () { turn(i, true); }; });
        B.$('#all', page).onclick = function () {
          var order = results.map(function (r, i) { return i; }).sort(function (a, c) { return results[a].card.rarity - results[c].card.rarity; });
          order.forEach(function (i, k) { setTimeout(function () { turn(i); }, k * 80); });
          setTimeout(function () { stage = 'summary'; render(); }, order.length * 80 + 1300);
        };
        page.step = function () { B.$('#all', page).click(); };
      } else {
        var goals = B.Missions ? B.Missions.claimableCount() : 0;
        var shown = results.slice().sort(function (a, c) { return a.card.rarity - c.card.rarity; });
        var n = shown.length, many = n > 5;
        page.innerHTML = top() + '<div class="stage">' + spec +
          (many ? '<div class="grid-reveal">' + shown.map(function (r, i) { return '<div class="fly" style="--d:' + (i * 30) + 'ms">' + B.cardHTML(r.card, { link: true, eveil: r.eveil, fresh: r.isNew }) + '</div>'; }).join('') + '</div>' :
            '<div class="fanout">' + shown.map(function (r, i) {
              var a = (i - (n - 1) / 2) * 7, y = Math.abs(i - (n - 1) / 2) * 12;
              return '<div class="fly" style="--d:' + (i * 90) + 'ms;--a:' + a + 'deg;--y:' + y + 'px">' + B.cardHTML(r.card, { link: true, eveil: r.eveil, fresh: r.isNew }) + '</div>';
            }).join('') + '</div>') +
          (goals ? '<a class="goals" href="#/missions"><b>' + goals + ' objectif' + (goals > 1 ? 's' : '') + ' atteint' + (goals > 1 ? 's' : '') + '</b><span class="mut">Missions et succès</span><span class="btn sm" style="height:28px">Réclamer</span></a>' : '') +
          multHTML() +
          '<div class="row" style="justify-content:center">' + openBtn('Ouvrir un autre') + '<a class="btn ghost" href="#/">Changer de booster</a><a class="btn ghost" href="#/collection">Voir la collection</a></div></div>';
        var g = B.$('#go', page); if (g) g.onclick = function () { stage = 'pack'; page.dataset.special = ''; render(); setTimeout(doOpen, 60); };
        bindMult();
        B.$$('.card[role="link"]', page).forEach(function (c) { c.addEventListener('click', function () { page.remove(); }); });
        page.step = null;
      }
    }
    function key(e) {
      if (e.code === 'Space' && page.step) { e.preventDefault(); page.step(); }
      if (e.key === 'Escape' && stage === 'reveal') { stage = 'summary'; render(); }
    }
    document.addEventListener('keydown', key);
    B.onLeave(function () { document.removeEventListener('keydown', key); });
    render();
  };

  // ---------------------------------------------------------------- accueil
  B.views.home = function (el) {
    el.dataset.title = 'Boosters';
    var d = S.data;
    var daily = Cat.dailyBooster();
    var limited = Cat.boosterById.saison;
    var heroes = [];
    var dailyDone = d.dailyPack === B.today();
    heroes.push({ b: daily, kicker: 'PACK DU JOUR · GRATUIT', title: daily.name, text: 'Un booster offert chaque jour, thème différent, Épique garantie.', how: 'daily', btn: dailyDone ? 'Revient demain' : 'Ouvrir le pack du jour', disabled: dailyDone, hc: 'var(--gold)' });
    if (limited && (!limited.until || limited.until > Date.now())) {
      heroes.push({ b: limited, kicker: 'ÉDITION LIMITÉE · JUSQU’AU 1ER JANVIER', title: limited.name, text: 'Les films de l’année et leurs talents. Gratuit avec ton stock de boosters.', how: 'free', btn: 'Ouvrir un booster gratuit', hc: 'var(--acc)' });
    }
    var heroIdx = 0;
    el.innerHTML =
      '<section class="hero" id="hero"></section>' +
      '<div class="qrow" id="chips"></div>' +
      '<div class="band" style="margin-top:28px"><div class="steps">' +
      '<div><div class="n">01</div><h3>Ouvre tes boosters</h3><p>Des boosters gratuits se rechargent tout au long de la journée. Le pop-corn en débloque d’autres.</p></div>' +
      '<div><div class="n">02</div><h3>Complète tes albums</h3><p>Chaque saga, filmographie et casting est un album. Les doublons s’échangent ou se recyclent en pop-corn.</p></div>' +
      '<div><div class="n">03</div><h3>Débloque le wiki</h3><p>Une carte obtenue ouvre la fiche du film ou de la personne : casting, équipe, récompenses et cote au marché.</p></div>' +
      '</div></div>' +
      '<section class="section"><div class="sec-head"><h2 class="h2">Choisis ton booster</h2><div class="seg" id="btabs"></div></div>' +
      '<div class="packs" id="packs"></div><div class="panel bdetail" id="bdetail"></div></section>' +
      '<div class="band"><div class="kicker"><span class="live"></span>EN DIRECT · LÉGENDAIRES ET MYTHIQUES</div><h2 class="h2">Gros tirages</h2><div class="hscroll" id="feed"></div></div>' +
      '<section class="section"><div class="sec-head"><h2 class="h2">Ça se termine bientôt</h2><a class="link-acc" href="#/marche/encheres">Tout le marché</a></div><div class="soon" id="soon"></div></section>';

    function renderHero() {
      var h = heroes[heroIdx];
      var hero = B.$('#hero', el);
      hero.style.setProperty('--hc', h.hc);
      var top = h.b.byR[5].concat(h.b.byR[4], h.b.byR[3]).filter(function (c) { return c.kind === 'film' && B.Img.has(c); });
      if (top.length < 3) top = h.b.byR[5].concat(h.b.byR[4]);
      var sample = top.slice(0, 3);
      hero.innerHTML = '<div><div class="kicker">' + h.kicker + '</div><div class="big">' + B.esc(h.title) + '</div><p>' + h.text + '</p>' +
        '<div class="row"><button class="btn lg" id="heroGo"' + (h.disabled ? ' disabled' : '') + '>' + h.btn + '</button><a class="btn ghost lg" style="font-family:var(--disp)" href="#/booster/' + h.b.id + '">Voir le booster</a></div>' +
        '<div class="dots">' + heroes.map(function (x, i) { return '<i data-i="' + i + '" class="' + (i === heroIdx ? 'on' : '') + '"></i>'; }).join('') + '</div></div>' +
        '<div class="fan">' + sample.map(function (c, i) {
          var pos = [[30, 26, -9], [0, 0, 0], [-30, 22, 9]][i];
          return '<div style="left:calc(50% - 75px + ' + (pos[0] * -3.2) + 'px);top:' + pos[1] + 'px;transform:rotate(' + pos[2] + 'deg);z-index:' + (i === 1 ? 3 : 1) + '">' + B.cardHTML(c, { link: true }) + '</div>';
        }).join('') + '</div>';
      B.$('#heroGo', hero).onclick = function () { BO.start(h.b, h.how); };
      B.$$('.dots i', hero).forEach(function (i) { i.onclick = function () { heroIdx = +i.dataset.i; renderHero(); }; });
    }
    renderHero();
    if (heroes.length > 1) B.every(8000, function () { heroIdx = (heroIdx + 1) % heroes.length; renderHero(); });

    function renderChips() {
      S.tickStock();
      var o = d.opened;
      var claim = B.Missions ? B.Missions.claimableCount() : 0;
      var st = B.Missions ? B.Missions.streakInfo() : { day: 0, claimable: false };
      B.$('#chips', el).innerHTML =
        '<div class="qchip" style="--qc:var(--acc)"><span class="g">箱</span><b>' + d.stock.n + '/' + S.FREE_MAX + '</b><span class="lbl">' + (d.stock.n >= S.FREE_MAX ? 'boosters gratuits · stock plein' : 'boosters · +1 dans ' + B.duration(S.nextFreeIn())) + '</span></div>' +
        '<a class="qchip" href="#/missions" style="--qc:var(--ok)"><span class="g">✔</span><b>' + claim + '</b><span class="lbl">récompense' + (claim > 1 ? 's' : '') + ' à récupérer</span>' + (claim ? '<span class="btn">Récupérer</span>' : '') + '</a>' +
        '<a class="qchip" href="#/missions" style="--qc:var(--E)"><span class="g">連</span><b>J' + st.day + '/7</b><span class="lbl">connexion</span>' + (st.claimable ? '<span class="btn">Récupérer</span>' : '') + '</a>' +
        '<div class="qchip" style="--qc:var(--gold)"><span class="g">金</span><b>' + Math.max(1, GOLD_EVERY - o.sinceGolden) + '</b><span class="lbl">avant le booster doré</span></div>' +
        '<div class="qchip" style="--qc:var(--M)"><span class="g">神</span><b>' + Math.max(1, PITY - o.sincePity) + '</b><span class="lbl">avant Mythique sûre</span></div>';
    }
    renderChips();
    B.every(1000, renderChips);

    var groups = [['free', 'Gratuits'], ['genre', 'Genres'], ['decade', 'Époques'], ['limited', 'Du jour & limités'], ['shop', 'Boutique']];
    var cur = 'free', sel = Cat.boosterById.mix, selDaily = false;
    function renderTabs() {
      B.$('#btabs', el).innerHTML = groups.map(function (g) { return '<button data-g="' + g[0] + '" class="' + (g[0] === cur ? 'on' : '') + '">' + g[1] + (g[0] === 'limited' && !dailyDone ? '<span class="ping"></span>' : '') + '</button>'; }).join('');
      B.$$('#btabs button', el).forEach(function (bt) { bt.onclick = function () { cur = bt.dataset.g; renderTabs(); renderPacks(); }; });
    }
    function packsOf(g) {
      if (g === 'limited') return [daily].concat(limited ? [limited] : []);
      return Cat.boosters.filter(function (b) { return b.group === g; });
    }
    function renderPacks() {
      var list = packsOf(cur);
      B.$('#packs', el).innerHTML = list.map(function (b, i) {
        var isD = cur === 'limited' && i === 0;
        var on = b === sel && isD === selDaily;
        return '<div class="packw' + (on ? ' on' : '') + '" data-id="' + b.id + '"' + (isD ? ' data-daily="1"' : '') + ' style="--ry:' + ((i % 5) - 2) * 2 + 'deg">' +
          B.packHTML(b, { title: isD ? 'Pack du jour' : null }) + '<span class="price' + (on ? ' free0' : '') + '">' + priceLabel(b, isD) + '</span></div>';
      }).join('');
      B.$$('#packs .packw', el).forEach(function (p) {
        p.onclick = function () {
          var nb = Cat.boosterById[p.dataset.id], nd = !!p.dataset.daily;
          if (nb === sel && nd === selDaily) { BO.start(sel, selDaily ? 'daily' : sel.price ? 'shop' : 'free'); return; }
          sel = nb; selDaily = nd; renderPacks();
        };
      });
      renderDetail();
    }
    function renderDetail() {
      var b = sel, how = selDaily ? 'daily' : b.price ? 'shop' : 'free';
      var can = BO.can(b, how);
      var golden = selDaily || b.special === 'gold';
      var odds = golden ? b.odds.atLeastGold : b.odds.atLeast;
      var mini = [2, 3, 4, 5].map(function (r) { return '<i style="background:' + Cat.RARITIES[r].color + '"></i>'; }).join('');
      var sub = how === 'daily' ? (can.ok ? 'Offert' : 'Demain') : how === 'shop' ? b.price + ' 🍿' : (d.stock.n > 0 ? 'Gratuit · ' + d.stock.n + ' restant' + (d.stock.n > 1 ? 's' : '') : 'Dans ' + B.duration(S.nextFreeIn()));
      B.$('#bdetail', el).innerHTML =
        '<div class="head"><span class="g" style="border-color:hsl(' + b.hue + ',70%,60%);color:hsl(' + b.hue + ',80%,62%)">' + B.esc(b.glyph) + '</span><div><h3 class="h3" style="margin:0">' + B.esc(selDaily ? 'Pack du jour : ' + b.name : b.name) + '</h3><div class="mut">' + B.esc(b.sub) + '</div></div></div>' +
        '<div class="boxes"><div><b>5</b><span>cartes par booster</span></div>' +
        '<div><b style="color:' + (b.special === 'star' || !golden ? 'var(--R)' : 'var(--E)') + ';font-family:var(--disp);font-size:14px">' + (b.special === 'star' ? 'Rare' : golden ? 'Épique' : 'Rare') + '</b><span>' + (b.special === 'star' ? 'ou mieux, partout' : 'ou mieux, garantie') + '</span></div>' +
        '<div><b style="color:var(--acc)">' + Math.max(1, PITY - d.opened.sincePity) + '</b><span>avant Mythique sûre</span></div>' +
        '<div><b style="color:var(--gold)">' + Math.max(1, GOLD_EVERY - d.opened.sinceGolden) + '</b><span>avant le doré</span></div></div>' +
        '<a class="see-all" href="#/booster/' + b.id + '"><span class="mini">' + mini + '</span>Voir les ' + B.fmt(b.count) + ' cartes</a>' +
        '<div class="kicker" style="color:var(--mut);margin-bottom:10px">CHANCE PAR BOOSTER</div>' +
        '<div class="odds">' + [2, 3, 4, 5].map(function (r) {
          var R = Cat.RARITIES[r], p = Math.min(1, odds[r]);
          return '<span class="nm" style="--rc:' + R.color + '">' + R.name + '</span><div class="bar" style="--rc:' + R.color + '"><i style="width:' + Math.max(1.5, p * 100) + '%"></i></div><span class="v">' + B.pct(p) + '</span>';
        }).join('') + '</div>' +
        '<button class="btn lg" id="openSel" style="width:100%"' + (can.ok ? '' : ' disabled') + '>Ouvrir<span class="sub">' + sub + '</span></button>';
      B.$('#openSel', el).onclick = function () { BO.start(b, how); };
    }
    renderTabs(); renderPacks();
    B.every(5000, renderDetail);

    // gros tirages (les tiens)
    var feed = d.feed.slice(0, 20);
    var me = d.pseudo || 'Toi';
    B.$('#feed', el).innerHTML = feed.length ? feed.map(function (f) {
      var c = Cat.byId[f.id]; if (!c) return '';
      return '<div class="pull">' + B.cardHTML(c, { link: true }) + '<div class="who2"><span class="av">' + B.esc(B.initials(me)) + '</span>' + B.esc(me) + '</div><div class="when">' + B.ago(f.t) + '</div></div>';
    }).join('') : '<div class="empty" style="grid-column:1/-1;width:min(600px,85vw)">Tes cartes Légendaires et Mythiques apparaîtront ici.</div>';

    // enchères qui se terminent
    if (B.Market) {
      var soon = B.Market.endingSoon(6);
      B.$('#soon', el).innerHTML = soon.map(function (a) {
        var c = Cat.byId[a.card]; if (!c) return '';
        var R = Cat.RARITIES[c.rarity];
        return '<a href="#/marche/encheres">' + B.cardHTML(c) + '<div style="min-width:0"><div class="nm">' + B.esc(c.name) + '</div><div class="sm" style="color:' + R.color + '">' + R.name + ' · ' + a.bids + ' enchères</div><div class="pr">' + B.Market.currentBid(a) + ' 🍿</div><div class="tm">' + B.duration(a.end - Date.now()) + '</div></div></a>';
      }).join('') || '<div class="empty">Aucune enchère en cours.</div>';
    }
  };

  // ---------------------------------------------------------------- liste des cartes d'un booster
  B.views.boosterList = function (el, params) {
    var b = Cat.boosterById[params[0]];
    if (!b) return B.views.notfound(el);
    el.dataset.title = b.name;
    var filt = -1, page = 1, PER = 120;
    el.innerHTML = '<div class="crumbs"><a href="#/">Boosters</a><span>/</span>' + B.esc(b.name) + '</div>' +
      '<div class="page-head"><div><div class="kicker" style="margin-top:14px">BOOSTER · ' + B.fmt(b.count) + ' CARTES</div><h1 class="h1">' + B.esc(b.name) + '</h1><div class="mut">' + B.esc(b.sub) + '. Les cartes grisées te manquent encore.</div></div>' +
      '<a class="btn lg" href="#/ouvrir/' + b.id + '">Ouvrir ce booster</a></div>' +
      '<div class="toolbar" id="rf"></div><div class="cards" id="grid"></div><div class="center" style="margin-top:18px"><button class="btn ghost hidden" id="more">Afficher plus</button></div>';
    function chips() {
      B.$('#rf', el).innerHTML = '<div class="rdots"><button class="all' + (filt < 0 ? ' on' : '') + '" data-r="-1">Toutes</button>' + Cat.RARITIES.map(function (R, i) {
        return '<button class="' + (filt === i ? 'on' : '') + '" data-r="' + i + '" style="--rc:' + R.color + '" title="' + R.name + ' · ' + b.byR[i].length + '">' + R.k + '</button>';
      }).join('') + '</div><span class="mono sm mut">' + B.fmt(filt < 0 ? b.count : b.byR[filt].length) + ' cartes</span>';
      B.$$('#rf [data-r]', el).forEach(function (c) { c.onclick = function () { filt = +c.dataset.r; page = 1; chips(); grid(); }; });
    }
    function grid() {
      var list = filt < 0 ? b.pool : b.byR[filt];
      B.$('#grid', el).innerHTML = list.slice(0, page * PER).map(function (c) { return B.cardHTML(c, { owned: S.owned(c.id), link: true, count: S.count(c.id) }); }).join('');
      var more = B.$('#more', el);
      more.classList.toggle('hidden', list.length <= page * PER);
      more.onclick = function () { page++; grid(); };
    }
    chips(); grid();
  };
})(window.Pellicule = window.Pellicule || {});
