/* Pellicule — missions, série de connexion, succès */
(function (B) {
  'use strict';
  var S = B.State, Cat = B.Cat;
  var MI = B.Missions = {};
  var STREAK = [20, 30, 40, 50, 60, 80, 100];

  var FIRST = [
    { k: 'f_open', t: 'Ouvre ton premier booster', r: 20, goal: 1, v: function (d) { return d.opened.total; } },
    { k: 'f_rec', t: 'Recycle un doublon', r: 20, goal: 1, v: function (d) { return d.counters.recycled; } },
    { k: 'f_wish', t: 'Ajoute 3 cartes à tes envies', r: 20, goal: 3, v: function (d) { return d.wishlist.length; } },
    { k: 'f_fiche', t: 'Ouvre une fiche', r: 20, goal: 1, v: function (d) { return d.counters.fiches; } },
    { k: 'f_pseudo', t: 'Choisis ton pseudo', r: 30, goal: 1, v: function (d) { return d.pseudoSet ? 1 : 0; } },
    { k: 'f_game', t: 'Joue à un mini-jeu', r: 50, goal: 1, v: function (d) { return d.counters.games; } }
  ];

  var DAILY_POOL = [
    { k: 'd_epic', t: 'Obtiens une carte Épique ou mieux', r: 30, goal: 1, ev: 'epic' },
    { k: 'd_bid', t: 'Enchéris une fois', r: 20, goal: 1, ev: 'bid' },
    { k: 'd_fiche', t: 'Consulte 3 fiches', r: 20, goal: 3, ev: 'fiche' },
    { k: 'd_open', t: 'Ouvre 5 boosters', r: 30, goal: 5, ev: 'open' },
    { k: 'd_rec', t: 'Recycle 10 doublons', r: 20, goal: 10, ev: 'recycled' },
    { k: 'd_game', t: 'Joue 2 parties de mini-jeux', r: 30, goal: 2, ev: 'game' },
    { k: 'd_tick', t: 'Gagne 20 tickets d’arcade', r: 30, goal: 20, ev: 'tickets' },
    { k: 'd_new', t: 'Obtiens 5 nouvelles cartes', r: 25, goal: 5, ev: 'newcard' },
    { k: 'd_sell', t: 'Vends une carte au marché', r: 30, goal: 1, ev: 'sold' }
  ];
  var WEEKLY_POOL = [
    { k: 'w_album', t: 'Complète un album', r: 200, goal: 1, ev: 'album' },
    { k: 'w_gold', t: 'Ouvre 3 boosters dorés', r: 150, goal: 3, ev: 'golden' },
    { k: 'w_rec', t: 'Recycle 50 doublons', r: 150, goal: 50, ev: 'recycled' },
    { k: 'w_open', t: 'Ouvre 40 boosters', r: 150, goal: 40, ev: 'open' },
    { k: 'w_tick', t: 'Gagne 150 tickets d’arcade', r: 150, goal: 150, ev: 'tickets' },
    { k: 'w_sell', t: 'Vends 5 cartes', r: 150, goal: 5, ev: 'sold' },
    { k: 'w_leg', t: 'Obtiens une Légendaire ou mieux', r: 200, goal: 1, ev: 'legend' }
  ];

  function nAlbumsDone() {
    var n = 0;
    Cat.albums.forEach(function (a) {
      if (a.cards.length < 2) return;
      for (var i = 0; i < a.cards.length; i++) if (!S.data.cards[a.cards[i]]) return;
      n++;
    });
    return n;
  }
  MI.nAlbumsDone = nAlbumsDone;

  function own(r) { return S.ownedByRarity()[r]; }
  var ACH = [];
  function ach(k, t, desc, goal, r, v) { ACH.push({ k: k, t: t, desc: desc, goal: goal, r: r, v: v }); }
  var boosters = function (d) { return d.opened.total; };
  ach('a_b10', 'Premiers pas', 'Ouvrir 10 boosters', 10, 10, boosters);
  ach('a_b100', 'Habitué des salles', 'Ouvrir 100 boosters', 100, 50, boosters);
  ach('a_b1000', 'Abonné au ciné', 'Ouvrir 1 000 boosters', 1000, 300, boosters);
  ach('a_b2500', 'Mordu', 'Ouvrir 2 500 boosters', 2500, 600, boosters);
  ach('a_b5000', 'Insatiable', 'Ouvrir 5 000 boosters', 5000, 1000, boosters);
  ach('a_b10000', 'Va donc voir un vrai film', 'Ouvrir 10 000 boosters', 10000, 2000, boosters);
  var uniq = function () { return S.uniqueCount(); };
  ach('a_u50', 'Collectionneur', 'Posséder 50 cartes différentes', 50, 20, uniq);
  ach('a_u250', 'Archiviste', 'Posséder 250 cartes différentes', 250, 75, uniq);
  ach('a_u500', 'Curieux', 'Posséder 500 cartes différentes', 500, 150, uniq);
  ach('a_u1000', 'Encyclopédiste', 'Posséder 1 000 cartes différentes', 1000, 300, uniq);
  ach('a_u1500', 'Érudit', 'Posséder 1 500 cartes différentes', 1500, 500, uniq);
  ach('a_u2000', 'Bibliothécaire', 'Posséder 2 000 cartes différentes', 2000, 800, uniq);
  ach('a_u3000', 'Mémoire vivante', 'Posséder 3 000 cartes différentes', 3000, 1200, uniq);
  ach('a_u5000', 'Cinémathèque', 'Posséder 5 000 cartes différentes', 5000, 2000, uniq);
  ach('a_e1', 'Épique !', 'Obtenir une carte Épique ou mieux', 1, 20, function () { return own(3) + own(4) + own(5) ? 1 : 0; });
  ach('a_l1', 'Légendaire !', 'Obtenir une Légendaire ou mieux', 1, 75, function () { return own(4) + own(5) ? 1 : 0; });
  ach('a_m1', 'Mythique !', 'Obtenir une Mythique', 1, 200, function () { return own(5) ? 1 : 0; });
  ach('a_l100', 'Chasseur de légendes', 'Tirer 100 Légendaires ou mieux', 100, 400, function (d) { return d.opened.legendPlus; });
  ach('a_m10', 'Panthéon', 'Posséder 10 Mythiques différentes', 10, 500, function () { return own(5); });
  ach('a_m25', 'Walk of Fame', 'Posséder 25 Mythiques différentes', 25, 800, function () { return own(5); });
  var albums = function () { return nAlbumsDone(); };
  ach('a_al1', 'Premier album', 'Compléter un album', 1, 50, albums);
  ach('a_al10', 'Albums en série', 'Compléter 10 albums', 10, 300, albums);
  ach('a_al25', 'Relieur', 'Compléter 25 albums', 25, 600, albums);
  ach('a_al50', 'Conservateur', 'Compléter 50 albums', 50, 1000, albums);
  var sold = function (d) { return d.counters.sold; };
  ach('a_s1', 'Première vente', 'Vendre une carte au marché', 1, 30, sold);
  ach('a_s10', 'Marchand', 'Vendre 10 cartes', 10, 100, sold);
  ach('a_s100', 'Distributeur', 'Vendre 100 cartes', 100, 500, sold);
  ach('a_s1000', 'Major du cinéma', 'Vendre 1 000 cartes', 1000, 800, sold);
  ach('a_t1', 'Poignée de main', 'Réussir un échange', 1, 30, function (d) { return d.counters.trades; });
  ach('a_t25', 'Négociateur', 'Réussir 25 échanges', 25, 250, function (d) { return d.counters.trades; });
  ach('a_div', 'Touché par les dieux', 'Ouvrir un booster divin', 1, 500, function (d) { return d.opened.divine; });
  ach('a_r1000', 'Grand ménage', 'Recycler 1 000 doublons', 1000, 100, function (d) { return d.counters.recycled; });
  ach('a_r10000', 'Broyeur', 'Recycler 10 000 doublons', 10000, 500, function (d) { return d.counters.recycled; });
  ach('a_f100', 'Cinéphile', 'Consulter 100 fiches', 100, 100, function (d) { return d.counters.fiches; });
  ach('a_g100', 'Pilier de l’arcade', 'Jouer 100 parties de mini-jeux', 100, 300, function (d) { return d.counters.games; });
  MI.ACH = ACH; MI.FIRST = FIRST;

  // ---------------------------------------------------------------- jour / semaine
  function pickSet(pool, seed, n) {
    var rnd = B.rng(seed);
    return B.shuffle(pool.slice(), rnd).slice(0, n);
  }
  MI.onDay = function () {
    var d = S.data, today = B.today(), wk = B.weekKey();
    if (!d.missions.daily || d.missions.daily.date !== today) {
      d.missions.daily = { date: today, list: pickSet(DAILY_POOL, 'd' + today, 3).map(function (m) { return m.k; }), prog: {}, claimed: {}, bonus: false };
    }
    if (!d.missions.weekly || d.missions.weekly.week !== wk) {
      d.missions.weekly = { week: wk, list: pickSet(WEEKLY_POOL, 'w' + wk, 3).map(function (m) { return m.k; }), prog: {}, claimed: {}, bonus: false };
    }
    S.save();
  };
  function def(k) {
    return DAILY_POOL.concat(WEEKLY_POOL).filter(function (m) { return m.k === k; })[0];
  }
  function bump(ev, n) {
    if (!S.data || !S.data.missions.daily) return;
    MI.onDay();
    [S.data.missions.daily, S.data.missions.weekly].forEach(function (blk) {
      blk.list.forEach(function (k) {
        var m = def(k); if (m && m.ev === ev) blk.prog[k] = (blk.prog[k] || 0) + (n || 1);
      });
    });
    S.save();
    B.refreshHeader && B.refreshHeader();
  }
  B.on('booster', function (e) {
    bump('open', 1);
    if (e.golden) bump('golden', 1);
    if (e.cards.some(function (c) { return c.rarity >= 3; })) bump('epic', 1);
    if (e.cards.some(function (c) { return c.rarity >= 4; })) bump('legend', 1);
  });
  B.on('recycled', function (n) { bump('recycled', n); });
  B.on('bid', function () { bump('bid', 1); });
  B.on('fiche', function () { bump('fiche', 1); });
  B.on('sold', function () { bump('sold', 1); });
  B.on('tickets', function (n) { bump('tickets', n); });
  B.on('game', function () { S.data.counters.games++; bump('game', 1); });
  var lastAlbums = null;
  B.on('booster', function (e) {
    var newOnes = 0;
    // une carte est neuve si on n'en a qu'un exemplaire et obtenue à l'instant
    e.cards.forEach(function (c) { if (S.data.cards[c.id] === 1 && Date.now() - (S.data.firstSeen[c.id] || 0) < 2000) newOnes++; });
    if (newOnes) bump('newcard', newOnes);
    var n = nAlbumsDone();
    if (lastAlbums !== null && n > lastAlbums) { bump('album', n - lastAlbums); B.toast('Album complété ! 📚', 'good'); }
    lastAlbums = n;
  });

  // ---------------------------------------------------------------- série de connexion
  MI.streakInfo = function () {
    var st = S.data.missions.streak, today = B.today();
    var gap = st.last ? B.dayDiff(st.last, today) : 99;
    var count = st.count;
    var broken = gap > 2 || (gap === 2 && st.missed >= 1);
    if (broken || count >= 7) count = 0;
    return { day: count, claimable: gap >= 1, gap: gap, broken: broken && st.count > 0, next: count + 1 };
  };
  MI.claimStreak = function () {
    var st = S.data.missions.streak, info = MI.streakInfo();
    if (!info.claimable) return;
    if (info.gap === 2 && !info.broken) st.missed++;
    if (info.broken || st.count >= 7) { st.count = 0; st.missed = 0; }
    st.count++; st.last = B.today();
    var r = STREAK[st.count - 1];
    S.addPopcorn(r, 'Connexion jour ' + st.count);
    if (st.count === 7) {
      S.data.opened.sinceGolden = 9; // le prochain booster est doré
      B.toast('Jour 7 : ton prochain booster est doré ! ✨', 'good');
    }
    S.save();
  };

  // ---------------------------------------------------------------- comptage
  function firstDone() { return FIRST.filter(function (m) { return m.v(S.data) >= m.goal; }); }
  MI.claimableCount = function () {
    if (!S.data || !Cat.ready) return 0;
    var d = S.data, n = 0, cl = d.missions.claimed;
    if (MI.streakInfo().claimable) n++;
    FIRST.forEach(function (m) { if (!cl[m.k] && m.v(d) >= m.goal) n++; });
    [d.missions.daily, d.missions.weekly].forEach(function (blk) {
      if (!blk || !blk.list) return;
      blk.list.forEach(function (k) { var m = def(k); if (!blk.claimed[k] && (blk.prog[k] || 0) >= m.goal) n++; });
    });
    ACH.forEach(function (a) { if (!cl[a.k] && a.k.indexOf('a_al') !== 0 && a.v(d) >= a.goal) n++; });
    return n;
  };

  function claimFirst(m) {
    var d = S.data; if (d.missions.claimed[m.k]) return;
    d.missions.claimed[m.k] = 1; S.addPopcorn(m.r, m.t);
    if (FIRST.every(function (x) { return d.missions.claimed[x.k]; }) && !d.missions.claimed.f_box) {
      d.missions.claimed.f_box = 1; d.stock.n += 3; B.toast('Premiers pas terminés : coffret de 3 boosters offert ! 🎁', 'good');
    }
    S.save();
  }
  function claimBlock(blk, k, bonusGift) {
    var m = def(k); if (blk.claimed[k] || (blk.prog[k] || 0) < m.goal) return;
    blk.claimed[k] = 1; S.addPopcorn(m.r, m.t);
    if (!blk.bonus && blk.list.every(function (x) { return blk.claimed[x]; })) {
      blk.bonus = true; S.data.stock.n += bonusGift;
      B.toast(bonusGift === 1 ? 'Missions du jour terminées : +1 booster bonus' : 'Missions de la semaine terminées : coffret de 3 boosters !', 'good');
    }
    S.save();
  }
  function claimAch(a) {
    var d = S.data; if (d.missions.claimed[a.k] || a.v(d) < a.goal) return;
    d.missions.claimed[a.k] = 1; S.addPopcorn(a.r, 'Succès « ' + a.t + ' »');
  }
  MI.claimAll = function () {
    var d = S.data;
    if (MI.streakInfo().claimable) MI.claimStreak();
    FIRST.forEach(function (m) { if (m.v(d) >= m.goal) claimFirst(m); });
    d.missions.daily.list.forEach(function (k) { claimBlock(d.missions.daily, k, 1); });
    d.missions.weekly.list.forEach(function (k) { claimBlock(d.missions.weekly, k, 3); });
    ACH.forEach(claimAch);
  };

  // ---------------------------------------------------------------- vue
  B.views.missions = function (el) {
    el.dataset.title = 'Missions';
    MI.onDay();
    var d = S.data;
    function mrow(title, prog, goal, rew, claimed, key) {
      var done = prog >= goal;
      return '<div class="mission' + (claimed ? ' claimed' : done ? ' done' : '') + '"><div class="grow"><b>' + B.esc(title) + '</b></div>' +
        '<div class="bar"><i style="width:' + Math.min(100, prog / goal * 100) + '%"></i></div><span class="small mono">' + B.fmt(Math.min(prog, goal)) + '/' + B.fmt(goal) + '</span>' +
        '<span class="rew">+' + rew + ' 🍿</span>' +
        (claimed ? '<span class="small muted">Récupérée</span>' : done ? '<button class="btn sm" data-claim="' + key + '">Récupérer</button>' : '<span class="small muted">En cours</span>') + '</div>';
    }
    function render() {
      var st = MI.streakInfo();
      var dl = d.missions.daily, wl = d.missions.weekly;
      var cnt = MI.claimableCount();
      var nextDay = new Date(); nextDay.setHours(24, 0, 0, 0);
      el.innerHTML = '<div class="row between"><div><div class="kicker">MISSIONS · <span class="slate">FEUILLE DE SERVICE</span></div><h1 class="h1">Missions & succès</h1></div>' +
        '<button class="btn" id="all"' + (cnt ? '' : ' disabled') + '>Tout réclamer · ' + cnt + '</button></div>' +
        '<p class="lead">Reviens chaque jour : connexion, pack du jour et missions donnent du pop-corn et des boosters en plus des gratuits.</p>' +
        '<section class="section"><div class="kicker">CONNEXION · SÉRIE DE 7 JOURS</div><h2 class="h2">Jour ' + (st.claimable ? st.next : st.day) + '</h2><div class="streak">' +
        STREAK.map(function (r, i) {
          var day = i + 1, ok = day <= st.day && !(st.claimable && st.day >= 7), now = st.claimable && day === st.next;
          return '<div class="' + (ok ? 'ok' : '') + (now ? ' now' : '') + '"><span class="small muted">J' + day + '</span><b>+' + r + '</b>' + (day === 7 ? '<span class="small">+ doré</span>' : '<span class="small muted">🍿</span>') + '</div>';
        }).join('') + '</div><div class="row" style="margin-top:12px">' +
        (st.claimable ? '<button class="btn" id="streak">Récupérer le jour ' + st.next + '</button>' : '<span class="muted">Reviens demain pour le jour ' + (st.day % 7 + 1) + '.</span>') +
        '<span class="small muted">1 jour manqué toléré par série · ' + (st.broken ? 'série perdue, elle repart à J1' : 'série en cours') + '</span></div></section>' +
        '<section class="section"><div class="kicker">BIENVENUE</div><h2 class="h2">Premiers pas</h2>' +
        FIRST.map(function (m) { return mrow(m.t, m.v(d), m.goal, m.r, d.missions.claimed[m.k], 'f:' + m.k); }).join('') +
        '<p class="small muted">Tout fait → coffret de 3 boosters' + (d.missions.claimed.f_box ? ' (reçu ✓)' : '') + '</p></section>' +
        '<section class="section"><div class="kicker">DU JOUR · ↻ ' + B.duration(nextDay - Date.now()) + '</div><h2 class="h2">Missions du jour</h2>' +
        dl.list.map(function (k) { var m = def(k); return mrow(m.t, dl.prog[k] || 0, m.goal, m.r, dl.claimed[k], 'd:' + k); }).join('') +
        '<p class="small muted">Les 3 réclamées → +1 booster bonus' + (dl.bonus ? ' (reçu ✓)' : '') + '</p></section>' +
        '<section class="section"><div class="kicker">DE LA SEMAINE · ↻ ' + B.duration(B.nextMonday() - Date.now()) + '</div><h2 class="h2">Missions de la semaine</h2>' +
        wl.list.map(function (k) { var m = def(k); return mrow(m.t, wl.prog[k] || 0, m.goal, m.r, wl.claimed[k], 'w:' + k); }).join('') +
        '<p class="small muted">Les 3 réclamées → coffret de 3 boosters' + (wl.bonus ? ' (reçu ✓)' : '') + '</p></section>' +
        '<section class="section"><div class="kicker">SUCCÈS</div><h2 class="h2">Succès ' + ACH.filter(function (a) { return d.missions.claimed[a.k]; }).length + '/' + ACH.length + '</h2><div class="ach">' +
        ACH.map(function (a) {
          var v = a.v(d), got = d.missions.claimed[a.k], ready = !got && v >= a.goal;
          return '<div class="' + (got ? 'got' : '') + '"><div class="row between"><b>' + (got ? '🏆 ' : '') + B.esc(a.t) + '</b><span class="rew" style="color:var(--gold2);font-weight:900">+' + B.fmt(a.r) + '</span></div>' +
            '<div class="small muted">' + B.esc(a.desc) + '</div><div class="bar" style="margin:8px 0 4px"><i style="width:' + Math.min(100, v / a.goal * 100) + '%"></i></div>' +
            '<div class="row between small"><span class="mono">' + B.fmt(Math.min(v, a.goal)) + '/' + B.fmt(a.goal) + '</span>' + (ready ? '<button class="btn sm" data-claim="a:' + a.k + '">Récupérer</button>' : got ? '<span class="muted">Obtenu</span>' : '') + '</div></div>';
        }).join('') + '</div></section>';
      var sb = B.$('#streak', el); if (sb) sb.onclick = function () { MI.claimStreak(); render(); };
      B.$('#all', el).onclick = function () { MI.claimAll(); render(); B.refreshHeader(); };
      B.$$('[data-claim]', el).forEach(function (b) {
        b.onclick = function () {
          var p = b.dataset.claim.split(':'), k = p[1];
          if (p[0] === 'f') claimFirst(FIRST.filter(function (m) { return m.k === k; })[0]);
          if (p[0] === 'd') claimBlock(d.missions.daily, k, 1);
          if (p[0] === 'w') claimBlock(d.missions.weekly, k, 3);
          if (p[0] === 'a') claimAch(ACH.filter(function (a) { return a.k === k; })[0]);
          render(); B.refreshHeader();
        };
      });
    }
    render();
  };
})(window.Pellicule = window.Pellicule || {});
