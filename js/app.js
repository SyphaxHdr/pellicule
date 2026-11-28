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
    [/^ouvrir\/([\w-]+)$/, 'open'],
    [/^booster\/([\w-]+)$/, 'boosterList'],
    [/^collection(?:\/(albums|cartes))?$/, 'collection'],
    [/^album\/([\w-]+)$/, 'album'],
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
    B.$$('.nav a, .bottom-nav a').forEach(function (a) {
      var target = a.getAttribute('href').replace(/^#\/?/, '');
      var key = view === 'home' || view === 'open' || view === 'boosterList' ? '' :
        view === 'fiche' || view === 'album' ? 'collection' :
        view === 'game' ? 'jouer' : h.split('/')[0];
      a.classList.toggle('on', target === key);
    });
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
  B.refreshHeader = function () {
    if (!S.data) return;
    S.tickStock();
    var d = S.data;
    var w = document.getElementById('wallet');
    if (!w) return;
    w.innerHTML =
      '<a class="pill" href="#/" title="Boosters gratuits">🎬 <b>' + d.stock.n + '/' + S.FREE_MAX + '</b></a>' +
      '<a class="pill" href="#/marche" title="Pop-corn">🍿 <b>' + B.fmt(d.popcorn) + '</b></a>' +
      '<a class="pill" href="#/jouer" title="Tickets d’arcade">🎟 <b>' + B.fmt(d.tickets) + '</b></a>';
    var n = B.Missions ? B.Missions.claimableCount() : 0;
    B.$$('[data-badge=missions]').forEach(function (b) { b.textContent = n; b.classList.toggle('hidden', !n); });
  };
  B.on('wallet', B.refreshHeader);

  function shell() {
    document.body.insertAdjacentHTML('afterbegin',
      '<header class="top">' +
      '<a class="logo" href="#/"><span class="reel-ico"></span>PELLICULE</a>' +
      '<nav class="nav">' +
      '<a href="#/">Boosters</a><a href="#/collection">Collection</a><a href="#/marche">Marché</a><a href="#/jouer">Jouer</a>' +
      '<a href="#/missions">Missions<span class="badge hidden" data-badge="missions"></span></a></nav>' +
      '<div class="wallet" id="wallet"></div>' +
      '<button class="menu-btn" id="menuBtn" aria-label="Menu">☰</button>' +
      '</header>' +
      '<main id="main"></main>' +
      '<footer class="foot">Pellicule — jeu de cartes de cinéma fait maison. Données : <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a> (CC0). ' +
      '<br><a href="#/raretes">Raretés</a>·<a href="#/infos">Règles & infos</a>·<a href="#/catalogue">Catalogue</a>·<a href="#/profil">Profil</a></footer>' +
      '<nav class="bottom-nav"><a href="#/"><span class="i">🎬</span>Boosters</a><a href="#/collection"><span class="i">🗂</span>Collection</a>' +
      '<a href="#/marche"><span class="i">⚖</span>Marché</a><a href="#/jouer"><span class="i">🎮</span>Jouer</a>' +
      '<a href="#/missions"><span class="i">✔</span>Missions<span class="badge hidden" data-badge="missions"></span></a></nav>' +
      '<div id="toasts"></div>');
    var btn = document.getElementById('menuBtn');
    btn.onclick = function (e) {
      e.stopPropagation();
      var m = document.getElementById('menu');
      if (m) { m.remove(); return; }
      document.body.insertAdjacentHTML('beforeend', '<div class="menu" id="menu">' +
        '<a href="#/profil">👤 Profil & classement</a><a href="#/missions">✔ Missions & succès</a><a href="#/renaissance">♻ Renaissance</a><hr>' +
        '<a href="#/raretes">◆ Raretés et taux</a><a href="#/infos">ℹ Règles & infos</a><a href="#/catalogue">🗄 Catalogue de films</a></div>');
    };
    document.addEventListener('click', function () { var m = document.getElementById('menu'); if (m) m.remove(); });
  }

  // ---------------------------------------------------------------- démarrage
  B.start = function (raw) {
    if (raw) Cat.load(raw);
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
    setInterval(function () { B.refreshHeader(); if (B.Market && Cat.ready) B.Market.tick(true); }, 15000);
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
