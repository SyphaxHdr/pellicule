/* Pellicule — salle de jeux : 8 mini-jeux, boss de la semaine, comptoir à tickets */
(function (B) {
  'use strict';
  var S = B.State, Cat = B.Cat;
  var G = B.Games = {};

  var LIST = [
    { id: 'main', name: 'Main du jour', tag: 'Classé · solo', desc: 'La même main pour tout le monde, une nouvelle chaque jour. Combine genres, décennies, raretés et liens de casting.', daily: true },
    { id: 'raid', name: 'Raid Pellicule', tag: 'Combat automatique', desc: 'Forme une équipe de 5 cartes et regarde-la affronter des vagues d’ennemis. Le raid du jour impose les mêmes 8 cartes à tous.' },
    { id: 'quel-film', name: 'Quel film ?', tag: '10 films', desc: 'Des indices tombent un par un : genre, réalisation, casting, année. Trouve le film le plus vite possible.' },
    { id: 'casting', name: 'Casting express', tag: '10 castings', desc: 'Trois interprètes d’un même film apparaissent l’un après l’autre : trouve le film.' },
    { id: 'populaire', name: 'Le plus populaire ?', tag: '6 secondes par question', desc: 'Deux cartes de même rareté : laquelle est la plus connue dans le monde ?' },
    { id: 'chrono', name: 'Chronologie', tag: '5 manches', desc: 'Quatre films : remets-les dans l’ordre de sortie, du plus ancien au plus récent.' },
    { id: 'pellicule21', name: 'Pellicule 21', tag: '10 mains', desc: 'Un blackjack contre la banque, sans rien miser : chaque carte vaut selon sa rareté.' },
    { id: 'memoire', name: 'Mémoire', tag: '8 paires', desc: 'Retrouve les 8 paires de cartes en un minimum de coups.' }
  ];
  G.LIST = LIST;

  // ---------------------------------------------------------------- pools
  var cache = {};
  function knownFilms() {
    if (cache.films) return cache.films;
    cache.films = Cat.films.filter(function (f) { return f.rarity >= 2 && f.year && f.dir.length; });
    if (cache.films.length < 40) cache.films = Cat.films.filter(function (f) { return f.year; });
    return cache.films;
  }
  function castFilms() {
    if (cache.cast) return cache.cast;
    cache.cast = knownFilms().filter(function (f) {
      return f.cast.filter(function (pi) { var p = Cat.person(pi); return p && p.sl >= 25; }).length >= 3;
    });
    return cache.cast;
  }
  function pname(pi) { var p = Cat.person(pi); return p ? p.name : '?'; }

  function finish(gameId, score, tickets, extraHTML, box, again) {
    var d = S.data;
    var best = d.games.best[gameId] || 0;
    var rec = score > best;
    if (rec) d.games.best[gameId] = score;
    tickets = Math.max(0, Math.round(tickets));
    B.emit('game', gameId);
    S.addTickets(tickets);
    S.save();
    box.innerHTML = '<div class="panel center" style="padding:30px"><div class="kicker">FIN DE LA SÉANCE</div><div class="h1">' + B.fmt(score) + ' pts</div>' +
      (rec ? '<p><b style="color:var(--gold2)">Nouveau record !</b></p>' : '<p class="muted">Record : ' + B.fmt(Math.max(best, score)) + '</p>') +
      '<p>+' + tickets + ' 🎟 tickets d’arcade</p>' + (extraHTML || '') +
      '<div class="row" style="justify-content:center;margin-top:14px">' + (again ? '<button class="btn" id="again">Rejouer</button>' : '') + '<a class="btn ghost" href="#/jouer">Retour à la salle</a></div></div>';
    var a = B.$('#again', box); if (a) a.onclick = again;
  }

  function header(el, g) {
    el.innerHTML = '<div class="crumbs"><a href="#/jouer">Salle de jeux</a> / ' + B.esc(g.name) + '</div><div class="arena"><div class="kicker">' + B.esc(g.tag.toUpperCase()) + '</div><h1 class="h1">' + B.esc(g.name) + '</h1><p class="lead">' + B.esc(g.desc) + '</p><div id="arena"></div></div>';
    return B.$('#arena', el);
  }

  function timerLoop(ms, onTick, onEnd) {
    var t0 = Date.now(), stopped = false;
    function f() {
      if (stopped) return;
      var e = Date.now() - t0;
      onTick(e);
      if (e >= ms) { stopped = true; onEnd(); return; }
      requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
    var stop = function () { stopped = true; };
    B.onLeave(stop);
    return { stop: stop, elapsed: function () { return Date.now() - t0; } };
  }

  // ---------------------------------------------------------------- Quel film ? / Casting express
  function quiz(el, g, mode) {
    var box = header(el, g);
    var pool = mode === 'cast' ? castFilms() : knownFilms();
    if (pool.length < 8) { box.innerHTML = '<div class="empty">Catalogue trop petit pour ce jeu.</div>'; return; }
    var rounds = B.sample(pool, 10), i = 0, score = 0, good = 0;
    function round() {
      if (i >= rounds.length) return finish(g.id, score, score / 60, '<p>' + good + '/10 bonnes réponses</p>', box, function () { quiz(el, g, mode); });
      var f = rounds[i];
      var opts = B.shuffle([f].concat(B.sample(pool.filter(function (x) { return x !== f && (x.genre === f.genre || x.decade === f.decade) && x.name !== f.name; }), 3)));
      while (opts.length < 4) { var x = B.pick(pool); if (opts.indexOf(x) < 0) opts.push(x); }
      var clues;
      if (mode === 'cast') {
        var cast = f.cast.map(Cat.person).filter(function (p) { return p && p.sl >= 25; }).sort(function (a, b) { return a.sl - b.sl; }).slice(-3);
        clues = cast.map(function (p) { return '★ ' + p.name; }).concat(['Indice : ' + f.genreName + ', ' + (f.decade ? 'années ' + String(f.decade).slice(2) : '')]);
      } else {
        clues = [f.genreName + (f.decade ? ' · années ' + (f.decade < 2000 ? String(f.decade).slice(2) : f.decade) : ''),
          'Réalisé par ' + f.dir.slice(0, 2).map(pname).join(' et '),
          f.cast.length ? 'Avec ' + f.cast.slice(0, 2).map(pname).join(' et ') : 'Pays : ' + (f.countries.map(function (c) { return Cat.raw.countries[c]; }).join(', ') || '?'),
          'Sorti en ' + f.year + (f.dur ? ' · ' + f.dur + ' min' : '')];
      }
      box.innerHTML = '<div class="score-line"><span>Film ' + (i + 1) + '/10</span><span>' + B.fmt(score) + ' pts</span></div><div class="timer"><i id="tb"></i></div><div id="clues" style="margin:14px 0"></div>' +
        '<div class="choices">' + opts.map(function (o, k) { return '<button class="choice" data-k="' + k + '">' + B.esc(o.name) + (o.alt ? '<div class="small muted">' + B.esc(o.alt) + '</div>' : '') + '</button>'; }).join('') + '</div>';
      var shown = 0, done = false;
      var T = 15000;
      var tm = timerLoop(T, function (e) {
        B.$('#tb', box).style.width = (100 - e / T * 100) + '%';
        var want = Math.min(clues.length, 1 + Math.floor(e / 3000));
        while (shown < want) { B.$('#clues', box).insertAdjacentHTML('beforeend', '<div class="clue">' + B.esc(clues[shown]) + '</div>'); shown++; }
      }, function () { answer(-1); });
      function answer(k) {
        if (done) return; done = true; tm.stop();
        var btns = B.$$('.choice', box);
        var ok = k >= 0 && opts[k] === f;
        btns.forEach(function (b, j) { if (opts[j] === f) b.classList.add('good'); else if (j === k) b.classList.add('bad'); b.disabled = true; });
        if (ok) { good++; score += Math.max(10, Math.round(100 - tm.elapsed() / 150)); }
        box.insertAdjacentHTML('beforeend', '<p class="center">' + (ok ? '✓ Bien vu !' : '✗ C’était <b>' + B.esc(f.name) + '</b> (' + f.year + ')') + '</p>');
        setTimeout(function () { i++; round(); }, ok ? 900 : 1800);
      }
      B.$$('.choice', box).forEach(function (b) { b.onclick = function () { answer(+b.dataset.k); }; });
    }
    round();
  }

  // ---------------------------------------------------------------- Le plus populaire ?
  function popular(el, g) {
    var box = header(el, g);
    var i = 0, good = 0, streak = 0, bestStreak = 0, N = 15;
    function pair() {
      for (var t = 0; t < 50; t++) {
        var a = B.pick(Cat.cards.slice(0, Math.min(Cat.cards.length, 6000)));
        var same = Cat.boosterById.mix.byR[a.rarity].filter(function (c) { return c.kind === a.kind && c !== a; });
        var b = B.pick(same.length > 200 ? same.slice(0, 2000) : same);
        if (b && a.sl !== b.sl) return [a, b];
      }
      return null;
    }
    function round() {
      if (i >= N) return finish(g.id, good * 10 + bestStreak * 5, good + bestStreak / 2, '<p>' + good + '/' + N + ' · meilleure série ' + bestStreak + '</p>', box, function () { popular(el, g); });
      var p = pair(); if (!p) return finish(g.id, 0, 0, '', box);
      box.innerHTML = '<div class="score-line"><span>Question ' + (i + 1) + '/' + N + '</span><span>Série ' + streak + '</span></div><div class="timer"><i id="tb"></i></div>' +
        '<div class="grid2" style="margin-top:16px;max-width:520px;margin-left:auto;margin-right:auto">' + p.map(function (c, k) { return '<div data-k="' + k + '" style="cursor:pointer">' + B.cardHTML(c) + '</div>'; }).join('') + '</div><p class="center muted" id="msg">Laquelle a le plus de fans ?</p>';
      var done = false;
      var tm = timerLoop(6000, function (e) { B.$('#tb', box).style.width = (100 - e / 60) + '%'; }, function () { pick(-1); });
      function pick(k) {
        if (done) return; done = true; tm.stop();
        var win = p[0].sl > p[1].sl ? 0 : 1, ok = k === win;
        if (ok) { good++; streak++; bestStreak = Math.max(bestStreak, streak); } else streak = 0;
        B.$('#msg', box).innerHTML = (ok ? '✓ ' : '✗ ') + B.esc(p[0].name) + ' : ' + p[0].sl + ' langues · ' + B.esc(p[1].name) + ' : ' + p[1].sl + ' langues';
        setTimeout(function () { i++; round(); }, 1300);
      }
      B.$$('[data-k]', box).forEach(function (d) { d.onclick = function () { pick(+d.dataset.k); }; });
    }
    round();
  }

  // ---------------------------------------------------------------- Chronologie
  function chrono(el, g) {
    var box = header(el, g);
    var pool = knownFilms(), r = 0, total = 0;
    function round() {
      if (r >= 5) return finish(g.id, total * 10, total / 1.5, '<p>' + total + '/20 films bien placés</p>', box, function () { chrono(el, g); });
      var four = [], years = {};
      for (var t = 0; t < 200 && four.length < 4; t++) { var f = B.pick(pool); if (!years[f.year]) { years[f.year] = 1; four.push(f); } }
      var order = [];
      box.innerHTML = '<div class="score-line"><span>Manche ' + (r + 1) + '/5</span><span>' + total + ' bien placés</span></div><p class="muted">Clique du plus ancien au plus récent.</p>' +
        '<div class="cards" style="--cw:150px">' + four.map(function (f, k) { return '<div data-k="' + k + '" style="position:relative;cursor:pointer">' + B.cardHTML(f, { cls: 'nodate' }) + '<div class="center" data-lab="' + k + '" style="font-weight:900;margin-top:6px">&nbsp;</div></div>'; }).join('') + '</div>' +
        '<p class="center" id="res"></p>';
      B.$$('.p-year', box).forEach(function (y) { y.textContent = '????'; });
      B.$$('.card-sub', box).forEach(function (s) { s.textContent = s.textContent.replace(/\s·\s\d{4}$/, ''); });
      B.$$('[data-k]', box).forEach(function (d) {
        d.onclick = function () {
          var k = +d.dataset.k; if (order.indexOf(k) >= 0) return;
          order.push(k); B.$('[data-lab="' + k + '"]', box).textContent = order.length;
          if (order.length === 4) {
            var sorted = four.slice().sort(function (a, b) { return a.year - b.year; });
            var ok = 0;
            order.forEach(function (kk, pos) { var right = four[kk] === sorted[pos]; if (right) ok++; B.$('[data-lab="' + kk + '"]', box).innerHTML = (right ? '✓ ' : '✗ ') + four[kk].year; });
            total += ok;
            B.$('#res', box).innerHTML = ok + '/4 · Ordre : ' + sorted.map(function (f) { return B.esc(f.name) + ' (' + f.year + ')'; }).join(' → ');
            setTimeout(function () { r++; round(); }, 2600);
          }
        };
      });
    }
    round();
  }

  // ---------------------------------------------------------------- Mémoire
  function memory(el, g) {
    var box = header(el, g);
    var picks = B.sample(Cat.cards.slice(0, Math.min(3000, Cat.cards.length)), 8);
    var deck = B.shuffle(picks.concat(picks).map(function (c, i) { return { c: c, i: i }; }));
    var open = [], found = 0, moves = 0, lock = false;
    box.innerHTML = '<div class="score-line"><span id="mv">0 coup</span><span id="fd">0/8 paires</span></div><div class="memory">' + deck.map(function (x, k) {
      return '<div class="flip" data-k="' + k + '"><div class="face">' + B.cardBackHTML(200) + '</div><div class="face front">' + B.cardHTML(x.c) + '</div></div>';
    }).join('') + '</div>';
    B.$$('.flip', box).forEach(function (f) {
      f.onclick = function () {
        if (lock || f.classList.contains('shown')) return;
        f.classList.add('shown'); open.push(f);
        if (open.length === 2) {
          moves++; B.$('#mv', box).textContent = moves + ' coup' + (moves > 1 ? 's' : '');
          var a = deck[+open[0].dataset.k], b = deck[+open[1].dataset.k];
          if (a.c === b.c) { found++; open = []; B.$('#fd', box).textContent = found + '/8 paires'; if (found === 8) setTimeout(function () { finish(g.id, Math.max(10, 200 - moves * 8), Math.max(4, 30 - (moves - 8)), '<p>' + moves + ' coups</p>', box, function () { memory(el, g); }); }, 700); }
          else { lock = true; setTimeout(function () { open.forEach(function (x) { x.classList.remove('shown'); }); open = []; lock = false; }, 900); }
        }
      };
    });
  }

  // ---------------------------------------------------------------- Pellicule 21
  var BJ_VAL = [2, 3, 4, 6, 8, 10];
  function bj(el, g) {
    var box = header(el, g);
    var hand = 0, wins = 0, pushes = 0, naturals = 0;
    function draw() {
      var w = [0.2, 0.2, 0.2, 0.15, 0.15, 0.1], x = Math.random(), r = 0, acc = 0;
      for (; r < 6; r++) { acc += w[r]; if (x < acc) break; }
      r = Math.min(r, 5);
      var p = Cat.boosterById.mix.byR[r]; if (!p.length) p = Cat.cards;
      return p[Math.floor(Math.random() * Math.min(p.length, 3000))];
    }
    function total(cards) {
      var t = 0, aces = 0;
      cards.forEach(function (c) { if (c.rarity === 5) { aces++; t += 11; } else t += BJ_VAL[c.rarity]; });
      while (t > 21 && aces) { t -= 10; aces--; }
      return t;
    }
    function play() {
      if (hand >= 10) return finish(g.id, wins * 10 + naturals * 10 + pushes * 3, wins * 3 + naturals * 2 + pushes, '<p>' + wins + ' victoires · ' + pushes + ' égalités</p>', box, function () { bj(el, g); });
      var me = [draw(), draw()], bank = [draw()], over = false;
      function row(cards, hide) {
        return cards.map(function (c) { return B.cardHTML(c, { small: true }); }).join('') + (hide ? B.cardBackHTML(10) : '');
      }
      function render(msg) {
        box.innerHTML = '<div class="score-line"><span>Main ' + (hand + 1) + '/10</span><span>' + wins + ' victoires</span></div>' +
          '<p class="small muted">Valeurs : C 2 · U 3 · R 4 · É 6 · L 8 · M 11 ou 1</p>' +
          '<div class="kicker">BANQUE · ' + total(bank) + '</div><div class="bj-row">' + row(bank, !over) + '</div>' +
          '<div class="kicker" style="margin-top:14px">TOI · ' + total(me) + '</div><div class="bj-row">' + row(me) + '</div>' +
          '<div class="row" style="margin-top:14px">' + (over ? '<b>' + msg + '</b><button class="btn" id="next">Main suivante</button>' : '<button class="btn" id="hit">Carte</button><button class="btn ghost" id="stand">Rester</button>') + '</div>';
        if (over) B.$('#next', box).onclick = function () { hand++; play(); };
        else {
          B.$('#hit', box).onclick = function () { me.push(draw()); if (total(me) > 21) end(); else render(); };
          B.$('#stand', box).onclick = end;
        }
      }
      function end() {
        over = true;
        var m = total(me), msg;
        if (m <= 21) { while (total(bank) < 17) bank.push(draw()); }
        var b = total(bank);
        if (m > 21) msg = 'Sauté ! (' + m + ')';
        else if (m === 21 && me.length === 2) { wins++; naturals++; msg = 'Pellicule 21 ! 🎬'; }
        else if (b > 21 || m > b) { wins++; msg = 'Gagné !'; }
        else if (m === b) { pushes++; msg = 'Égalité'; }
        else msg = 'Perdu';
        render(msg);
      }
      if (total(me) === 21) { end(); return; }
      render();
    }
    play();
  }

  // ---------------------------------------------------------------- Raid
  function linkBonus(team) {
    var bonus = team.map(function () { return 0; });
    for (var i = 0; i < team.length; i++) for (var j = i + 1; j < team.length; j++) {
      if (Cat.links(team[i], team[j])) { bonus[i] += 0.15; bonus[j] += 0.15; }
    }
    var gc = {}; team.forEach(function (c) { gc[c.genre] = (gc[c.genre] || 0) + 1; });
    team.forEach(function (c, i) { if (gc[c.genre] >= 3) bonus[i] += 0.1; });
    return bonus;
  }
  function unit(c, side, bonus) {
    return { c: c, side: side, hp: c.stats.pv, max: c.stats.pv, atq: Math.round(c.stats.atq * (1 + (bonus || 0))), def: c.stats.def, vit: c.stats.vit };
  }
  function raidWaves(seed) {
    var rnd = B.rng(seed), waves = [];
    var mix = Cat.boosterById.mix;
    [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]].forEach(function (rr, w) {
      var ws = [];
      for (var k = 0; k < 3; k++) {
        var r = k === 2 && w === 4 ? 5 : rr[rnd() < 0.6 ? 0 : 1];
        var p = mix.byR[r].length ? mix.byR[r] : mix.pool;
        ws.push(p[Math.floor(rnd() * Math.min(p.length, 4000))]);
      }
      waves.push(ws);
    });
    return waves;
  }
  function simulate(team, waves) {
    var bonus = linkBonus(team);
    var mine = team.map(function (c, i) { return unit(c, 'me', bonus[i]); });
    var log = [], cleared = 0;
    for (var w = 0; w < waves.length; w++) {
      var foes = waves[w].map(function (c) { return unit(c, 'foe', 0); });
      log.push({ wave: w + 1, foes: waves[w] });
      var turn = 0;
      while (turn++ < 60) {
        var all = mine.concat(foes).filter(function (u) { return u.hp > 0; }).sort(function (a, b) { return b.vit - a.vit; });
        for (var k = 0; k < all.length; k++) {
          var u = all[k]; if (u.hp <= 0) continue;
          var targets = (u.side === 'me' ? foes : mine).filter(function (x) { return x.hp > 0; });
          if (!targets.length) break;
          var t = targets.sort(function (a, b) { return a.hp - b.hp; })[Math.random() < 0.6 ? 0 : Math.floor(Math.random() * targets.length)];
          var dmg = Math.max(4, Math.round(u.atq * (100 / (100 + t.def)) * (0.85 + Math.random() * 0.3)));
          var crit = Math.random() < 0.08; if (crit) dmg = Math.round(dmg * 1.6);
          t.hp = Math.max(0, t.hp - dmg);
          log.push({ a: u.c.name, t: t.c.name, d: dmg, crit: crit, ko: t.hp <= 0, side: u.side });
        }
        if (!foes.some(function (x) { return x.hp > 0; })) { cleared++; break; }
        if (!mine.some(function (x) { return x.hp > 0; })) break;
      }
      if (!mine.some(function (x) { return x.hp > 0; })) break;
      mine.forEach(function (m) { if (m.hp > 0) m.hp = Math.min(m.max, m.hp + Math.round(m.max * 0.3)); });
    }
    var hpLeft = mine.reduce(function (s, m) { return s + m.hp / m.max; }, 0) / mine.length;
    return { cleared: cleared, score: cleared * 100 + Math.round(hpLeft * 100), log: log, mine: mine, bonus: bonus };
  }
  function raid(el, g) {
    var box = header(el, g);
    var today = B.today();
    var dailyCards = (function () {
      var rnd = B.rng('raid' + today), p = Cat.cards.slice(0, Math.min(Cat.cards.length, 5000));
      var out = []; while (out.length < 8) { var c = p[Math.floor(rnd() * p.length)]; if (out.indexOf(c) < 0) out.push(c); }
      return out;
    })();
    var mode = 'daily', sel = [];
    function pickView() {
      var d = S.data;
      var doneToday = d.games.daily['raid' + today];
      var src = mode === 'daily' ? dailyCards : Object.keys(d.cards).map(function (id) { return Cat.byId[id]; }).filter(Boolean).sort(function (a, b) { return b.stats.puissance - a.stats.puissance; }).slice(0, 200);
      box.innerHTML = '<div class="tabs"><button data-m="daily" class="' + (mode === 'daily' ? 'on' : '') + '">Raid du jour</button><button data-m="free" class="' + (mode === 'free' ? 'on' : '') + '">Raid libre (ta collection)</button></div>' +
        (mode === 'daily' ? '<p class="muted">Les mêmes 8 cartes et les mêmes vagues pour tout le monde aujourd’hui. ' + (doneToday != null ? 'Ton score du jour : <b>' + doneToday + '</b> (seul le premier compte).' : 'Ton premier raid du jour compte au record.') + '</p>' : '<p class="muted">Choisis 5 cartes de ta collection. Bonus : +15 % d’attaque par lien entre deux films (même saga, même réalisateur ou un acteur en commun), +10 % si 3 cartes partagent un genre.</p>') +
        (src.length < 5 ? '<div class="empty">Il te faut au moins 5 cartes. <a href="#/">Ouvre des boosters</a> !</div>' :
          '<div class="picker">' + src.map(function (c) { return '<div data-pick="' + c.id + '" style="cursor:pointer">' + B.cardHTML(c, { small: true, cls: sel.indexOf(c) >= 0 ? 'sel' : '' }) + '<div class="small center mono">⚔' + c.stats.atq + ' ♥' + c.stats.pv + '</div></div>'; }).join('') + '</div>' +
          '<div class="row" style="margin-top:12px"><b>' + sel.length + '/5</b><button class="btn" id="go"' + (sel.length === 5 ? '' : ' disabled') + '>Lancer le raid</button></div>');
      B.$$('.tabs button', box).forEach(function (b) { b.onclick = function () { mode = b.dataset.m; sel = []; pickView(); }; });
      B.$$('.picker [data-pick]', box).forEach(function (d) {
        d.onclick = function () {
          var c = Cat.byId[d.dataset.pick], i = sel.indexOf(c);
          if (i >= 0) sel.splice(i, 1); else if (sel.length < 5) sel.push(c);
          pickView();
        };
      });
      var go = B.$('#go', box); if (go) go.onclick = fight;
    }
    function fight() {
      var waves = raidWaves(mode === 'daily' ? 'raidw' + today : 'raidw' + Math.random());
      var res = simulate(sel, waves);
      var lines = res.log.map(function (l) {
        if (l.wave) return '<div style="color:var(--gold2);margin-top:6px">— Vague ' + l.wave + ' : ' + l.foes.map(function (c) { return B.esc(c.name); }).join(', ') + '</div>';
        return '<div style="color:' + (l.side === 'me' ? 'var(--txt)' : 'var(--red2)') + '">' + B.esc(l.a) + ' → ' + B.esc(l.t) + ' : ' + l.d + (l.crit ? ' CRITIQUE' : '') + (l.ko ? ' · K.O.' : '') + '</div>';
      });
      box.innerHTML = '<div class="battle"><div><div class="kicker">TON ÉQUIPE</div><div id="team"></div></div><div><div class="kicker">COMBAT</div><div class="log" id="log"></div></div></div><div id="end"></div>';
      B.$('#team', box).innerHTML = res.mine.map(function (u, i) {
        return '<div class="unit' + (u.hp <= 0 ? ' dead' : '') + '">' + B.cardHTML(u.c, { small: true }) + '<div><b class="small">' + B.esc(u.c.name) + '</b>' + (res.bonus[i] ? ' <span class="small" style="color:var(--gold2)">+' + Math.round(res.bonus[i] * 100) + '% ⚔</span>' : '') +
          '<div class="hp"><i style="width:' + (u.hp / u.max * 100) + '%"></i></div><span class="small muted">' + u.hp + '/' + u.max + ' PV</span></div></div>';
      }).join('');
      var logEl = B.$('#log', box), k = 0;
      var t = setInterval(function () {
        for (var j = 0; j < 3 && k < lines.length; j++) { logEl.insertAdjacentHTML('beforeend', lines[k++]); }
        logEl.scrollTop = logEl.scrollHeight;
        if (k >= lines.length) {
          clearInterval(t);
          var d = S.data, first = mode === 'daily' && d.games.daily['raid' + today] == null;
          if (mode === 'daily' && first) d.games.daily['raid' + today] = res.score;
          var tick = res.cleared * 3 + (res.cleared === 5 ? 5 : 0);
          if (mode === 'daily' && !first) tick = Math.round(tick / 3);
          var endBox = B.$('#end', box);
          endBox.style.marginTop = '18px';
          finish(mode === 'daily' && first ? 'raid-jour' : 'raid', res.score, tick, '<p>' + res.cleared + '/5 vagues vaincues</p>', endBox, function () { sel = []; pickView(); });
        }
      }, 120);
      B.onLeave(function () { clearInterval(t); });
    }
    pickView();
  }

  // ---------------------------------------------------------------- Main du jour (poker de cartes)
  var RP = [1, 2, 3, 5, 8, 12];
  function evalHand(cards) {
    var base = cards.reduce(function (s, c) { return s + RP[c.rarity]; }, 0);
    var gc = {}; cards.forEach(function (c) { gc[c.genre] = (gc[c.genre] || 0) + 1; });
    var counts = Object.keys(gc).map(function (k) { return gc[k]; }).sort(function (a, b) { return b - a; });
    var mult = 1, combo = 'Rien';
    if (counts[0] === 5) { mult = 8; combo = 'Couleur (5 du même genre)'; }
    else if (counts[0] === 4) { mult = 6; combo = 'Carré de genre'; }
    else if (counts[0] === 3 && counts[1] === 2) { mult = 4; combo = 'Full'; }
    else if (counts[0] === 3) { mult = 3; combo = 'Brelan de genre'; }
    else if (counts[0] === 2 && counts[1] === 2) { mult = 2; combo = 'Double paire'; }
    else if (counts[0] === 2) { mult = 1.5; combo = 'Paire de genre'; }
    var dec = cards.map(function (c) { return c.decade; }).filter(Boolean).sort();
    var uniq = dec.filter(function (x, i) { return dec.indexOf(x) === i; });
    if (uniq.length === 5 && uniq[4] - uniq[0] === 40 && mult < 5) { mult = 5; combo = 'Suite de décennies'; }
    var rset = {}; cards.forEach(function (c) { rset[c.rarity] = 1; });
    if (Object.keys(rset).length === 1 && mult < 4) { mult = Math.max(mult, 4); combo = 'Flush de rareté'; }
    var links = 0;
    for (var i = 0; i < cards.length; i++) for (var j = i + 1; j < cards.length; j++) if (Cat.links(cards[i], cards[j])) links++;
    return { base: base, mult: mult, combo: combo, links: links, score: Math.round(base * mult * 10 + links * 40) };
  }
  G.evalHand = evalHand;
  function poker(el, g) {
    var box = header(el, g);
    var today = B.today(), d = S.data;
    var mode = d.games.daily['main' + today] == null ? 'daily' : 'free';
    function start() {
      var seed = mode === 'daily' ? 'main' + today : 'main' + Math.random();
      var rnd = B.rng(seed);
      var pool = Cat.cards.slice(0, Math.min(Cat.cards.length, 8000));
      var deck = []; while (deck.length < 25) { var c = pool[Math.floor(rnd() * pool.length)]; if (deck.indexOf(c) < 0) deck.push(c); }
      var hand = deck.splice(0, 5), held = [false, false, false, false, false], left = 2;
      function render(final) {
        var ev = evalHand(hand);
        box.innerHTML = '<div class="tabs"><button data-m="daily" class="' + (mode === 'daily' ? 'on' : '') + '">Main du jour</button><button data-m="free" class="' + (mode === 'free' ? 'on' : '') + '">Entraînement</button></div>' +
          (mode === 'daily' && d.games.daily['main' + today] != null && !final ? '<p class="muted">Tu as déjà joué la main du jour (' + d.games.daily['main' + today] + ' pts). Tu peux la rejouer, mais seul le premier score compte.</p>' : '') +
          '<p class="muted">Clique les cartes à <b>garder</b>, puis redistribue les autres (' + left + ' redistribution' + (left > 1 ? 's' : '') + ' restante' + (left > 1 ? 's' : '') + ').</p>' +
          '<div class="hand">' + hand.map(function (c, i) { return '<div data-i="' + i + '" style="cursor:pointer">' + B.cardHTML(c, { cls: held[i] ? 'held' : '' }) + '<div class="center small">' + B.esc(c.genreName) + ' · ' + (c.decade || '?') + '</div></div>'; }).join('') + '</div>' +
          '<div class="panel tight" style="margin-top:14px"><b>' + B.esc(ev.combo) + '</b> · base ' + ev.base + ' × ' + ev.mult + (ev.links ? ' · ' + ev.links + ' lien' + (ev.links > 1 ? 's' : '') + ' de casting (+' + ev.links * 40 + ')' : '') + ' = <b>' + B.fmt(ev.score) + ' pts</b></div>' +
          '<div class="row" style="margin-top:12px">' + (left > 0 && !final ? '<button class="btn" id="redeal">Redistribuer</button>' : '') + (!final ? '<button class="btn ghost" id="stop">Valider la main</button>' : '') + '</div>' +
          '<details style="margin-top:14px"><summary class="muted">Barème</summary><p class="small muted">Points de rareté : C 1, U 2, R 3, É 5, L 8, M 12 (×10). Paire de genre ×1,5 · Double paire ×2 · Brelan ×3 · Full ×4 · Flush de rareté ×4 · Suite de 5 décennies ×5 · Carré ×6 · Couleur ×8. Chaque lien entre deux films (même saga, ou quelqu’un en commun : réalisation, scénario, musique, casting) : +40.</p></details>';
        B.$$('.tabs button', box).forEach(function (b) { b.onclick = function () { mode = b.dataset.m; start(); }; });
        B.$$('[data-i]', box).forEach(function (x) { x.onclick = function () { if (final) return; held[+x.dataset.i] = !held[+x.dataset.i]; render(); }; });
        var rd = B.$('#redeal', box); if (rd) rd.onclick = function () {
          hand = hand.map(function (c, i) { return held[i] ? c : deck.shift(); }); left--;
          if (!left) end(); else render();
        };
        var st = B.$('#stop', box); if (st) st.onclick = end;
      }
      function end() {
        var ev = evalHand(hand);
        render(true);
        var first = mode === 'daily' && d.games.daily['main' + today] == null;
        if (first) d.games.daily['main' + today] = ev.score;
        var out = B.h('<div style="margin-top:16px"></div>'); box.appendChild(out);
        finish(first ? 'main-jour' : 'main', ev.score, first ? ev.score / 60 : ev.score / 150, '<p>' + B.esc(ev.combo) + '</p>', out, function () { mode = 'free'; start(); });
      }
      render();
    }
    start();
  }

  // ---------------------------------------------------------------- boss de la semaine
  function bossOf(week, secret) {
    var pool = Cat.boosterById.mix.byR[5].length ? Cat.boosterById.mix.byR[5] : Cat.cards.slice(0, 50);
    return pool[Math.floor(B.rng((secret ? 'secret' : 'boss') + week)() * pool.length)];
  }
  G.boss = function () {
    var d = S.data, wk = B.weekKey();
    if (d.boss.week !== wk) d.boss = { week: wk, hp: 300, max: 300, done: false, secret: false, contrib: 0 };
    return d.boss;
  };
  B.on('tickets', function (n) {
    if (!Cat.ready) return;
    var b = G.boss();
    b.contrib += n;
    b.hp = Math.max(0, b.hp - n);
    if (b.hp === 0 && !b.done) {
      b.done = true;
      if (!b.secret) {
        S.data.tickets += 40;
        B.toast('Boss de la semaine vaincu ! +40 🎟 · Un boss secret apparaît…', 'good');
        b.secret = true; b.done = false; b.hp = 500; b.max = 500;
      } else {
        S.data.stock.n += 1; S.data.opened.sinceGolden = 9;
        B.toast('Boss secret vaincu ! Booster doré offert ✨', 'good');
      }
    }
    S.save();
  });

  // ---------------------------------------------------------------- comptoir
  var SHOP = [
    { k: 'b1', t: '1 booster gratuit', cost: 30, go: function () { S.data.stock.n += 1; } },
    { k: 'gold', t: '1 booster doré (Épique+)', cost: 100, go: function () { S.data.stock.n += 1; S.data.opened.sinceGolden = 9; } },
    { k: 'box', t: 'Coffret : 3 boosters + 100 🍿', cost: 250, go: function () { S.data.stock.n += 3; S.data.popcorn += 100; } }
  ];
  function counter() {
    var m = B.modal('<h3 class="h2">Le comptoir</h3><p class="muted">Échange tes tickets d’arcade. Rien ne s’achète avec du pop-corn ici.</p><div id="shop"></div>');
    function r() {
      B.$('#shop', m.el).innerHTML = SHOP.map(function (s) {
        return '<div class="mission"><div class="grow"><b>' + s.t + '</b></div><span class="rew">' + s.cost + ' 🎟</span><button class="btn sm" data-k="' + s.k + '"' + (S.data.tickets >= s.cost ? '' : ' disabled') + '>Échanger</button></div>';
      }).join('') + '<p class="small muted">Tu as ' + S.data.tickets + ' 🎟.</p>';
      B.$$('[data-k]', m.el).forEach(function (b) {
        b.onclick = function () {
          var s = SHOP.filter(function (x) { return x.k === b.dataset.k; })[0];
          if (S.data.tickets < s.cost) return;
          S.data.tickets -= s.cost; s.go(); S.save(); B.emit('wallet'); B.toast(s.t + ' obtenu !', 'good'); r();
        };
      });
    }
    r();
  }

  // ---------------------------------------------------------------- vues
  var GMETA = {
    'main': { ico: '♠', c: 'var(--acc)', mode: 'Solo', chip: 'Classé' },
    'raid': { ico: '⚔', c: 'var(--acc)', mode: 'Solo', chip: 'Combat automatique' },
    'quel-film': { ico: '?', c: 'var(--E)', mode: 'Solo', chip: '10 films' },
    'casting': { ico: '★', c: 'var(--gold)', mode: 'Solo', chip: '10 castings' },
    'populaire': { ico: '♥', c: 'var(--wish)', mode: 'Solo', chip: '6 s par question' },
    'chrono': { ico: '⧗', c: 'var(--cyan)', mode: 'Solo', chip: '5 manches' },
    'pellicule21': { ico: '21', c: 'var(--R)', mode: 'Solo', chip: '10 mains' },
    'memoire': { ico: '▦', c: 'var(--ok)', mode: 'Solo', chip: '8 paires' }
  };
  function gtile(g, big) {
    var m = GMETA[g.id] || { ico: '◈', c: 'var(--acc)', mode: 'Solo', chip: g.tag };
    var best = S.data.games.best[g.id];
    return '<a class="gtile' + (big ? ' big' : '') + '" href="#/jouer/' + g.id + '" style="--gc:' + m.c + '"><span class="bgico">' + m.ico + '</span>' +
      '<span class="ico">' + m.ico + '</span><span class="tags"><span>👤 ' + m.mode + '</span></span>' +
      '<h3>' + B.esc(g.name) + '</h3><p>' + B.esc(g.desc) + '</p>' +
      '<div class="foot"><span>' + B.esc(m.chip) + (best ? ' · record ' + B.fmt(best) : '') + '</span><span class="arrow">›</span></div></a>';
  }
  B.views.games = function (el) {
    el.dataset.title = 'Jouer';
    var d = S.data, b = G.boss(), bc = bossOf(b.week, b.secret);
    var today = B.today(), mainDone = d.games.daily['main' + today], raidDone = d.games.daily['raid' + today];
    var rec = Object.keys(d.games.daily).filter(function (k) { return /^main\d/.test(k); }).sort().reverse().slice(0, 5);
    var main = LIST[0], raid = LIST[1];
    el.innerHTML = '<div class="kicker">MINI-JEUX · SALLE D’ARCADE</div><h1 class="h1">Salle de jeux</h1>' +
      '<p class="lead">Des petits jeux avec les cartes de tout le catalogue : pas besoin de les avoir pour jouer.</p>' +
      '<div class="ticket-bar"><span class="ico">🎟</span><div><div class="sm mut">Tickets d’arcade</div><b class="mono" style="font-size:20px">' + B.fmt(d.tickets) + '</b></div>' +
      '<div class="grow sm mut" style="min-width:220px">Gagne des tickets en jouant et échange-les contre des boosters. Rien ne s’achète avec du pop-corn ici.</div><button class="btn acc" id="counter">Ouvrir le comptoir</button></div>' +
      '<div class="feature">' +
      '<div class="gtile big" style="--gc:var(--acc)"><span class="bgico">♠</span><span class="ico">♠</span><span class="tags"><span style="border-color:var(--acc);color:var(--acc)">Classé</span><span>' + new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) + '</span></span>' +
      '<div class="grid2" style="align-items:start"><div style="display:grid;gap:10px"><h3>' + B.esc(main.name) + '</h3><p>La même main pour tout le monde, une nouvelle chaque jour. Ton premier score du jour compte au record.</p>' +
      '<p class="sm">' + (mainDone != null ? 'Ton score du jour : <b class="mono" style="color:var(--gold)">' + B.fmt(mainDone) + '</b>' : 'Pas encore jouée aujourd’hui.') + '</p>' +
      '<a class="btn acc" href="#/jouer/main" style="justify-self:start">Jouer la main du jour</a></div>' +
      '<div class="lb"><div class="mut sm">Tes dernières mains du jour</div>' + (rec.length ? rec.map(function (k, i) { return '<div><span>' + (i + 1) + '. ' + k.slice(4) + '</span><b>' + B.fmt(d.games.daily[k]) + '</b></div>'; }).join('') : '<div class="mut">Aucune pour l’instant.</div>') + '<div class="mut sm" style="margin-top:6px">Nouvelle main chaque jour à minuit.</div></div></div></div>' +
      '<a class="gtile" href="#/jouer/raid" style="--gc:var(--gold)"><span class="bgico">⚔</span><span class="ico">⚔</span><span class="tags"><span style="border-color:var(--gold);color:var(--gold)">Raid du jour</span><span>👤 Solo</span></span>' +
      '<h3 style="font-size:30px">' + B.esc(raid.name) + '</h3><p>' + B.esc(raid.desc) + '</p><p class="sm">' + (raidDone != null ? 'Raid du jour : <b class="mono" style="color:var(--gold)">' + raidDone + ' pts</b>' : 'Raid du jour pas encore joué.') + '</p>' +
      '<span class="btn acc" style="align-self:flex-start;margin-top:auto">Jouer !</span></a></div>' +
      '<h2 class="h2" style="margin-top:40px">Les autres jeux</h2><div class="games">' + LIST.slice(2).map(function (g) { return gtile(g); }).join('') + '</div>' +
      '<section class="section panel boss"><div>' + B.cardHTML(bc, { link: true }) + '</div><div><div class="kicker">' + (b.secret ? '✦ BOSS SECRET' : 'LE BOSS DE LA SEMAINE') + '</div><h2 class="h2">' + B.esc(bc.name) + '</h2>' +
      (b.done ? '<p><b style="color:var(--ok)">Vaincu !</b> Reviens lundi pour un nouveau boss.</p>' :
        '<p class="mut">Chaque ticket que tu gagnes lui retire un point de vie. ' + (b.secret ? 'Abats-le avant lundi pour gagner un booster doré.' : 'Abats-le avant lundi pour gagner 40 tickets bonus… et réveiller le boss secret.') + '</p>' +
        '<div class="bar" style="height:12px"><i style="width:' + (b.hp / b.max * 100) + '%"></i></div><p class="sm mono">' + b.hp + ' / ' + b.max + ' PV · fin dans ' + B.duration(B.nextMonday() - Date.now()) + '</p>') +
      '</div></section>';
    B.$('#counter', el).onclick = counter;
  };
  B.views.game = function (el, params) {
    var g = LIST.filter(function (x) { return x.id === params[0]; })[0];
    if (!g) return B.views.notfound(el);
    el.dataset.title = g.name;
    ({ 'quel-film': function () { quiz(el, g, 'clues'); }, 'casting': function () { quiz(el, g, 'cast'); }, 'populaire': function () { popular(el, g); },
      'chrono': function () { chrono(el, g); }, 'memoire': function () { memory(el, g); }, 'pellicule21': function () { bj(el, g); },
      'raid': function () { raid(el, g); }, 'main': function () { poker(el, g); } })[g.id]();
  };
})(window.Pellicule = window.Pellicule || {});
