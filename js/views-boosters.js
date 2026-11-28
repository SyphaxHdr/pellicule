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

  // ---------------------------------------------------------------- animation d'ouverture
  BO.play = function (opening, onDone) {
    var b = opening.booster;
    var wrap = B.h('<div class="opening"></div>');
    document.body.appendChild(wrap);
    var tag = opening.divine ? '<span class="special-banner">BOOSTER DIVIN</span>' : opening.pity ? '<span class="special-banner">MYTHIQUE GARANTIE</span>' : opening.golden ? '<span class="special-banner">BOOSTER DORÉ</span>' : '';
    wrap.innerHTML = '<div class="title">' + B.esc(b.name) + '</div>' + tag +
      '<div class="pack-tear"><div class="pack" style="--bh:' + b.hue + '"><div class="brand">PELLICULE</div><div class="glyph">' + B.esc(b.glyph) + '</div>' +
      '<div><div class="pname">' + B.esc(b.name) + '</div><div class="psub">5 cartes</div></div></div></div>' +
      '<div class="muted">Clique sur le booster pour le déchirer</div>';
    var close = function () { wrap.remove(); B.refreshHeader(); if (onDone) onDone(); };
    var pk = B.$('.pack-tear', wrap);
    var go = function () {
      pk.onclick = null;
      pk.classList.add('torn');
      setTimeout(function () { reveal(); }, 500);
    };
    pk.onclick = go;
    function reveal() {
      var res = opening.results;
      // ordre de révélation : du moins rare au plus rare
      var order = res.map(function (r, i) { return i; });
      wrap.innerHTML = '<div class="title">' + B.esc(b.name) + '</div>' + tag +
        '<div class="stage">' + res.map(function (r) {
          return '<div class="flip tease r' + r.card.rarity + '"><div class="glow"></div><div class="face">' + B.cardBackHTML(b.hue) + '</div>' +
            '<div class="face front">' + B.cardHTML(r.card, { eveil: r.eveil }) + '</div></div>';
        }).join('') + '</div>' +
        '<div class="labels">' + res.map(function () { return '<div></div>'; }).join('') + '</div>' +
        '<div class="row"><button class="btn ghost" id="revAll">Tout révéler</button><button class="btn hidden" id="again">Encore un</button><button class="btn ghost hidden" id="done">Terminé</button></div>';
      var flips = B.$$('.flip', wrap), labels = B.$$('.labels > div', wrap);
      var shown = 0;
      function show(i) {
        if (flips[i].classList.contains('shown')) return;
        flips[i].classList.add('shown');
        var r = res[i], R = Cat.RARITIES[r.card.rarity];
        labels[i].innerHTML = '<span class="rname" style="--rc:' + R.color + '">' + R.name + '</span>' +
          (r.isNew ? ' · <b style="color:var(--red2)">Nouvelle !</b>' : ' · <span class="muted">×' + S.count(r.card.id) + '</span>') +
          (r.eveil ? '<br><b>Director’s Cut !</b>' : '');
        if (r.card.rarity >= 4) { var f = B.h('<div class="flash"></div>'); document.body.appendChild(f); setTimeout(function () { f.remove(); }, 800); }
        shown++;
        if (shown === res.length) finish();
      }
      flips.forEach(function (f, i) { f.onclick = function () { show(i); }; });
      B.$('#revAll', wrap).onclick = function () {
        order.forEach(function (i, k) { setTimeout(function () { show(i); }, k * 180); });
      };
      function finish() {
        B.$('#revAll', wrap).classList.add('hidden');
        var again = B.$('#again', wrap), done = B.$('#done', wrap);
        done.classList.remove('hidden');
        var how = opening.how === 'daily' ? null : opening.how;
        var can = how ? BO.can(b, how) : { ok: false };
        if (can.ok) {
          again.classList.remove('hidden');
          again.textContent = how === 'shop' ? 'Encore un (' + b.price + ' 🍿)' : 'Encore un (' + S.data.stock.n + ' restants)';
          again.onclick = function () {
            var o = BO.open(b, how);
            wrap.remove();
            if (o) { o.how = how; BO.play(o, onDone); } else close();
          };
        }
        done.onclick = close;
        // les cartes révélées renvoient vers leur fiche
        B.$$('.flip .front .card', wrap).forEach(function (c) {
          c.setAttribute('role', 'link');
          c.addEventListener('click', function () { wrap.remove(); B.refreshHeader(); });
        });
      }
    }
  };

  BO.start = function (b, how) {
    var can = BO.can(b, how);
    if (!can.ok) { B.toast(can.why, 'bad'); return; }
    var o = BO.open(b, can.how || how);
    if (!o) { B.toast('Impossible d’ouvrir ce booster', 'bad'); return; }
    o.how = can.how || how;
    B.refreshHeader();
    BO.play(o, function () { if (/^#\/?$|^#\/boosters/.test(location.hash) || !location.hash) B.route(); });
  };

  // ---------------------------------------------------------------- page d'accueil
  B.views.home = function (el) {
    el.dataset.title = 'Boosters';
    var d = S.data;
    var daily = Cat.dailyBooster();
    var limited = Cat.boosterById.saison;
    var heroes = [];
    heroes.push({ b: daily, kicker: 'PACK DU JOUR · GRATUIT', title: daily.name, text: 'Un booster offert chaque jour, thème différent, Épique ou mieux garantie.', how: 'daily', btn: d.dailyPack === B.today() ? 'Déjà ouvert · revient demain' : 'Ouvrir le pack du jour', disabled: d.dailyPack === B.today() });
    if (limited && (!limited.until || limited.until > Date.now())) {
      heroes.push({ b: limited, kicker: 'ÉDITION LIMITÉE · JUSQU’AU 1ER JANVIER', title: limited.name, text: 'Les films sortis récemment et leurs talents. Gratuit avec ton stock de boosters.', how: 'free', btn: 'Ouvrir un booster gratuit' });
    }
    heroes.push({ b: Cat.boosterById.mix, kicker: 'BOOSTER DORÉ', title: 'Tous les ' + GOLD_EVERY + ' boosters', text: 'Chaque 10e booster contient une Épique ou mieux. Au 250e sans Mythique, la 5e carte est forcément Mythique.', how: 'free', btn: 'Ouvrir un Mix ciné' });

    var heroIdx = 0;
    el.innerHTML =
      '<section class="hero" id="hero"></section>' +
      '<div class="chips-strip" id="chips"></div>' +
      '<section class="section steps">' +
      '<div><div class="n">01</div><h3>Ouvre tes boosters</h3><p>Des boosters gratuits se rechargent toute la journée (1 toutes les 10 min, 10 max). Le pop-corn en débloque d’autres.</p></div>' +
      '<div><div class="n">02</div><h3>Complète tes albums</h3><p>Sagas, filmographies, castings : chaque album se remplit. Les doublons s’échangent ou se recyclent en pop-corn.</p></div>' +
      '<div><div class="n">03</div><h3>Débloque les fiches</h3><p>Une carte obtenue ouvre sa fiche : casting, équipe, récompenses, box-office, stats et cote au marché.</p></div>' +
      '</section>' +
      '<section class="section"><div class="kicker">SCÈNE 1 · PRISE 1</div><h2 class="h2">Choisis ton booster</h2>' +
      '<div class="tabs" id="btabs"></div>' +
      '<div class="booster-zone"><div class="packs" id="packs"></div><aside class="detail panel" id="bdetail"></aside></div></section>' +
      '<section class="section"><div class="kicker">EN DIRECT · TES GROS TIRAGES</div><h2 class="h2">Légendaires et Mythiques</h2><div class="feed" id="feed"></div></section>' +
      '<section class="section"><div class="row between"><div><div class="kicker">HÔTEL DES VENTES</div><h2 class="h2">Ça se termine bientôt</h2></div><a href="#/marche/encheres">Tout le marché →</a></div><div class="market-grid" id="soon"></div></section>';

    function renderHero() {
      var h = heroes[heroIdx];
      var hero = B.$('#hero', el);
      hero.style.setProperty('--hh', h.b.hue);
      var top = h.b.byR[5].concat(h.b.byR[4]);
      var sample = top.filter(function (c) { return c.kind === 'film'; }).slice(0, 2).concat(top.filter(function (c) { return c.kind === 'person'; }).slice(0, 1));
      if (sample.length < 3) sample = top.slice(0, 3);
      sample = [sample[1], sample[0], sample[2]].filter(Boolean);
      hero.innerHTML = '<div><div class="kicker">' + h.kicker + '</div><div class="big">' + B.esc(h.title) + '</div><p class="lead">' + h.text + '</p>' +
        '<div class="row"><button class="btn lg red" id="heroGo"' + (h.disabled ? ' disabled' : '') + '>' + h.btn + '</button><a class="btn ghost" href="#/booster/' + h.b.id + '">Voir le booster</a></div>' +
        '<div class="hero-dots">' + heroes.map(function (x, i) { return '<i data-i="' + i + '" class="' + (i === heroIdx ? 'on' : '') + '"></i>'; }).join('') + '</div></div>' +
        '<div class="cards-fan">' + sample.map(function (c, i) {
          return '<div style="position:absolute;left:calc(50% - 75px + ' + ((i - 1) * 70) + 'px);top:' + (i === 1 ? 0 : 18) + 'px;width:150px;transform:rotate(' + ((i - 1) * 8) + 'deg)">' + B.cardHTML(c, { link: true }) + '</div>';
        }).join('') + '</div>';
      B.$('#heroGo', hero).onclick = function () { BO.start(h.b, h.how); };
      B.$$('.hero-dots i', hero).forEach(function (i) { i.onclick = function () { heroIdx = +i.dataset.i; renderHero(); }; });
    }
    renderHero();
    B.every(9000, function () { heroIdx = (heroIdx + 1) % heroes.length; renderHero(); });

    function renderChips() {
      S.tickStock();
      var o = d.opened;
      var claim = B.Missions ? B.Missions.claimableCount() : 0;
      var st = B.Missions ? B.Missions.streakInfo() : { day: 0, claimable: false };
      B.$('#chips', el).innerHTML =
        '<div class="qchip"><span class="ico" style="color:var(--red2)">箱</span><div><b>' + d.stock.n + '/' + S.FREE_MAX + '</b><div class="small muted">' + (d.stock.n >= S.FREE_MAX ? 'stock plein' : 'prochain dans ' + B.duration(S.nextFreeIn())) + '</div></div></div>' +
        '<a class="qchip" href="#/missions"><span class="ico" style="color:var(--green)">✔</span><div><b>' + claim + '</b><div class="small muted">récompense' + (claim > 1 ? 's' : '') + ' à récupérer</div></div></a>' +
        '<a class="qchip" href="#/missions"><span class="ico" style="color:var(--violet)">連</span><div><b>J' + st.day + '/7</b><div class="small muted">' + (st.claimable ? 'connexion à récupérer' : 'série de connexion') + '</div></div></a>' +
        '<div class="qchip"><span class="ico" style="color:var(--gold)">金</span><div><b>' + Math.max(1, GOLD_EVERY - o.sinceGolden) + '</b><div class="small muted">avant le booster doré</div></div></div>' +
        '<div class="qchip"><span class="ico" style="color:var(--pink)">神</span><div><b>' + Math.max(1, PITY - o.sincePity) + '</b><div class="small muted">avant Mythique sûre</div></div></div>';
    }
    renderChips();
    B.every(1000, renderChips);

    // onglets de boosters
    var groups = [['free', 'Gratuits'], ['genre', 'Genres'], ['decade', 'Époques'], ['limited', 'Du jour & limités'], ['shop', 'Boutique']];
    var cur = 'free', sel = Cat.boosterById.mix;
    function renderTabs() {
      B.$('#btabs', el).innerHTML = groups.map(function (g) { return '<button data-g="' + g[0] + '" class="' + (g[0] === cur ? 'on' : '') + '">' + g[1] + '</button>'; }).join('');
      B.$$('#btabs button', el).forEach(function (bt) { bt.onclick = function () { cur = bt.dataset.g; renderTabs(); renderPacks(); }; });
    }
    function packsOf(g) {
      if (g === 'limited') return [daily].concat(limited ? [limited] : []);
      return Cat.boosters.filter(function (b) { return b.group === g; });
    }
    function packHTML(b, isDaily) {
      var tagR = b.special === 'star' ? 'Rare+ partout' : (b.special === 'gold' || isDaily) ? 'Épique+ garantie' : 'Rare+ garantie';
      var tagP = isDaily ? 'Du jour' : b.price ? b.price + ' 🍿' : 'Gratuit';
      return '<div class="pack' + (b === sel ? ' on' : '') + '" data-id="' + b.id + '"' + (isDaily ? ' data-daily="1"' : '') + ' style="--bh:' + b.hue + '">' +
        '<div class="brand">PELLICULE</div><div class="glyph">' + B.esc(b.glyph) + '</div>' +
        '<div><div class="pname">' + B.esc(isDaily ? 'Pack du jour : ' + b.name : b.name) + '</div><div class="psub">' + B.esc(b.sub) + '</div>' +
        '<div class="ptag"><span>5 cartes</span><span>' + tagP + '</span></div><div class="psub">' + tagR + '</div></div></div>';
    }
    var selDaily = false;
    function renderPacks() {
      var list = packsOf(cur);
      B.$('#packs', el).innerHTML = list.map(function (b, i) { return packHTML(b, cur === 'limited' && i === 0); }).join('');
      B.$$('#packs .pack', el).forEach(function (p) {
        p.onclick = function () { sel = Cat.boosterById[p.dataset.id]; selDaily = !!p.dataset.daily; renderPacks(); renderDetail(); };
      });
      renderDetail();
    }
    function renderDetail() {
      var b = sel, how = selDaily ? 'daily' : null;
      var can = BO.can(b, how || (b.price ? 'shop' : 'free'));
      var names = ['Rare', 'Épique', 'Légendaire', 'Mythique'];
      var golden = selDaily || b.special === 'gold';
      var odds = golden ? b.odds.atLeastGold : b.odds.atLeast;
      B.$('#bdetail', el).innerHTML =
        '<div class="kicker">' + (b.price ? 'BOUTIQUE' : 'GRATUIT') + '</div><h3 class="h2" style="margin-bottom:4px">' + B.esc(selDaily ? 'Pack du jour : ' + b.name : b.name) + '</h3><p class="muted" style="margin-top:0">' + B.esc(b.sub) + '</p>' +
        '<dl class="kv"><dt>Cartes par booster</dt><dd><b>5</b></dd>' +
        '<dt>Garantie</dt><dd><b>' + (b.special === 'star' ? 'Rare ou mieux partout' : golden ? 'Épique ou mieux' : 'Rare ou mieux') + '</b></dd>' +
        '<dt>Avant Mythique sûre</dt><dd><b>' + Math.max(1, PITY - d.opened.sincePity) + '</b></dd>' +
        '<dt>Avant le doré</dt><dd><b>' + Math.max(1, GOLD_EVERY - d.opened.sinceGolden) + '</b></dd></dl>' +
        '<p><a href="#/booster/' + b.id + '">Voir les ' + B.fmt(b.count) + ' cartes →</a></p>' +
        '<div class="kicker" style="margin:10px 0 8px">CHANCE PAR BOOSTER</div>' +
        '<div class="odds">' + [2, 3, 4, 5].map(function (r, i) {
          var R = Cat.RARITIES[r];
          var p = Math.min(1, odds[r]);
          return '<span class="rname" style="--rc:' + R.color + '">' + names[i] + '</span><div class="bar"><i style="width:' + Math.max(2, Math.min(100, p * 100)) + '%;background:' + R.color + '"></i></div><b>' + B.pct(p) + '</b>';
        }).join('') + '</div>' +
        '<div style="margin-top:16px"><button class="btn lg" id="openSel" style="width:100%"' + (can.ok ? '' : ' disabled') + '>' +
        (can.ok ? (selDaily ? 'Ouvrir le pack du jour' : b.price ? 'Acheter · ' + b.price + ' 🍿' : 'Ouvrir · ' + d.stock.n + ' restants') : B.esc(can.why)) + '</button></div>';
      B.$('#openSel', el).onclick = function () { BO.start(b, selDaily ? 'daily' : b.price ? 'shop' : 'free'); };
    }
    renderTabs(); renderPacks();
    B.every(5000, function () { if (!document.querySelector('.opening')) renderDetail(); });

    // fil des gros tirages
    var feed = d.feed.slice(0, 12);
    B.$('#feed', el).innerHTML = feed.length ? feed.map(function (f) {
      var c = Cat.byId[f.id]; if (!c) return '';
      var R = Cat.RARITIES[c.rarity];
      return '<a class="feed-item" href="#/fiche/' + c.id + '">' + B.cardHTML(c) + '<div style="min-width:0"><div class="crow-name">' + B.esc(c.name) + '</div><div class="small"><span class="rname" style="--rc:' + R.color + '">' + R.name + '</span> · #' + String(c.num).padStart(4, '0') + '</div><div class="small muted">' + B.ago(f.t) + ' · ' + B.esc(f.how) + '</div></div></a>';
    }).join('') : '<div class="empty" style="grid-column:1/-1">Tes cartes Légendaires et Mythiques apparaîtront ici.</div>';

    // enchères qui se terminent
    if (B.Market) {
      var soon = B.Market.endingSoon(4);
      B.$('#soon', el).innerHTML = soon.map(B.Market.auctionCard).join('') || '<div class="empty">Aucune enchère en cours.</div>';
      B.Market.bindAuctionCards(B.$('#soon', el));
    }
  };

  // ---------------------------------------------------------------- liste des cartes d'un booster
  B.views.boosterList = function (el, params) {
    var b = Cat.boosterById[params[0]];
    if (!b) return B.views.notfound(el);
    el.dataset.title = b.name;
    var filt = -1, page = 1, PER = 120;
    el.innerHTML = '<div class="crumbs"><a href="#/">Boosters</a> / ' + B.esc(b.name) + '</div>' +
      '<div class="kicker">BOOSTER · ' + B.fmt(b.count) + ' CARTES</div><h1 class="h1">' + B.esc(b.name) + '</h1><p class="lead">' + B.esc(b.sub) + '. Les cartes grisées te manquent encore.</p>' +
      '<div class="row" id="rf" style="margin-bottom:16px"></div><div class="cards" id="grid"></div><div class="center" style="margin-top:18px"><button class="btn ghost hidden" id="more">Afficher plus</button></div>';
    function chips() {
      B.$('#rf', el).innerHTML = '<button class="chip' + (filt < 0 ? ' on' : '') + '" data-r="-1">Toutes</button>' + Cat.RARITIES.map(function (R, i) {
        return '<button class="chip' + (filt === i ? ' on' : '') + '" data-r="' + i + '"><span class="rb" style="--rc:' + R.color + '">' + R.k + '</span>' + R.name + ' · ' + b.byR[i].length + '</button>';
      }).join('');
      B.$$('#rf .chip', el).forEach(function (c) { c.onclick = function () { filt = +c.dataset.r; page = 1; chips(); grid(); }; });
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
