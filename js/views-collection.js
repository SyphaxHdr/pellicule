/* Pellicule — collection, albums, wiki, fiches */
(function (B) {
  'use strict';
  var S = B.State, Cat = B.Cat;

  function rdots(cur, extra) {
    return '<div class="rdots"><button class="all' + (cur < 0 ? ' on' : '') + '" data-r="-1">Toutes</button>' + Cat.RARITIES.map(function (R, i) {
      return '<button class="' + (cur === i ? 'on' : '') + '" data-r="' + i + '" style="--rc:' + R.color + '" title="' + R.name + '">' + R.k + '</button>';
    }).join('') + (extra || '') + '</div>';
  }
  B.rdots = rdots;

  // ---------------------------------------------------------------- collection
  var cs = { tab: 'cartes', rarity: -1, kind: 'all', q: '', missing: false, sort: 'num', page: 1, albumType: 'all', filters: false };

  B.views.collection = function (el, params) {
    el.dataset.title = 'Collection';
    if (params[0]) cs.tab = params[0];
    var PER = 96;
    function head() {
      var u = S.uniqueCount();
      return '<div class="page-head"><div><div class="kicker">ALBUM · CINÉMATHÈQUE</div><h1 class="h1">Ma collection</h1></div>' +
        '<div class="statbox"><div><b>' + B.fmt(u) + '<span class="of">/' + B.fmt(Cat.total) + '</span></b><span>Cartes uniques</span></div>' +
        '<div><b style="color:var(--acc)">' + B.pct(u / Cat.total) + '</b><span>Complétion</span><div class="bar" style="margin-top:4px"><i style="width:' + Math.max(1, u / Cat.total * 100) + '%"></i></div></div>' +
        '<div><b>' + B.fmt(S.dupCount()) + '</b><span>Doublons</span></div></div></div>';
    }
    function render() {
      el.innerHTML = head() + '<div id="ctools"></div><div id="cbody"></div><div class="center" style="margin-top:20px"><button class="btn ghost hidden" id="more">Afficher plus</button></div>';
      tools(); body();
    }
    function tools() {
      var t = B.$('#ctools', el);
      var seg = '<div class="seg"><button data-t="cartes" class="alt ' + (cs.tab === 'cartes' ? 'on' : '') + '">Cartes</button><button data-t="albums" class="alt ' + (cs.tab === 'albums' ? 'on' : '') + '">Albums</button></div>';
      if (cs.tab === 'albums') {
        t.innerHTML = '<div class="toolbar"><label class="search"><input type="search" id="q" placeholder="Rechercher un album…" value="' + B.esc(cs.q) + '"></label>' +
          ['all:Tous', 'saga:Sagas', 'real:Filmographies', 'casting:Castings'].map(function (x) {
            var kv = x.split(':'); return '<button class="chip' + (cs.albumType === kv[0] ? ' on' : '') + '" data-at="' + kv[0] + '">' + kv[1] + '</button>';
          }).join('') + seg + '</div>';
        B.$$('[data-at]', t).forEach(function (b) { b.onclick = function () { cs.albumType = b.dataset.at; cs.page = 1; tools(); body(); }; });
      } else {
        t.innerHTML = '<div class="toolbar"><label class="search"><input type="search" id="q" placeholder="Rechercher un film, une personne…" value="' + B.esc(cs.q) + '"></label>' +
          rdots(cs.rarity) +
          '<button class="chip' + (cs.filters ? ' on' : '') + '" id="flt">⚙ Filtres' + (cs.kind !== 'all' || cs.missing || cs.sort !== 'num' || cs.rarity > 5 ? ' <span class="badge" style="position:static;background:var(--acc);color:#fff">!</span>' : '') + '</button>' +
          '<button class="ibtn" id="rec" title="Recycler les doublons" style="width:44px;height:44px">♻</button>' + seg + '</div>' +
          (cs.filters ? '<div class="panel tight toolbar" style="margin-top:-4px">' +
            '<select id="kind"><option value="all">Tout</option><option value="film">Films</option><option value="a">Acteurs & actrices</option><option value="d">Réalisation</option><option value="w">Scénario</option><option value="m">Musique</option></select>' +
            '<select id="sort"><option value="num">Popularité</option><option value="rarity">Rareté</option><option value="name">Nom</option><option value="year">Année</option><option value="recent">Obtention récente</option><option value="count">Exemplaires</option></select>' +
            '<label class="chip"><input type="checkbox" id="miss"' + (cs.missing ? ' checked' : '') + '> Afficher les manquantes</label>' +
            '<button class="chip' + (cs.rarity === 9 ? ' on' : '') + '" data-r="9">♻ Doublons</button><button class="chip' + (cs.rarity === 8 ? ' on' : '') + '" data-r="8">♥ Envies</button></div>' : '');
        if (cs.filters) {
          B.$('#kind', t).value = cs.kind; B.$('#sort', t).value = cs.sort;
          B.$('#kind', t).onchange = function (e) { cs.kind = e.target.value; cs.page = 1; body(); };
          B.$('#sort', t).onchange = function (e) { cs.sort = e.target.value; cs.page = 1; body(); };
          B.$('#miss', t).onchange = function (e) { cs.missing = e.target.checked; cs.page = 1; body(); };
        }
        B.$('#flt', t).onclick = function () { cs.filters = !cs.filters; tools(); };
        B.$('#rec', t).onclick = recycleDialog;
        B.$$('[data-r]', t).forEach(function (b) { b.onclick = function () { var r = +b.dataset.r; cs.rarity = cs.rarity === r && r > 5 ? -1 : r; cs.page = 1; tools(); body(); }; });
      }
      var q = B.$('#q', t), timer;
      q.oninput = function () { clearTimeout(timer); timer = setTimeout(function () { cs.q = q.value; cs.page = 1; body(); }, 180); };
      B.$$('.seg [data-t]', t).forEach(function (b) { b.onclick = function () { cs.tab = b.dataset.t; cs.page = 1; cs.q = ''; tools(); body(); }; });
    }
    function recycleDialog() {
      var m = B.modal('<h3 class="h3">Recycler les doublons</h3><p class="mut">Les doublons deviennent du pop-corn. Tu gardes toujours un exemplaire de chaque carte, et les cartes verrouillées ne sont pas touchées.</p>' +
        '<div class="row" style="margin:12px 0">Jusqu’à la rareté <select id="maxr">' + Cat.RARITIES.map(function (R, i) { return '<option value="' + i + '"' + (i === 3 ? ' selected' : '') + '>' + R.name + '</option>'; }).join('') + '</select></div>' +
        '<p id="recPrev"></p><div class="row end"><button class="btn" id="recGo">Recycler</button></div>');
      function prev() {
        var mr = +B.$('#maxr', m.el).value, n = 0, v = 0;
        Object.keys(S.data.cards).forEach(function (id) {
          var c = Cat.byId[id]; if (!c || c.rarity > mr || S.data.locked[id]) return;
          var x = S.data.cards[id] - 1; if (x > 0) { n += x; v += x * Cat.RARITIES[c.rarity].recycle; }
        });
        B.$('#recPrev', m.el).innerHTML = '<b>' + B.fmt(n) + '</b> doublons → <b style="color:var(--gold)">' + B.fmt(v) + ' 🍿</b>';
      }
      B.$('#maxr', m.el).onchange = prev; prev();
      B.$('#recGo', m.el).onclick = function () {
        var r = S.recycleAll(+B.$('#maxr', m.el).value);
        m.close();
        B.toast(r.n ? B.fmt(r.n) + ' doublons recyclés · +' + B.fmt(r.total) + ' 🍿' : 'Aucun doublon à recycler', r.n ? 'good' : '');
        render();
      };
    }
    function filtered() {
      var d = S.data, q = B.norm(cs.q), src;
      if (cs.rarity === 8) src = d.wishlist.map(function (id) { return Cat.byId[id]; }).filter(Boolean);
      else if (cs.missing || q) src = Cat.cards;
      else src = Object.keys(d.cards).map(function (id) { return Cat.byId[id]; }).filter(Boolean);
      var list = src.filter(function (c) {
        if (!cs.missing && cs.rarity !== 8 && !d.cards[c.id]) return false;
        if (cs.rarity >= 0 && cs.rarity <= 5 && c.rarity !== cs.rarity) return false;
        if (cs.rarity === 9 && (d.cards[c.id] || 0) < 2) return false;
        if (cs.kind === 'film' && c.kind !== 'film') return false;
        if (/^[adwm]$/.test(cs.kind) && (c.kind !== 'person' || c.role !== cs.kind)) return false;
        if (q && c.search.indexOf(q) < 0) return false;
        return true;
      });
      var s = cs.sort;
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
      if (cs.tab === 'albums') {
        var q = B.norm(cs.q);
        var al = Cat.albums.filter(function (a) { return (cs.albumType === 'all' || a.type === cs.albumType) && (!q || B.norm(a.name).indexOf(q) >= 0); });
        var withP = al.map(function (a) { return { a: a, n: a.cards.filter(function (id) { return S.owned(id); }).length }; });
        withP.sort(function (x, y) { return (y.n > 0) - (x.n > 0) || (y.n / y.a.cards.length) - (x.n / x.a.cards.length) || y.a.score - x.a.score; });
        var shown = withP.slice(0, cs.page * 60);
        b.innerHTML = '<div class="count-line">' + B.fmt(al.length) + ' albums</div>' + (shown.length ? '<div class="games">' + shown.map(function (x) {
          var a = x.a, tot = a.cards.length, done = x.n >= tot;
          var lbl = { saga: 'SAGA', real: 'FILMOGRAPHIE', casting: 'CASTING' }[a.type];
          return '<a class="album" href="#/album/' + a.id + '"><div class="stack">' + a.cards.slice(0, 6).map(function (id) { var c = Cat.byId[id]; return c ? B.cardHTML(c, { owned: S.owned(id) }) : ''; }).join('') + '</div>' +
            '<span class="kicker">' + lbl + (done ? ' · ✓ COMPLET' : '') + '</span><h3>' + B.esc(a.name) + '</h3>' +
            '<div class="bar"><i style="width:' + (x.n / tot * 100) + '%"></i></div><span class="mono sm mut">' + x.n + ' / ' + tot + '</span></a>';
        }).join('') + '</div>' : '<div class="empty">Aucun album.</div>');
        more.classList.toggle('hidden', withP.length <= cs.page * 60);
        more.onclick = function () { cs.page++; body(); };
        return;
      }
      var list = filtered(), d = S.data;
      if (!list.length) {
        b.innerHTML = '<div class="empty">' + (S.uniqueCount() ? 'Aucune carte ne correspond à ces filtres.' : 'Ta collection est vide : <a class="link-acc" href="#/">ouvre ton premier booster</a> !') + '</div>';
        more.classList.add('hidden'); return;
      }
      b.innerHTML = '<div class="count-line">' + B.fmt(list.length) + ' carte' + (list.length > 1 ? 's' : '') + '</div><div class="cards" style="--cw:150px">' +
        list.slice(0, cs.page * PER).map(function (c) {
          var own = !!d.cards[c.id];
          return '<div class="cell">' + B.cardHTML(c, { owned: own, count: d.cards[c.id], link: true, fresh: d.fresh[c.id], eveil: d.eveil[c.id] > 0 }) +
            (own ? '<button class="btn ghost sm" data-sell="' + c.id + '">Vendre</button>' : '') + '</div>';
        }).join('') + '</div>';
      B.$$('[data-sell]', b).forEach(function (x) { x.onclick = function () { B.Market.sellDialog(Cat.byId[x.dataset.sell]); }; });
      more.classList.toggle('hidden', list.length <= cs.page * PER);
      more.onclick = function () { cs.page++; body(); };
    }
    render();
  };

  // ---------------------------------------------------------------- album
  B.views.album = function (el, params) {
    var a = Cat.albumById[params[0]];
    if (!a) return B.views.notfound(el);
    el.dataset.title = a.name;
    var n = a.cards.filter(function (id) { return S.owned(id); }).length;
    el.innerHTML = '<div class="crumbs"><a href="#/collection/albums">Albums</a><span>/</span>' + B.esc(a.name) + '</div>' +
      '<div class="kicker" style="margin-top:16px">' + { saga: 'SAGA', real: 'FILMOGRAPHIE', casting: 'CASTING' }[a.type] + '</div><h1 class="h1">' + B.esc(a.name) + '</h1>' +
      '<div class="row" style="margin:8px 0 24px"><div class="bar" style="width:260px"><i style="width:' + (n / a.cards.length * 100) + '%"></i></div><b class="mono">' + n + ' / ' + a.cards.length + '</b>' +
      (n >= a.cards.length ? '<span class="chip on">✓ Album complet</span>' : '') + '</div>' +
      '<div class="cards" style="--cw:150px">' + a.cards.map(function (id) {
        var c = Cat.byId[id]; if (!c) return '';
        return B.cardHTML(c, { owned: S.owned(id), count: S.count(id), link: true });
      }).join('') + '</div>';
  };

  // ---------------------------------------------------------------- wiki (index de toutes les cartes)
  var ws = { q: '', only: false, kind: 'all', page: 1 };
  B.views.wiki = function (el) {
    el.dataset.title = 'Wiki';
    var PER = 90;
    var unlocked = S.uniqueCount();
    el.innerHTML = '<div class="page-head"><div><div class="kicker">WIKI · ENCYCLOPÉDIE</div><div class="row" style="align-items:baseline"><h1 class="h1">Le wiki du cinéma</h1><span class="chip"><b class="mono">' + B.fmt(unlocked) + '</b>&nbsp;fiche' + (unlocked > 1 ? 's' : '') + ' débloquée' + (unlocked > 1 ? 's' : '') + ' sur ' + B.fmt(Cat.total) + '</span></div></div></div>' +
      '<div class="toolbar"><label class="search"><input type="search" id="q" placeholder="Film, personne…" value="' + B.esc(ws.q) + '"></label>' +
      '<div class="seg">' + [['all', 'Tout'], ['film', 'Films'], ['person', 'Personnes']].map(function (x) { return '<button class="alt ' + (ws.kind === x[0] ? 'on' : '') + '" data-k="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<label class="chip"><input type="checkbox" id="only"' + (ws.only ? ' checked' : '') + '> Fiches débloquées seulement</label></div>' +
      '<div id="wl"></div><div class="center" style="margin-top:18px"><button class="btn ghost hidden" id="more">Afficher plus</button></div>';
    function list() {
      var q = B.norm(ws.q), d = S.data;
      var src = ws.only ? Object.keys(d.cards).map(function (id) { return Cat.byId[id]; }).filter(Boolean).sort(function (a, b) { return a.num - b.num; }) : Cat.cards;
      var out = [], need = ws.page * PER + 1;
      for (var i = 0; i < src.length && out.length < need; i++) {
        var c = src[i];
        if (ws.kind !== 'all' && c.kind !== ws.kind) continue;
        if (q && c.search.indexOf(q) < 0) continue;
        out.push(c);
      }
      var more = out.length > ws.page * PER;
      out = out.slice(0, ws.page * PER);
      B.$('#wl', el).innerHTML = out.length ? '<div class="rows">' + out.map(function (c) {
        var own = !!d.cards[c.id];
        return B.cardRow(c, own ? '' : '🔒', { locked: !own });
      }).join('') + '</div>' : '<div class="empty">Rien trouvé.</div>';
      var mb = B.$('#more', el); mb.classList.toggle('hidden', !more); mb.onclick = function () { ws.page++; list(); };
    }
    var q = B.$('#q', el), t;
    q.oninput = function () { clearTimeout(t); t = setTimeout(function () { ws.q = q.value; ws.page = 1; list(); }, 180); };
    B.$('#only', el).onchange = function (e) { ws.only = e.target.checked; ws.page = 1; list(); };
    B.$$('[data-k]', el).forEach(function (b) { b.onclick = function () { ws.kind = b.dataset.k; ws.page = 1; B.$$('[data-k]', el).forEach(function (x) { x.classList.toggle('on', x === b); }); list(); }; });
    list();
  };

  // ---------------------------------------------------------------- fiche
  function personCell(pi) {
    var p = Cat.person(pi); if (!p) return '';
    if (p.card) return '<a href="#/fiche/' + p.id + '">' + B.esc(p.name) + '</a>' + (S.owned(p.id) ? ' <span class="sm" style="color:var(--ok)">✓</span>' : '');
    return '<span class="mut">' + B.esc(p.name) + '</span>';
  }
  function chart(series) {
    var w = 600, h = 150, pad = 8;
    var min = Math.min.apply(null, series), max = Math.max.apply(null, series);
    if (max === min) { max += 1; min -= 1; }
    var pts = series.map(function (v, i) { return [pad + i / (series.length - 1) * (w - 2 * pad), h - pad - (v - min) / (max - min) * (h - 2 * pad - 14)]; });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none"><path d="' + line + ' L' + (w - pad) + ' ' + h + ' L' + pad + ' ' + h + ' Z" fill="#ff4d2e18"/><path d="' + line + '" fill="none" stroke="#ff4d2e" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
  }

  B.views.fiche = function (el, params) {
    var c = Cat.byId[params[0]];
    if (!c) return B.views.notfound(el);
    el.dataset.title = c.name;
    var d = S.data, owned = S.owned(c.id), R = Cat.RARITIES[c.rarity];
    if (!d.viewed[c.id]) { d.viewed[c.id] = 1; d.counters.fiches++; B.emit('fiche', c); }
    if (d.fresh[c.id]) delete d.fresh[c.id];
    S.save();
    var chances = Cat.boosters.map(function (b) { return { b: b, p: Cat.cardChance(c, b) }; }).filter(function (x) { return x.p > 0; }).sort(function (a, b) { return b.p - a.p; });
    var best = chances[0];
    var M = B.Market, med = M.median(c), hist = M.history(c);
    var forSale = d.market.listings.filter(function (l) { return l.card === c.id; }).sort(function (a, b) { return a.price - b.price; });
    var parent = c.kind === 'film' ? (c.saga >= 0 ? Cat.raw.sagas[c.saga] : 'Films') : Cat.ROLES[c.role].plural;
    var heroImg = owned && B.Img.url(c, 'lg');
    var ns = 0; function num() { ns++; return String(ns).padStart(2, '0') + ' — '; }

    var hero = '<div class="fhero"' + (heroImg ? ' style="--hero-img:url(\'' + B.esc(heroImg) + '\')"' : '') + '><div class="wm">' + B.esc(c.alt || c.name) + '</div>' +
      '<div class="crumbs"><a href="#/wiki">Wiki</a><span>/</span><span>' + B.esc(parent) + '</span><span>/</span><span style="color:var(--fg)">' + B.esc(c.name) + '</span></div>' +
      '<div class="chips"><span class="tag fill" style="background:' + (c.kind === 'film' ? 'var(--raise)' : 'var(--raise)') + '">' + B.esc(c.kind === 'film' ? c.genreName : c.roleName) + '</span>' +
      '<span class="tag" style="border-color:' + R.color + ';color:' + R.color + '">' + R.name + '</span>' +
      '<span class="sm" style="font-weight:700">' + (owned ? 'Possédée ×' + S.count(c.id) : '<span class="mut">Non possédée</span>') + '</span>' +
      (d.eveil[c.id] ? '<span class="tag" style="border-color:#fff">Director’s Cut ×' + d.eveil[c.id] + '</span>' : '') + '</div>' +
      '<div class="name">' + B.esc(c.name) + '</div>' +
      '<div class="sub">' + (c.alt ? B.esc(c.alt) + ' · ' : '') + (c.year ? c.year + ' · ' : '') + '<span class="mono">' + B.numTxt(c) + '/' + B.fmt(Cat.total) + '</span></div></div>';

    var secs = [];
    var anchors = [];
    if (!owned) {
      secs.push('<div class="fsec"><div class="lock-box"><div class="h3">🔒 Fiche verrouillée</div><p class="mut" style="margin:0 0 12px">Obtiens la carte ' + B.esc(c.name) + ' dans un booster pour débloquer sa fiche complète : ' +
        (c.kind === 'film' ? 'affiche, casting, équipe, récompenses, box-office et saga.' : 'filmographie, récompenses et biographie.') + '</p>' +
        '<div class="sm"><span class="rname" style="--rc:' + R.color + '">' + R.name + '</span> · ' + (best ? B.pct(best.p) + ' de chance par booster « ' + B.esc(best.b.name) + ' »' : '') + '</div>' +
        '<div class="row" style="margin-top:14px">' + (best ? '<a class="btn" href="#/ouvrir/' + best.b.id + '">Ouvrir un booster</a>' : '') + '<button class="btn ghost" data-act="order">Placer un ordre d’achat</button></div></div></div>');
    } else if (c.kind === 'film') {
      anchors.push(['casting', 'Casting']); anchors.push(['technique', 'Fiche technique']);
      var crew = [];
      [['Réalisation', c.dir], ['Scénario', c.wri], ['Musique', c.mus]].forEach(function (x) { x[1].forEach(function (pi) { crew.push('<tr><td class="k">' + x[0] + '</td><td>' + personCell(pi) + '</td></tr>'); }); });
      secs.push('<div class="fsec" id="casting"><div class="kicker">' + num() + 'CASTING</div>' + (c.cast.length || crew.length ? '<table class="ftable"><tr><th>Rôle</th><th>Nom</th></tr>' + crew.join('') +
        c.cast.map(function (pi) { return '<tr><td class="k">Interprète</td><td>' + personCell(pi) + '</td></tr>'; }).join('') + '</table>' : '<p class="mut">Pas de casting connu dans Wikidata.</p>') + '</div>');
      secs.push('<div class="fsec" id="technique"><div class="kicker">' + num() + 'FICHE TECHNIQUE</div><table class="ftable">' +
        '<tr><td class="k">Année</td><td>' + (c.year || '—') + '</td></tr>' +
        '<tr><td class="k">Durée</td><td>' + (c.dur ? Math.floor(c.dur / 60) + ' h ' + String(c.dur % 60).padStart(2, '0') : '—') + '</td></tr>' +
        '<tr><td class="k">Genres</td><td>' + c.genres.map(function (g) { return B.esc(Cat.raw.genres[g]); }).join(', ') + '</td></tr>' +
        '<tr><td class="k">Pays</td><td>' + (c.countries.map(function (x) { return B.esc(Cat.raw.countries[x]); }).join(', ') || '—') + '</td></tr>' +
        (c.saga >= 0 ? '<tr><td class="k">Saga</td><td>' + B.esc(Cat.raw.sagas[c.saga]) + '</td></tr>' : '') +
        '<tr><td class="k">Box-office</td><td>' + B.money(c.bo) + '</td></tr>' +
        '<tr><td class="k">Récompenses</td><td>' + c.aw + ' prix · ' + c.no + ' nominations</td></tr>' +
        '<tr><td class="k">Liens</td><td><a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/Special:GoToLinkedPage/frwiki/' + c.q + '">Wikipédia</a> · <a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/' + c.q + '">Wikidata</a>' + (c.tmdb ? ' · <a target="_blank" rel="noopener" href="https://www.themoviedb.org/movie/' + c.tmdb + '">TMDB</a>' : '') + '</td></tr></table></div>');
    } else {
      anchors.push(['filmo', 'Filmographie']);
      var fl = Cat.filmsOf(c);
      var roleTxt = { d: 'Réalisation', w: 'Scénario', m: 'Musique', a: 'Interprète' };
      secs.push('<div class="fsec" id="bio"><div class="kicker">' + num() + 'BIOGRAPHIE</div><p style="margin:0 0 12px;font-size:16px">' + B.esc(c.desc || '') + '</p><table class="ftable">' +
        '<tr><td class="k">Métier</td><td>' + B.esc(c.roleName) + '</td></tr><tr><td class="k">Naissance</td><td>' + (c.birth || '—') + (c.death ? ' · décès ' + c.death : '') + '</td></tr>' +
        (c.country >= 0 ? '<tr><td class="k">Pays</td><td>' + B.esc(Cat.raw.countries[c.country]) + '</td></tr>' : '') +
        '<tr><td class="k">Genre fétiche</td><td>' + B.esc(c.genreName) + '</td></tr><tr><td class="k">Récompenses</td><td>' + c.aw + ' prix · ' + c.no + ' nominations</td></tr>' +
        '<tr><td class="k">Liens</td><td><a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/Special:GoToLinkedPage/frwiki/' + c.q + '">Wikipédia</a> · <a target="_blank" rel="noopener" href="https://www.wikidata.org/wiki/' + c.q + '">Wikidata</a></td></tr></table></div>');
      secs.push('<div class="fsec" id="filmo"><div class="kicker">' + num() + 'FILMOGRAPHIE · ' + fl.length + ' FILMS</div><table class="ftable"><tr><th>Année</th><th>Film</th><th>Rôle</th></tr>' +
        fl.slice(0, 120).map(function (x) { return '<tr><td class="k">' + (x.film.year || '—') + '</td><td><a href="#/fiche/' + x.film.id + '">' + B.esc(x.film.name) + '</a>' + (S.owned(x.film.id) ? ' <span class="sm" style="color:var(--ok)">✓</span>' : '') + '</td><td class="mut">' + x.roles.map(function (r) { return roleTxt[r]; }).join(', ') + '</td></tr>'; }).join('') + '</table></div>');
    }
    anchors.push(['marche', 'Marché']); anchors.push(['stats', 'Stats']); anchors.push(['univers', 'Même univers']);
    var med7 = hist.slice(-7), med30 = hist;
    function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor(s.length / 2)]; }
    secs.push('<div class="fsec" id="marche"><div class="kicker">MARCHÉ</div><h3 class="h3">Cote de la carte</h3><div class="mstats"><div><span>Médiane 7 j</span><b>' + median(med7) + ' 🍿</b></div><div><span>Médiane 30 j</span><b>' + median(med30) + ' 🍿</b></div><div><span>En vente</span><b>' + forSale.length + '</b></div></div>' +
      '<div class="panel tight">' + chart(hist) + '<div class="row between sm mut mono"><span>il y a 30 j</span><span>méd. ' + med + '</span><span>aujourd’hui</span></div></div>' +
      (forSale.length ? '<div class="row" style="margin-top:10px"><a class="link-acc" href="#/marche">Voir ' + (forSale.length > 1 ? 'les ' + forSale.length + ' annonces' : 'l’annonce') + '</a></div>' : '') + '</div>');
    var st = c.stats;
    secs.push('<div class="fsec" id="stats"><div class="kicker">STATS DE COMBAT · TYPE ' + B.esc((c.kind === 'film' ? c.genreName : c.roleName).toUpperCase()) + '</div>' +
      '<div class="statgrid"><div><b>' + st.pv + '</b><span>PV</span></div><div><b>' + st.atq + '</b><span>Attaque</span></div><div><b>' + st.def + '</b><span>Défense</span></div><div><b>' + st.vit + '</b><span>Vitesse</span></div></div>' +
      '<p class="sm mut">Puissance ' + st.puissance + '. Calculées depuis les vraies données (popularité, prix, durée, box-office, carrière) puis multipliées par la rareté.</p></div>');
    var same = [];
    if (c.kind === 'film') {
      if (c.saga >= 0) same = Cat.films.filter(function (f) { return f.saga === c.saga && f !== c; });
      c.dir.concat(c.cast).forEach(function (pi) { var p = Cat.person(pi); if (p && p.card && same.indexOf(p) < 0) same.push(p); });
    } else same = Cat.filmsOf(c).map(function (x) { return x.film; });
    same = same.slice(0, 12);
    if (same.length) secs.push('<div class="fsec" id="univers"><div class="kicker">MÊME UNIVERS</div><h3 class="h3">' + (c.kind === 'film' ? 'Autour de ' : 'Les films de ') + B.esc(c.name) + '</h3><div class="cards" style="--cw:120px">' +
      same.map(function (x) { var o = S.owned(x.id); return B.cardHTML(x, { owned: o, link: true, hideName: !o }); }).join('') + '</div></div>');

    var side = '<div class="side"><div class="panel">' + B.cardHTML(c, { owned: owned, eveil: d.eveil[c.id] > 0, lg: true, locked: !owned }) +
      '<div style="margin-top:12px"><div class="row between"><span class="rname" style="--rc:' + R.color + '">' + R.name + ' · ' + (owned ? 'possédée ×' + S.count(c.id) : 'non possédée') + '</span><span class="mono sm">' + (best ? B.pct(best.p) + ' / booster' : '') + '</span></div>' +
      '<div class="row between sm" style="margin-top:6px"><span>Médiane <b class="mono">' + med + ' 🍿</b></span><span class="mut">' + (forSale.length ? forSale.length + ' en vente dès ' + forSale[0].price + ' 🍿' : 'aucune annonce') + '</span></div></div>' +
      '<div style="display:grid;gap:8px;margin-top:14px">' +
      (owned ? '<button class="btn" data-act="sell">Mettre en vente</button>' : (best ? '<a class="btn" href="#/ouvrir/' + best.b.id + '">Ouvrir « ' + B.esc(best.b.name) + ' »</a>' : '')) +
      '<div class="row" style="gap:8px"><button class="btn ghost grow" data-act="order">Ordre d’achat</button>' + (owned ? '<button class="btn ghost grow" data-act="lock">' + (d.locked[c.id] ? '🔓 Déverrouiller' : '🔒 Verrouiller') + '</button>' : '') + '</div>' +
      '<button class="btn ghost" data-act="wish">' + (d.wishlist.indexOf(c.id) >= 0 ? '♥ Dans mes envies' : '♡ Ajouter à mes envies') + '</button>' +
      (S.count(c.id) > 1 ? '<button class="btn ghost" data-act="rec">Recycler 1 doublon (+' + R.recycle + ' 🍿)</button>' : '') + '</div></div>' +
      '<div class="panel"><dl class="kv">' + (c.alt ? '<dt>Titre original</dt><dd>' + B.esc(c.alt) + '</dd>' : '') +
      '<dt>Univers</dt><dd>' + B.esc(parent) + '</dd><dt>Rang popularité</dt><dd class="mono">#' + B.fmt(c.kindRank) + '</dd><dt>Wikipédias</dt><dd class="mono">' + c.sl + '</dd>' +
      (c.kind === 'film' ? '<dt>Réalisation</dt><dd>' + (c.dir.map(function (pi) { var p = Cat.person(pi); return p ? B.esc(p.name) : ''; }).filter(Boolean).slice(0, 2).join(', ') || '—') + '</dd>' : '<dt>Genre</dt><dd>' + (c.g === 2 ? 'Femme' : c.g === 1 ? 'Homme' : '—') + '</dd>') +
      '</dl></div>' +
      '<div class="panel"><div class="kicker" style="color:var(--mut);margin-bottom:6px">CHANCE PAR BOOSTER</div><div class="chance-list">' +
      (chances.length ? chances.slice(0, 12).map(function (x) { return '<a href="#/booster/' + x.b.id + '">' + B.esc(x.b.name) + '</a><b>' + B.pct(x.p) + '</b>'; }).join('') : '<span class="mut">Aucun booster actuel.</span><span></span>') + '</div>' +
      (owned && d.firstSeen[c.id] ? '<p class="sm mut" style="margin:10px 0 0">Carte obtenue le ' + new Date(d.firstSeen[c.id]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + '</p>' : '') + '</div></div>';

    el.innerHTML = hero + '<div class="fiche"><div><div class="anchors">' + anchors.map(function (a) { return '<a href="javascript:void 0" data-go="' + a[0] + '">' + a[1] + '</a>'; }).join('') + '</div>' + secs.join('') + '</div>' + side + '</div>';
    B.$$('[data-go]', el).forEach(function (a) { a.onclick = function () { var t = document.getElementById(a.dataset.go); if (t) t.scrollIntoView({ behavior: 'smooth' }); }; });
    B.$$('[data-act]', el).forEach(function (b) {
      b.onclick = function () {
        var act = b.dataset.act;
        if (act === 'sell') B.Market.sellDialog(c);
        if (act === 'order') B.Market.orderDialog(c);
        if (act === 'wish') { var on = S.toggleWish(c.id); B.toast(on ? 'Ajoutée à tes envies' : 'Retirée de tes envies'); B.route(); }
        if (act === 'lock') { if (d.locked[c.id]) delete d.locked[c.id]; else d.locked[c.id] = 1; S.save(); B.route(); }
        if (act === 'rec') { var v = S.recycle(c.id, 1); if (v) B.toast('+' + v + ' 🍿', 'good'); B.route(); }
      };
    });
  };
})(window.Pellicule = window.Pellicule || {});
