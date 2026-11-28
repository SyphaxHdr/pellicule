/* Pellicule — sauvegarde locale du joueur (localStorage) */
(function (B) {
  'use strict';
  var KEY = 'pellicule.save.v1';
  var FREE_MAX = 10;
  var FREE_EVERY = 10 * 60 * 1000; // un booster gratuit toutes les 10 minutes

  function fresh() {
    return {
      v: 1,
      created: Date.now(),
      pseudo: '',
      pseudoSet: false,
      popcorn: 100,
      tickets: 0,
      stock: { n: FREE_MAX, last: Date.now() },
      opened: { total: 0, cycle: 0, sincePity: 0, sinceGolden: 0, golden: 0, divine: 0, legendPlus: 0 },
      cards: {},      // id -> nombre d'exemplaires
      eveil: {},      // id -> versions « Director's Cut »
      firstSeen: {},  // id -> date d'obtention
      fresh: {},      // id -> 1 tant que la carte n'a pas été regardée
      wishlist: [],
      locked: {},     // id -> 1 (protégée du recyclage de masse)
      viewed: {},     // fiches consultées
      counters: { recycled: 0, sold: 0, trades: 0, bids: 0, fiches: 0, albums: 0, games: 0, ticketsEarned: 0, review: 0 },
      missions: { streak: { count: 0, last: null, claimedDay: null, missed: 0, week: null }, daily: {}, weekly: {}, claimed: {} },
      dailyPack: null,
      market: { listings: [], auctions: [], mine: [], orders: [], gen: 0, history: [], redeemed: {} },
      games: { best: {}, daily: {} },
      boss: { week: null, hp: 0, max: 0, done: false, secret: false, contrib: 0 },
      ren: { level: 0, renommee: 0 },
      feed: [],
      settings: { anim: true, sound: false }
    };
  }

  var S = { data: null };

  S.load = function () {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    var base = fresh();
    if (!d) d = base;
    // complète les champs manquants (mises à jour)
    (function merge(dst, src) {
      Object.keys(src).forEach(function (k) {
        if (dst[k] === undefined) dst[k] = src[k];
        else if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && typeof dst[k] === 'object') merge(dst[k], src[k]);
      });
    })(d, base);
    S.data = d;
    S.tickStock();
    return d;
  };

  var saveTimer = null;
  S.save = function (now) {
    if (now) { clearTimeout(saveTimer); saveTimer = null; write(); return; }
    if (saveTimer) return;
    saveTimer = setTimeout(function () { saveTimer = null; write(); }, 250);
  };
  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(S.data)); }
    catch (e) { B.toast('Impossible d’enregistrer la partie (stockage plein ?)', 'bad'); }
  }
  window.addEventListener('beforeunload', function () { if (S.data) write(); });

  S.reset = function () { S.data = fresh(); write(); };
  S.export = function () { return JSON.stringify(S.data); };
  S.import = function (json) {
    var d = JSON.parse(json);
    if (!d || d.v !== 1 || typeof d.cards !== 'object') throw new Error('Fichier de sauvegarde invalide');
    localStorage.setItem(KEY, JSON.stringify(d));
    S.load();
  };

  // ---------------------------------------------------------------- boosters gratuits
  S.FREE_MAX = FREE_MAX; S.FREE_EVERY = FREE_EVERY;
  S.tickStock = function () {
    var st = S.data.stock, now = Date.now();
    if (st.n >= FREE_MAX) { st.last = now; return; }
    var gained = Math.floor((now - st.last) / FREE_EVERY);
    if (gained > 0) {
      st.n = Math.min(FREE_MAX, st.n + gained);
      st.last = st.n >= FREE_MAX ? now : st.last + gained * FREE_EVERY;
    }
  };
  S.nextFreeIn = function () {
    S.tickStock();
    var st = S.data.stock;
    if (st.n >= FREE_MAX) return 0;
    return FREE_EVERY - (Date.now() - st.last);
  };

  // ---------------------------------------------------------------- monnaies
  S.addPopcorn = function (n, why) {
    S.data.popcorn = Math.max(0, S.data.popcorn + n);
    S.save(); B.emit('wallet');
    if (n > 0 && why) B.toast('+' + B.fmt(n) + ' 🍿 · ' + B.esc(why), 'good');
  };
  S.spend = function (n) {
    if (S.data.popcorn < n) return false;
    S.data.popcorn -= n; S.save(); B.emit('wallet'); return true;
  };
  S.addTickets = function (n, why) {
    if (n <= 0) return;
    S.data.tickets += n;
    S.data.counters.ticketsEarned += n;
    S.save(); B.emit('wallet'); B.emit('tickets', n);
    if (why) B.toast('+' + n + ' 🎟 · ' + B.esc(why), 'good');
  };

  // ---------------------------------------------------------------- cartes
  S.count = function (id) { return S.data.cards[id] || 0; };
  S.owned = function (id) { return (S.data.cards[id] || 0) > 0; };
  S.addCard = function (id, n, eveil) {
    n = n || 1;
    var d = S.data;
    var isNew = !d.cards[id];
    d.cards[id] = (d.cards[id] || 0) + n;
    if (isNew) { d.firstSeen[id] = Date.now(); d.fresh[id] = 1; }
    if (eveil) d.eveil[id] = (d.eveil[id] || 0) + 1;
    var renom = S.points();
    if (renom > d.ren.renommee) d.ren.renommee = renom;
    S.save();
    return isNew;
  };
  S.removeCard = function (id, n) {
    var d = S.data;
    n = n || 1;
    if ((d.cards[id] || 0) < n) return false;
    d.cards[id] -= n;
    if (!d.cards[id]) { delete d.cards[id]; delete d.fresh[id]; }
    S.save();
    return true;
  };
  S.uniqueCount = function () { return Object.keys(S.data.cards).length; };
  S.dupCount = function () {
    var n = 0; var c = S.data.cards;
    Object.keys(c).forEach(function (k) { if (c[k] > 1) n += c[k] - 1; });
    return n;
  };
  // points de collection : chaque carte différente compte selon sa rareté
  S.points = function () {
    var Cat = B.Cat, p = 0;
    if (!Cat.ready) return 0;
    Object.keys(S.data.cards).forEach(function (id) {
      var c = Cat.byId[id]; if (c) p += Cat.RARITIES[c.rarity].points;
    });
    return p;
  };
  S.ownedByRarity = function () {
    var Cat = B.Cat, out = [0, 0, 0, 0, 0, 0];
    Object.keys(S.data.cards).forEach(function (id) { var c = Cat.byId[id]; if (c) out[c.rarity]++; });
    return out;
  };

  S.recycleValue = function (id, n) {
    var c = B.Cat.byId[id]; if (!c) return 0;
    return B.Cat.RARITIES[c.rarity].recycle * (n || 1);
  };
  // garde toujours un exemplaire
  S.recycle = function (id, n) {
    var have = S.count(id);
    n = Math.min(n || have - 1, have - 1);
    if (n <= 0) return 0;
    var v = S.recycleValue(id, n);
    S.data.cards[id] -= n;
    S.data.popcorn += v;
    S.data.counters.recycled += n;
    S.save(); B.emit('wallet'); B.emit('recycled', n);
    return v;
  };
  S.recycleAll = function (maxRarity) {
    var Cat = B.Cat, total = 0, n = 0;
    Object.keys(S.data.cards).forEach(function (id) {
      var c = Cat.byId[id];
      if (!c || S.data.locked[id] || c.rarity > maxRarity) return;
      var extra = S.data.cards[id] - 1;
      if (extra > 0) {
        total += Cat.RARITIES[c.rarity].recycle * extra; n += extra; S.data.cards[id] = 1;
      }
    });
    if (n) {
      S.data.popcorn += total;
      S.data.counters.recycled += n;
      S.save(); B.emit('wallet'); B.emit('recycled', n);
    }
    return { n: n, total: total };
  };

  S.toggleWish = function (id) {
    var w = S.data.wishlist, i = w.indexOf(id);
    if (i >= 0) w.splice(i, 1); else w.push(id);
    S.save(); B.emit('wishlist', w.length);
    return i < 0;
  };

  S.feed = function (card, how) {
    S.data.feed.unshift({ id: card.id, t: Date.now(), how: how || 'booster' });
    S.data.feed = S.data.feed.slice(0, 40);
  };

  B.State = S;
})(window.Pellicule = window.Pellicule || {});
