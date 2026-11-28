/* Pellicule — démarrage, chargement du catalogue, routeur et en-tête */
(function (B) {
  'use strict';
  var S = B.State, Cat = B.Cat;
  B.views = B.views || {};

  // ---------------------------------------------------------------- IndexedDB (catalogue construit dans le navigateur)
  var DB_NAME = 'pellicule', STORE = 'kv';
  function idb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('IndexedDB indisponible'));
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  B.idbGet = function (key) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var r = db.transaction(STORE).objectStore(STORE).get(key);
        r.onsuccess = function () { resolve(r.result); }; r.onerror = function () { reject(r.error); };
      });
    });
  };
  B.idbSet = function (key, val) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(val, key);
        tx.oncomplete = function () { resolve(); }; tx.onerror = function () { reject(tx.error); };
      });
    });
  };
  B.idbDel = function (key) {
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).delete(key); tx.oncomplete = resolve; tx.onerror = resolve;
      });
    });
  };

  function bundled() {
    if (window.PELLICULE_CATALOG_JSON) {
      try { return JSON.parse(window.PELLICULE_CATALOG_JSON); } catch (e) { console.error(e); }
    }
    return window.PELLICULE_CATALOG || null;
  }

  B.catalogSource = null;
  function loadCatalog() {
    var pref = localStorage.getItem('pellicule.catalog.source'); // 'local' | 'bundled'
    var bun = bundled();
    var tryLocal = B.idbGet('catalog').catch(function () { return null; });
    return tryLocal.then(function (local) {
      if (local && (pref === 'local' || !bun)) { B.catalogSource = 'local'; return local; }
      if (bun) { B.catalogSource = 'bundled'; return bun; }
      return null;
    });
  }

  // ---------------------------------------------------------------- routeur
  var leaveFns = [];
  B.onLeave = function (fn) { leaveFns.push(fn); };
  B.every = function (ms, fn) { var t = setInterval(fn, ms); B.onLeave(function () { clearInterval(t); }); return t; };

  var routes = [
    [/^$/, 'home'], [/^boosters$/, 'home'],
    [/^ouvrir\/([\w-]+)(?:\/(jour))?$/, 'open'],
    [/^booster\/([\w-]+)$/, 'boosterList'],
    [/^collection(?:\/(albums|cartes))?$/, 'collection'],
    [/^album\/([\w-]+)$/, 'album'],
    [/^wiki$/, 'wiki'],
    [/^fiche\/([fp]\d+)$/, 'fiche'],
    [/^marche(?:\/(\w+))?$/, 'market'],
    [/^missions$/, 'missions'],
    [/^jouer$/, 'games'],
    [/^jouer\/([\w-]+)$/, 'game'],
    [/^profil$/, 'profile'],
    [/^classement$/, 'profile'],
    [/^renaissance$/, 'renaissance'],
    [/^raretes$/, 'rarities'],
    [/^infos$/, 'infos'],
    [/^reglages$/, 'settings'],
    [/^catalogue$/, 'setup']
  ];


  function route() {
    leaveFns.forEach(function (f) { try { f(); } catch (e) { } });
    leaveFns = [];
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    var main = document.getElementById('main');
    if (!Cat.ready && h !== 'catalogue') { B.views.setup(main, []); return; }
    var view = 'notfound', params = [];
    for (var i = 0; i < routes.length; i++) {
      var m = routes[i][0].exec(h);
      if (m) { view = routes[i][1]; params = m.slice(1); break; }
    }
    var key = view === 'home' || view === 'open' || view === 'boosterList' ? '' :
      view === 'fiche' ? 'wiki' : view === 'album' ? 'collection' :
      view === 'game' ? 'jouer' : view === 'profile' ? 'profil' : h.split('/')[0];
    B.activeKey = key;
    B.$$('.nav a, .bottom-nav a').forEach(function (a) {
      a.classList.toggle('on', a.getAttribute('href').replace(/^#\/?/, '') === key);
    });
    closeDrawer();
    main.innerHTML = '';
    window.scrollTo(0, 0);
    var fn = B.views[view] || B.views.notfound;
    try { fn(main, params); } catch (e) { console.error(e); main.innerHTML = '<div class="empty">Oups, cette page a planté : ' + B.esc(e.message) + '</div>'; }
    document.title = (main.dataset.title ? main.dataset.title + ' · ' : '') + 'Pellicule';
  }
  B.route = route;
  B.views.notfound = function (el) {
    el.innerHTML = '<div class="empty"><div class="h2">Coupez !</div>Cette page n’existe pas. <a href="#/">Retour aux boosters</a></div>';
  };

  // ---------------------------------------------------------------- en-tête
  var ICON = {
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    reel: '<svg viewBox="0 0 24 24" fill="#2a0d07"><circle cx="12" cy="6.2" r="2.6"/><circle cx="17.8" cy="12" r="2.6"/><circle cx="12" cy="17.8" r="2.6"/><circle cx="6.2" cy="12" r="2.6"/><circle cx="12" cy="12" r="1.4"/></svg>'
  };
  B.ICON = ICON;
  var TILES = [
    ['', '▣', 'Boosters'], ['collection', '❖', 'Collection'], ['marche', '⚖', 'Marché'], ['jouer', '◈', 'Jouer'],
    ['renaissance', '♻', 'Renaissance'], ['missions', '✔', 'Missions'], ['wiki', '☰', 'Wiki'], ['profil', '♛', 'Classement'],
    ['raretes', '◆', 'Raretés'], ['infos', 'ℹ', 'Règles & infos'], ['reglages', '⚙', 'Réglages'], ['catalogue', '⛁', 'Catalogue']
  ];

  B.refreshHeader = function () {
    if (!S.data) return;
    S.tickStock();
    var d = S.data;
    var w = document.getElementById('wallet');
    if (!w) return;
    var frac = d.stock.n >= S.FREE_MAX ? 1 : 1 - S.nextFreeIn() / S.FREE_EVERY;
    var C = 2 * Math.PI * 13;
    w.innerHTML = '<span class="ring" title="Boosters gratuits : ' + d.stock.n + '/' + S.FREE_MAX + (d.stock.n < S.FREE_MAX ? ' · prochain dans ' + B.duration(S.nextFreeIn()) : '') + '">' +
      '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="none" stroke="#ff4d2e33" stroke-width="2.5" stroke-dasharray="3 2.1"/>' +
      '<circle cx="16" cy="16" r="13" fill="none" stroke="#ff4d2e" stroke-width="2.5" stroke-dasharray="' + (C * frac).toFixed(1) + ' ' + C.toFixed(1) + '"/></svg>' + d.stock.n + '</span>' +
      '<span class="sep"></span><a class="cur" href="#/marche" title="Pop-corn">' + B.fmt(d.popcorn) + ' <span>🍿</span></a>' +
      '<span class="sep"></span><a class="cur" href="#/jouer" title="Tickets d’arcade">' + B.fmt(d.tickets) + ' <span>🎟</span></a>';
    var n = B.Missions && Cat.ready ? B.Missions.claimableCount() : 0;
    B.$$('[data-badge=missions]').forEach(function (b) { b.textContent = n; b.classList.toggle('hidden', !n); });
    var dot = document.getElementById('menuDot'); if (dot) dot.classList.toggle('hidden', !n);
    var unread = (d.market.history || []).filter(function (x) { return x.t > (d.notifSeen || 0); }).length;
    var bd = document.getElementById('bellDot'); if (bd) bd.classList.toggle('hidden', !unread);
  };
  B.on('wallet', B.refreshHeader);

  function closeDrawer() {
    var dr = document.getElementById('drawer'); if (dr) dr.remove();
    var mb = document.getElementById('menuBtn'); if (mb) mb.innerHTML = ICON.menu + '<span class="dot hidden" id="menuDot"></span>';
    document.body.style.overflow = '';
    B.refreshHeader();
  }
  B.closeDrawer = closeDrawer;
  function openDrawer() {
    var d = S.data;
    var n = B.Missions && Cat.ready ? B.Missions.claimableCount() : 0;
    var html = '<div class="drawer" id="drawer"><div class="inner">' +
      '<div class="who"><div class="row"><span class="av">' + B.esc(B.initials(d.pseudo || 'Spectateur')) + '</span><div class="grow"><div style="font-family:var(--disp);font-weight:700;font-size:18px">' + B.esc(d.pseudo || 'Spectateur anonyme') + '</div><div class="mut sm">Partie locale · ' + B.esc(B.titleOf ? B.titleOf(d.ren.renommee) : '') + '</div></div></div>' +
      '<div><div class="sm mut" style="margin-bottom:6px">Pseudo</div><div class="row"><input type="text" id="dPseudo" class="grow" maxlength="20" placeholder="Ton pseudo" value="' + B.esc(d.pseudo) + '"><button class="btn ghost" id="dOk">OK</button></div><div class="sm dim" style="margin-top:6px">3 à 20 caractères : lettres, chiffres, _ et -</div></div>' +
      '<div class="stats3"><div><div class="sm mut">Pop-corn</div><b class="mono" style="color:var(--gold)">' + B.fmt(d.popcorn) + '</b></div><div><div class="sm mut">Cartes</div><b class="mono">' + B.fmt(S.uniqueCount()) + '</b></div><div><div class="sm mut">Pitié M</div><b class="mono">' + d.opened.sincePity + '/250</b></div></div></div>' +
      '<div class="tiles">' + TILES.map(function (t) {
        return '<a class="tile' + (B.activeKey === t[0] ? ' on' : '') + '" href="#/' + t[0] + '"><span class="g">' + t[1] + '</span>' + t[2] + (t[0] === 'missions' && n ? '<span class="badge">' + n + '</span>' : '') + '</a>';
      }).join('') + '</div>' +
      '<div class="panel tight row between"><a href="#/profil" style="font-weight:700">♛ Mon profil</a><span class="row"><button class="btn ghost sm" id="dExp">Exporter ma partie</button></span></div>' +
      '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    document.body.style.overflow = 'hidden';
    var mb = document.getElementById('menuBtn'); mb.innerHTML = ICON.close;
    B.$('#dOk').onclick = function () {
      var v = B.$('#dPseudo').value.trim();
      if (!/^[\w-]{3,20}$/.test(v)) return B.toast('3 à 20 caractères : lettres, chiffres, _ et -', 'bad');
      d.pseudo = v; d.pseudoSet = true; S.save(); B.toast('Pseudo enregistré', 'good'); closeDrawer(); openDrawer();
    };
    B.$('#dExp').onclick = function () { B.exportSave(); };
  }
  B.exportSave = function () {
    var blob = new Blob([S.export()], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pellicule-sauvegarde-' + B.today() + '.json'; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  };
  function toggleNotif() {
    var ex = document.getElementById('notif'); if (ex) { ex.remove(); return; }
    var d = S.data, hist = (d.market.history || []).slice(0, 30), feed = d.feed.slice(0, 10);
    var items = hist.map(function (h) { return { t: h.t, txt: B.esc(h.text) }; }).concat(feed.map(function (f) {
      var c = Cat.byId[f.id]; return c ? { t: f.t, txt: 'Tu as tiré <b>' + B.esc(c.name) + '</b> (' + Cat.RARITIES[c.rarity].name + ')' } : null;
    }).filter(Boolean)).sort(function (a, b) { return b.t - a.t; }).slice(0, 30);
    var el = B.h('<div class="notif" id="notif">' + (items.length ? items.map(function (it) {
      return '<div class="it">' + it.txt + '<div class="when">' + B.ago(it.t) + '</div></div>';
    }).join('') : '<div class="it mut">Aucune notification pour l’instant.</div>') + '</div>');
    document.querySelector('.top').appendChild(el);
    d.notifSeen = Date.now(); S.save(); B.refreshHeader();
  }

  function shell() {
    document.body.insertAdjacentHTML('afterbegin',
      '<header class="top">' +
      '<a class="logo" href="#/"><span class="mark">' + ICON.reel + '</span><span class="word">PELLICULE</span></a>' +
      '<nav class="nav"><a href="#/">Boosters</a><a href="#/collection">Collection</a><a href="#/marche">Marché</a><a href="#/jouer">Jouer</a><a href="#/wiki">Wiki</a></nav>' +
      '<div class="right"><div class="wallet" id="wallet"></div>' +
      '<button class="ibtn" id="bellBtn" aria-label="Notifications">' + ICON.bell + '<span class="dot hidden" id="bellDot"></span></button>' +
      '<button class="ibtn" id="menuBtn" aria-label="Ouvrir le menu">' + ICON.menu + '<span class="dot hidden" id="menuDot"></span></button></div>' +
      '</header>' +
      '<main id="main"></main>' +
      '<footer class="foot"><div class="brandline"><b>PELLICULE</b> · Projet fan non officiel. Données <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a> (CC0), affiches <a href="https://www.themoviedb.org" target="_blank" rel="noopener">TMDB</a> et <a href="https://commons.wikimedia.org" target="_blank" rel="noopener">Wikimedia Commons</a>. Les films appartiennent à leurs ayants droit.</div>' +
      '<nav><a href="https://github.com/SyphaxHdr/pellicule" target="_blank" rel="noopener">GitHub</a><a href="#/raretes">Raretés</a><a href="#/infos">Règles</a><a href="#/wiki">Wiki</a><a href="#/profil">Classement</a><a href="https://github.com/SyphaxHdr/pellicule/issues" target="_blank" rel="noopener">Avis et bugs</a><a href="#/reglages">Réglages</a><a href="#/catalogue">Catalogue</a></nav></footer>' +
      '<nav class="bottom-nav"><a href="#/"><span class="i">▣</span>Accueil</a><a href="#/collection"><span class="i">❖</span>Collection</a>' +
      '<a href="#/marche"><span class="i">⚖</span>Marché</a><a href="#/jouer"><span class="i">◈</span>Jouer</a>' +
      '<a href="#/missions"><span class="i">✔</span>Missions<span class="badge hidden" data-badge="missions"></span></a></nav>' +
      '<div id="toasts"></div>');
    document.getElementById('menuBtn').onclick = function (e) {
      e.stopPropagation();
      if (document.getElementById('drawer')) closeDrawer(); else openDrawer();
    };
    document.getElementById('bellBtn').onclick = function (e) { e.stopPropagation(); toggleNotif(); };
    document.addEventListener('click', function (e) {
      var n = document.getElementById('notif'); if (n && !n.contains(e.target)) n.remove();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });
  }

  // ---------------------------------------------------------------- démarrage
  B.start = function (raw) {
    if (raw) Cat.load(raw);
    if (B.Img && !B.Img.ready) { B.Img.ready = true; B.Img.init(); }
    if (!S.data) S.load();
    if (B.Missions) B.Missions.onDay();
    if (B.Market) B.Market.tick();
    B.refreshHeader();
    route();
  };

  document.addEventListener('DOMContentLoaded', function () {
    var boot = document.getElementById('boot'); if (boot) boot.remove();
    shell();
    S.load();
    B.refreshHeader();
    window.addEventListener('hashchange', route);
    setInterval(function () { B.refreshHeader(); }, 5000);
    setInterval(function () { if (B.Market && Cat.ready) B.Market.tick(true); }, 15000);
    var main = document.getElementById('main');
    main.innerHTML = '<div class="empty">Chargement du catalogue…</div>';
    loadCatalog().then(function (raw) {
      if (raw) { B.start(raw); }
      else { B.views.setup(main, []); }
    }).catch(function (e) {
      console.error(e);
      B.views.setup(main, []);
    });
  });
})(window.Pellicule = window.Pellicule || {});
