/* Pellicule — collection, albums, fiches */
(function (B) {
  'use strict';
  var S = B.State, Cat = B.Cat;

  // ---------------------------------------------------------------- collection
  var cstate = { tab: 'cartes', rarity: -1, kind: 'all', q: '', missing: false, sort: 'num', page: 1, albumType: 'all' };

  B.views.collection = function (el, params) {
    el.dataset.title = 'Collection';
    if (params[0]) cstate.tab = params[0];
    var PER = 96;
    el.innerHTML =
      '<div class="kicker">ALBUM · <span class="slate">LA CINÉMATHÈQUE</span></div><h1 class="h1">Ma collection</h1>' +
      '<div class="grid3" id="cstats" style="margin:14px 0 20px"></div>' +
      '<div class="tabs"><button data-t="cartes">Cartes</button><button data-t="albums">Albums</button></div>' +
      '<div id="ctools"></div><div id="cbody"></div><div class="center" style="margin-top:18px"><button class="btn ghost hidden" id="more">Afficher plus</button></div>';

    function stats() {
      var u = S.uniqueCount(), by = S.ownedByRarity();
      B.$('#cstats', el).innerHTML =
        '<div class="panel"><div class="kicker">CARTES UNIQUES</div><div class="stat-big">' + B.fmt(u) + ' <span class="muted" style="font-size:18px">/ ' + B.fmt(Cat.total) + '</span></div>' +
        '<div class="bar" style="margin-top:8px"><i style="width:' + (u / Cat.total * 100) + '%"></i></div><div class="small muted" style="margin-top:4px">' + B.pct(u / Cat.total) + ' de complétion</div></div>' +
        '<div class="panel"><div class="kicker">PAR RARETÉ</div><div class="row" style="margin-top:8px;gap:6px">' + Cat.RARITIES.map(function (R, i) {
          return '<span class="chip" title="' + R.name + '"><span class="rb" style="--rc:' + R.color + '">' + R.k + '</span>' + B.fmt(by[i]) + '<span class="dim">/' + B.fmt(Cat.countByRarity[i]) + '</span></span>';
        }).join('') + '</div></div>' +
        '<div class="panel"><div class="kicker">DOUBLONS</div><div class="stat-big">' + B.fmt(S.dupCount()) + '</div>' +
        '<div class="row" style="margin-top:6px"><button class="btn sm" id="recAll">Recycler les doublons…</button><span class="small muted">Tu gardes toujours 1 exemplaire.</span></div></div>';
      B.$('#recAll', el).onclick = recycleDialog;
    }

    function recycleDialog() {
      var m = B.modal('<h3 class="h2">Recycler les doublons</h3><p class="muted">Les doublons sont transformés en pop-corn. Tu gardes toujours un exemplaire de chaque carte, et les cartes protégées (🔒) ne sont pas touchées.</p>' +
        '<div class="row" style="margin:12px 0">Jusqu’à la rareté : <select id="maxr">' + Cat.RARITIES.map(function (R, i) { return '<option value="' + i + '"' + (i === 3 ? ' selected' : '') + '>' + R.name + '</option>'; }).join('') + '</select></div>' +
        '<p id="recPrev" class="muted"></p><div class="row end"><button class="btn" id="recGo">Recycler</button></div>');
      function prev() {
        var mr = +B.$('#maxr', m.el).value, n = 0, v = 0;
        Object.keys(S.data.cards).forEach(function (id) {
          var c = Cat.byId[id]; if (!c || c.rarity > mr || S.data.locked[id]) return;
          var x = S.data.cards[id] - 1; if (x > 0) { n += x; v += x * Cat.RARITIES[c.rarity].recycle; }
        });
        B.$('#recPrev', m.el).innerHTML = '<b>' + B.fmt(n) + '</b> doublons → <b>' + B.fmt(v) + ' 🍿</b>';
      }
      B.$('#maxr', m.el).onchange = prev; prev();
      B.$('#recGo', m.el).onclick = function () {
        var r = S.recycleAll(+B.$('#maxr', m.el).value);
        m.close();
        B.toast(r.n ? B.fmt(r.n) + ' doublons recyclés · +' + B.fmt(r.total) + ' 🍿' : 'Aucun doublon à recycler', r.n ? 'good' : '');
        render();
      };
    }

    function tools() {
      var t = B.$('#ctools', el);
      if (cstate.tab === 'albums') {
        t.innerHTML = '<div class="row" style="margin-bottom:14px">' +
          '<input type="search" class="search" id="aq" placeholder="Rechercher un album…" value="' + B.esc(cstate.q) + '">' +
          ['all:Tous', 'saga:Sagas', 'real:Filmographies', 'casting:Castings'].map(function (x) {
            var kv = x.split(':'); return '<button class="chip' + (cstate.albumType === kv[0] ? ' on' : '') + '" data-at="' + kv[0] + '">' + kv[1] + '</button>';
          }).join('') + '</div>';
        B.$$('[data-at]', t).forEach(function (b) { b.onclick = function () { cstate.albumType = b.dataset.at; cstate.page = 1; tools(); body(); }; });
        var aq = B.$('#aq', t); aq.oninput = function () { cstate.q = aq.value; cstate.page = 1; body(); };
        return;
      }
      t.innerHTML = '<div class="row" style="margin-bottom:10px">' +
        '<input type="search" class="search" id="q" placeholder="Rechercher un film, une personne…" value="' + B.esc(cstate.q) + '">' +
        '<select id="kind"><option value="all">Tout</option><option value="film">Films</option><option value="a">Acteurs & actrices</option><option value="d">Réalisation</option><option value="w">Scénario</option><option value="m">Musique</option></select>' +
        '<select id="sort"><option value="num">Popularité</option><option value="rarity">Rareté</option><option value="name">Nom</option><option value="year">Année</option><option value="recent">Obtention récente</option><option value="count">Exemplaires</option></select>' +
        '<label class="chip"><input type="checkbox" id="miss"' + (cstate.missing ? ' checked' : '') + '> Afficher les manquantes</label></div>' +
        '<div class="row" style="margin-bottom:16px"><button class="chip' + (cstate.rarity < 0 ? ' on' : '') + '" data-r="-1">Toutes</button>' +
        Cat.RARITIES.map(function (R, i) { return '<button class="chip' + (cstate.rarity === i ? ' on' : '') + '" data-r="' + i + '"><span class="rb" style="--rc:' + R.color + '">' + R.k + '</span>' + R.name + '</button>'; }).join('') +
        '<button class="chip' + (cstate.rarity === 9 ? ' on' : '') + '" data-r="9">♻ Doublons</button><button class="chip' + (cstate.rarity === 8 ? ' on' : '') + '" data-r="8">♥ Envies</button></div>';
      B.$('#kind', t).value = cstate.kind; B.$('#sort', t).value = cstate.sort;
      var q = B.$('#q', t);
      var timer; q.oninput = function () { clearTimeout(timer); timer = setTimeout(function () { cstate.q = q.value; cstate.page = 1; body(); }, 180); };
      B.$('#kind', t).onchange = function (e) { cstate.kind = e.target.value; cstate.page = 1; body(); };
      B.$('#sort', t).onchange = function (e) { cstate.sort = e.target.value; cstate.page = 1; body(); };
      B.$('#miss', t).onchange = function (e) { cstate.missing = e.target.checked; cstate.page = 1; body(); };
      B.$$('[data-r]', t).forEach(function (b) { b.onclick = function () { cstate.rarity = +b.dataset.r; cstate.page = 1; tools(); body(); }; });
    }

    function filtered() {
      var d = S.data, q = B.norm(cstate.q);
      var src;
      if (cstate.rarity === 8) src = d.wishlist.map(function (id) { return Cat.byId[id]; }).filter(Boolean);
      else if (cstate.missing || q) src = Cat.cards;
      else src = Object.keys(d.cards).map(function (id) { return Cat.byId[id]; }).filter(Boolean);
      var list = src.filter(function (c) {
        if (!cstate.missing && cstate.rarity !== 8 && !d.cards[c.id]) return false;
        if (cstate.rarity >= 0 && cstate.rarity <= 5 && c.rarity !== cstate.rarity) return false;
        if (cstate.rarity === 9 && (d.cards[c.id] || 0) < 2) return false;
        if (cstate.kind === 'film' && c.kind !== 'film') return false;
        if (/^[adwm]$/.test(cstate.kind) && (c.kind !== 'person' || c.role !== cstate.kind)) return false;
        if (q && c.search.indexOf(q) < 0) return false;
        return true;
      });
      var s = cstate.sort;
      list.sort(function (a, b) {
        if (s === 'rarity') return b.rarity - a.rarity || a.num - b.num;
        if (s === 'name') return a.name.localeCompare(b.name, 'fr');
        if (s === 'year') return (b.year || 0) - (a.year || 0) || a.num - b.num;
        if (s === 'recent') return (d.firstSeen[b.id] || 0) - (d.firstSeen[a.id] || 0);
        if (s === 'count') return (d.cards[b.id] || 0) - (d.cards[a.id] || 0) || a.num - b.num;
        return a.num - b.num;
      });
      return list;
    }

    function body() {
      var b = B.$('#cbody', el), more = B.$('#more', el);
      if (cstate.tab === 'albums') {
        var q = B.norm(cstate.q);
        var al = Cat.albums.filter(function (a) {
          return (cstate.albumType === 'all' || a.type === cstate.albumType) && (!q || B.norm(a.name).indexOf(q) >= 0);
        });
        // albums commencés d'abord
        var prog = function (a) { return a.cards.filter(function (id) { return S.owned(id); }).length; };
        var withP = al.map(function (a) { return { a: a, n: prog(a) }; });
        withP.sort(function (x, y) { return (y.n > 0) - (x.n > 0) || (y.n / y.a.cards.length) - (x.n / x.a.cards.length) || y.a.score - x.a.score; });
        var shown = withP.slice(0, cstate.page * 60);
        b.innerHTML = shown.length ? '<div class="games">' + shown.map(function (x) {
          var a = x.a, tot = a.cards.length, done = x.n >= tot;
          var lbl = { saga: 'SAGA', real: 'FILMOGRAPHIE', casting: 'CASTING' }[a.type];
          return '<a class="game" href="#/album/' + a.id + '"><span class="tag">' + lbl + (done ? ' · ✓ COMPLET' : '') + '</span><h3 style="font-size:18px">' + B.esc(a.name) + '</h3>' +
            '<div class="bar"><i style="width:' + (x.n / tot * 100) + '%"></i></div><p>' + x.n + ' / ' + tot + ' cartes</p></a>';
        }).join('') + '</div>' : '<div class="empty">Aucun album.</div>';
        more.classList.toggle('hidden', withP.length <= cstate.page * 60);
        more.onclick = function () { cstate.page++; body(); };
        return;
      }
      var list = filtered();
      var d = S.data;
      if (!list.length) {
        b.innerHTML = '<div class="empty">' + (S.uniqueCount() ? 'Aucune carte ne correspond à ces filtres.' : 'Ta collection est vide : <a href="#/">ouvre ton premier booster</a> !') + '</div>';
        more.classList.add('hidden');
        return;
      }
      b.innerHTML = '<div class="small muted" style="margin-bottom:10px">' + B.fmt(list.length) + ' carte' + (list.length > 1 ? 's' : '') + '</div><div class="cards">' +
        list.slice(0, cstate.page * PER).map(function (c) {
          return B.cardHTML(c, { owned: !!d.cards[c.id], count: d.cards[c.id], link: true, fresh: d.fresh[c.id], eveil: d.eveil[c.id] > 0 });
        }).join('') + '</div>';
      more.classList.toggle('hidden', list.length <= cstate.page * PER);
      more.onclick = function () { cstate.page++; body(); };
    }

    function render() {
      stats();
      B.$$('.tabs button', el).forEach(function (bt) {
        bt.classList.toggle('on', bt.dataset.t === cstate.tab);
        bt.onclick = function () { cstate.tab = bt.dataset.t; cstate.page = 1; cstate.q = ''; render(); };
      });
      tools(); body();
    }
    render();
  };

  // ---------------------------------------------------------------- album
  B.views.album = function (el, params) {
    var a = Cat.albumById[params[0]];
    if (!a) return B.views.notfound(el);
    el.dataset.title = a.name;
    var n = a.cards.filter(function (id) { return S.owned(id); }).length;
    el.innerHTML = '<div class="crumbs"><a href="#/collection/albums">Albums</a> / ' + B.esc(a.name) + '</div>' +
      '<div class="kicker">' + { saga: 'SAGA', real: 'FILMOGRAPHIE', casting: 'CASTING' }[a.type] + '</div><h1 class="h1">' + B.esc(a.name) + '</h1>' +
      '<div class="row" style="margin:8px 0 22px"><div class="bar" style="width:260px"><i style="width:' + (n / a.cards.length * 100) + '%"></i></div><b>' + n + ' / ' + a.cards.length + '</b>' +
      (n >= a.cards.length ? '<span class="chip on">✓ Album complet</span>' : '') + '</div>' +
      '<div class="cards">' + a.cards.map(function (id) {
        var c = Cat.byId[id]; if (!c) return '';
        return B.cardHTML(c, { owned: S.owned(id), count: S.count(id), link: true });
      }).join('') + '</div>';
  };

  // ---------------------------------------------------------------- fiche
  function personLink(pi, extra) {
    var p = Cat.person(pi); if (!p) return '';
    if (p.card) return B.cardRow(p, extra || (S.owned(p.id) ? '✓' : ''));
    return '<div class="crow"><span class="rb" style="--rc:#3b3644;color:var(--muted)">·</span><span class="crow-name">' + B.esc(p.name) + '</span><span class="crow-sub">' + B.esc(p.desc || 'pas de carte') + '</span></div>';
  }

  B.views.fiche = function (el, params) {
    var c = Cat.byId[params[0]];
    if (!c) return B.views.notfound(el);
    el.dataset.title = c.name;
    var d = S.data, owned = S.owned(c.id), R = Cat.RARITIES[c.rarity];
    if (!d.viewed[c.id]) { d.viewed[c.id] = 1; d.counters.fiches++; B.emit('fiche', c); }
    if (d.fresh[c.id]) { delete d.fresh[c.id]; }
    S.save();

    // chances par booster
    var chances = Cat.boosters.map(function (b) { return { b: b, p: Cat.cardChance(c, b) }; })
      .filter(function (x) { return x.p > 0; }).sort(function (a, b) { return b.p - a.p; });
    var best = chances[0];
    var med = B.Market ? B.Market.median(c) : c.price;

    var crumbs = '<div class="crumbs"><a href="#/collection">Collection</a> / ' + (c.kind === 'film' ? (c.saga >= 0 ? B.esc(Cat.raw.sagas[c.saga]) + ' / ' : 'Films / ') : B.esc(Cat.ROLES[c.role].plural) + ' / ') + B.esc(c.name) + '</div>';
    var header = '<div class="kicker">' + (c.kind === 'film' ? 'FILM' : B.esc(c.roleName.toUpperCase())) + ' · #' + String(c.num).padStart(4, '0') + '/' + B.fmt(Cat.total) + '</div>' +
      '<h1 class="h1">' + B.esc(c.name) + '</h1>' + (c.alt ? '<div class="muted" style="margin-top:-2px">' + B.esc(c.alt) + '</div>' : '') +
      '<div class="row" style="margin:10px 0 18px"><span class="chip on" style="--rc:' + R.color + '"><span class="rb" style="--rc:' + R.color + '">' + R.k + '</span>' + R.name + '</span>' +
      (owned ? '<span class="chip">✓ Possédée ×' + S.count(c.id) + '</span>' : '<span class="chip">Non possédée</span>') +
      (d.eveil[c.id] ? '<span class="chip on">Director’s Cut ×' + d.eveil[c.id] + '</span>' : '') + '</div>';

    var actions = '<div class="row" style="margin:12px 0 22px">' +
      (best ? '<a class="btn" href="#/" data-open="' + best.b.id + '">Ouvrir un booster « ' + B.esc(best.b.name) + ' »</a>' : '') +
      '<button class="btn ghost" id="wish">' + (d.wishlist.indexOf(c.id) >= 0 ? '♥ Dans mes envies' : '♡ Ajouter à mes envies') + '</button>' +
      '<button class="btn ghost" id="order">Placer un ordre d’achat</button>' +
      (S.count(c.id) > 1 ? '<button class="btn ghost" id="rec">Recycler 1 doublon (+' + Cat.RARITIES[c.rarity].recycle + ' 🍿)</button>' : '') +
      (owned ? '<button class="btn ghost" id="sell">Vendre au marché</button><button class="btn ghost" id="lock">' + (d.locked[c.id] ? '🔒 Protégée' : '🔓 Protéger') + '</button>' : '') +
      '</div>';

    var info = '<div class="panel"><dl class="kv">' +
      '<dt>Rang popularité</dt><dd><b>#' + B.fmt(c.kindRank) + '</b> ' + (c.kind === 'film' ? 'des films' : 'des personnes') + '</dd>' +
      '<dt>Popularité</dt><dd><b>' + c.sl + '</b> Wikipédias / langues</dd>' +
      '<dt>Chance par booster</dt><dd>' + (best ? '<b>' + B.pct(best.p) + '</b> (' + B.esc(best.b.name) + ')' : '—') + '</dd>' +
      '<dt>Médiane au marché</dt><dd><b>' + B.fmt(med) + ' 🍿</b></dd>' +
      '<dt>Recyclage</dt><dd>' + Cat.RARITIES[c.rarity].recycle + ' 🍿 par doublon</dd></dl></div>';

    var st = c.stats;
    var statsHTML = '<div class="section"><div class="kicker">STATS DE COMBAT · TYPE ' + B.esc((c.kind === 'film' ? c.genreName : c.roleName).toUpperCase()) + '</div>' +
      '<div class="statgrid" style="margin-top:10px"><div><b>' + st.pv + '</b><span>PV</span></div><div><b>' + st.atq + '</b><span>Attaque</span></div><div><b>' + st.def + '</b><span>Défense</span></div><div><b>' + st.vit + '</b><span>Vitesse</span></div></div>' +
      '<p class="small muted">Puissance ' + st.puissance + '. Les stats viennent des vraies données : popularité, récompenses, durée, box-office, carrière…</p></div>';

    var detail;
    if (!owned) {
      detail = '<div class="lock-box"><div class="h3">🔒 Fiche verrouillée</div><p class="muted" style="margin:0 0 10px">Obtiens la carte ' + B.esc(c.name) + ' dans un booster pour débloquer sa fiche complète : ' +
        (c.kind === 'film' ? 'casting, équipe, récompenses, box-office, saga.' : 'filmographie, récompenses, biographie.') + '</p>' +
        '<div class="small muted">' + R.name + ' · ' + (best ? B.pct(best.p) + ' de chance par booster « ' + B.esc(best.b.name) + ' »' : '') + '</div></div>';
    } else if (c.kind === 'film') {
      var dirs = c.dir.map(function (pi) { return Cat.person(pi); }).filter(Boolean);
      detail = '<div class="panel"><dl class="kv">' +
        '<dt>Année</dt><dd>' + (c.year || '—') + '</dd>' +
        '<dt>Durée</dt><dd>' + (c.dur ? Math.floor(c.dur / 60) + ' h ' + String(c.dur % 60).padStart(2, '0') : '—') + '</dd>' +
        '<dt>Genres</dt><dd>' + c.genres.map(function (g) { return B.esc(Cat.raw.genres[g]); }).join(', ') + '</dd>' +
        '<dt>Pays</dt><dd>' + (c.countries.map(function (x) { return B.esc(Cat.raw.countries[x]); }).join(', ') || '—') + '</dd>' +
        '<dt>Réalisation</dt><dd>' + (dirs.map(function (p) { return B.esc(p.name); }).join(', ') || '—') + '</dd>' +
        (c.saga >= 0 ? '<dt>Saga</dt><dd>' + B.esc(Cat.raw.sagas[c.saga]) + '</dd>' : '') +
        '<dt>Box-office</dt><dd>' + B.money(c.bo) + '</dd>' +
        '<dt>Récompenses</dt><dd>' + c.aw + ' prix · ' + c.no + ' nominations</dd>' +
        '<dt>Liens</dt><dd><a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/Special:GoToLinkedPage/frwiki/' + c.q + '">Wikipédia</a> · <a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/' + c.q + '">Wikidata</a></dd></dl></div>' +
        crew('Réalisation', c.dir) + crew('Scénario', c.wri) + crew('Musique', c.mus) + crew('Casting', c.cast);
    } else {
      var fl = Cat.filmsOf(c);
      var roleTxt = { d: 'réal.', w: 'scénario', m: 'musique', a: 'acteur' };
      detail = '<div class="panel"><p style="margin-top:0">' + B.esc(c.desc || '') + '</p><dl class="kv">' +
        '<dt>Métier principal</dt><dd>' + B.esc(c.roleName) + '</dd>' +
        '<dt>Naissance</dt><dd>' + (c.birth || '—') + (c.death ? ' · décès ' + c.death : '') + '</dd>' +
        (c.country >= 0 ? '<dt>Pays</dt><dd>' + B.esc(Cat.raw.countries[c.country]) + '</dd>' : '') +
        '<dt>Genre de prédilection</dt><dd>' + B.esc(c.genreName) + '</dd>' +
        '<dt>Récompenses</dt><dd>' + c.aw + ' prix · ' + c.no + ' nominations</dd>' +
        '<dt>Liens</dt><dd><a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/Special:GoToLinkedPage/frwiki/' + c.q + '">Wikipédia</a> · <a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/' + c.q + '">Wikidata</a></dd></dl></div>' +
        '<div class="section"><div class="kicker">FILMOGRAPHIE DANS LE CATALOGUE · ' + fl.length + ' FILMS</div><div class="people" style="margin-top:8px">' +
        fl.slice(0, 80).map(function (x) { return B.cardRow(x.film, x.roles.map(function (r) { return roleTxt[r]; }).join(', ') + (S.owned(x.film.id) ? ' ✓' : '')); }).join('') + '</div></div>';
    }

    function crew(title, list) {
      if (!list || !list.length) return '';
      return '<div class="section" style="margin:22px 0"><div class="kicker">' + title.toUpperCase() + '</div><div class="people" style="margin-top:8px">' + list.map(function (pi) { return personLink(pi); }).join('') + '</div></div>';
    }

    // même univers
    var same = [];
    if (c.kind === 'film') {
      if (c.saga >= 0) same = Cat.films.filter(function (f) { return f.saga === c.saga && f !== c; });
      c.dir.concat(c.cast).forEach(function (pi) { var p = Cat.person(pi); if (p && p.card) same.push(p); });
    } else {
      same = Cat.filmsOf(c).map(function (x) { return x.film; });
    }
    same = same.slice(0, 12);
    var sameHTML = same.length ? '<div class="section"><div class="kicker">MÊME UNIVERS</div><h2 class="h2">' + (c.kind === 'film' ? 'Autour de ' : 'Les films de ') + B.esc(c.name) + '</h2><div class="cards sm">' +
      same.map(function (x) { var o = S.owned(x.id); return B.cardHTML(x, { owned: o, link: true, hideName: !o && !owned, small: true }); }).join('') + '</div></div>' : '';

    var chanceHTML = '<div class="section"><div class="kicker">CHANCE PAR BOOSTER</div><div class="chance-list panel" style="margin-top:8px">' +
      (chances.length ? chances.map(function (x) { return '<a href="#/booster/' + x.b.id + '">' + B.esc(x.b.name) + '</a><b>' + B.pct(x.p) + '</b>'; }).join('') : '<span class="muted">Cette carte ne tombe dans aucun booster actuel.</span>') + '</div></div>';

    el.innerHTML = crumbs + '<div class="fiche"><div class="bigcard">' + B.cardHTML(c, { owned: owned, eveil: d.eveil[c.id] > 0 }) + '</div><div>' +
      header + actions + info + statsHTML + detail + sameHTML + chanceHTML + '</div></div>';

    var ob = B.$('[data-open]', el);
    if (ob) ob.onclick = function (e) { e.preventDefault(); B.Boosters.start(Cat.boosterById[ob.dataset.open], Cat.boosterById[ob.dataset.open].price ? 'shop' : 'free'); };
    B.$('#wish', el).onclick = function () { var on = S.toggleWish(c.id); B.toast(on ? 'Ajoutée à tes envies' : 'Retirée de tes envies'); B.route(); };
    B.$('#order', el).onclick = function () { B.Market.orderDialog(c); };
    var rec = B.$('#rec', el); if (rec) rec.onclick = function () { var v = S.recycle(c.id, 1); if (v) B.toast('+' + v + ' 🍿', 'good'); B.route(); };
    var sell = B.$('#sell', el); if (sell) sell.onclick = function () { B.Market.sellDialog(c); };
    var lock = B.$('#lock', el); if (lock) lock.onclick = function () { if (d.locked[c.id]) delete d.locked[c.id]; else d.locked[c.id] = 1; S.save(); B.route(); };
  };
})(window.Pellicule = window.Pellicule || {});
