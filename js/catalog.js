/* Pellicule — modèle du catalogue : cartes, raretés, stats, albums, boosters */
(function (B) {
  'use strict';

  var RARITIES = [
    { k: 'C', name: 'Commune', color: '#b5b1bb', recycle: 1, points: 1, base: 3 },
    { k: 'U', name: 'Peu commune', color: '#3fbf7f', recycle: 1, points: 2, base: 6 },
    { k: 'R', name: 'Rare', color: '#4d9bff', recycle: 3, points: 5, base: 18 },
    { k: 'E', name: 'Épique', color: '#b072ff', recycle: 10, points: 15, base: 70 },
    { k: 'L', name: 'Légendaire', color: '#f5c518', recycle: 40, points: 50, base: 280 },
    { k: 'M', name: 'Mythique', color: '#ff4d2e', recycle: 150, points: 200, base: 1500 }
  ];
  // part du catalogue par rareté (du bas vers le haut), comme Kyara : 25/25/25/15/7/3 %
  var SHARES = [0.25, 0.25, 0.25, 0.15, 0.07, 0.03];

  var ROLES = {
    a: { m: 'Acteur', f: 'Actrice', n: 'Interprète', plural: 'Acteurs & actrices', icon: '★' },
    d: { m: 'Réalisateur', f: 'Réalisatrice', n: 'Réalisation', plural: 'Réalisation', icon: '◉' },
    w: { m: 'Scénariste', f: 'Scénariste', n: 'Scénario', plural: 'Scénario', icon: '✎' },
    m: { m: 'Compositeur', f: 'Compositrice', n: 'Musique', plural: 'Musique de film', icon: '♪' }
  };

  var GENRE_COLORS = {
    'Animation': ['#ff9f43', '#ee5253'], 'Documentaire': ['#7f8fa6', '#2f3640'],
    'Horreur': ['#8b0000', '#1a0000'], 'Science-fiction': ['#00d2d3', '#1e3799'],
    'Fantastique': ['#a55eea', '#3c1361'], 'Musical': ['#f368e0', '#5f27cd'],
    'Western': ['#e1a95f', '#6b3e17'], 'Guerre': ['#6a7b4f', '#2d3420'],
    'Action': ['#ff6b35', '#7a1c00'], 'Thriller': ['#3d5a80', '#0b1320'],
    'Aventure': ['#20bf6b', '#0b5345'], 'Comédie': ['#feca57', '#e17055'],
    'Romance': ['#ff6b81', '#7d1935'], 'Famille': ['#48dbfb', '#0abde3'],
    'Historique': ['#c8a165', '#4a3520'], 'Drame': ['#8e7cc3', '#2c2346'],
    'Expérimental': ['#55efc4', '#2d3436']
  };
  var ROLE_COLORS = { a: ['#e84393', '#2d0b1f'], d: ['#f0b429', '#3a2500'], w: ['#74b9ff', '#0c2340'], m: ['#55efc4', '#06382a'] };

  // Tirage par emplacement : [C, U, R, E, L, M]
  var SLOTS = {
    // emplacements 1-3 : Commune ou mieux · 4 : Peu commune ou mieux · 5 : Rare ou mieux
    base: [0.70, 0.245, 0.05, 0.0045, 0.00045, 0.00005],
    s4: [0, 0.80, 0.18, 0.018, 0.0018, 0.0002],
    s5: [0, 0, 0.92, 0.07, 0.0085, 0.0015],
    gold: [0, 0, 0, 0.88, 0.10, 0.02],
    starBase: [0, 0, 0.78, 0.18, 0.035, 0.005],
    starTop: [0, 0, 0.55, 0.35, 0.085, 0.015],
    myth: [0, 0, 0, 0, 0, 1]
  };

  var Cat = {
    PEOPLE_CARDS: false,
    RARITIES: RARITIES, ROLES: ROLES, SLOTS: SLOTS, GENRE_COLORS: GENRE_COLORS, ROLE_COLORS: ROLE_COLORS,
    raw: null, cards: [], byId: {}, films: [], people: [], ready: false
  };

  // Wikidata range dans le « casting » des documentaires les personnes qui y apparaissent
  // (chefs d'État, scientifiques…). Seuls les gens de cinéma/spectacle deviennent des cartes.
  var JOB_STRONG = /acteur|actrice|comédien|réalisat|cinéaste|scénariste|compositeu|compositrice|\bactor|actress|filmmaker|film director|screenwriter|composer/i;
  var JOB_OK = /chanteu|musicien|rappeu|producteu|productrice|humoriste|mannequin|danseu|doubl|animat|directeur de la photographie|chef opérateur|monteu|cascadeu|metteu|dramaturge|écrivain|romanci|auteur|autrice|poète|poétesse|dessinat|illustrat|télévision|présentat|vidéaste|singer|musician|rapper|comedian|producer|model|dancer|voice|animator|cinematographer|editor|stunt|playwright|writer|novelist|television|entertainer|performer|artiste|artist|cinéma|film/i;
  var JOB_DENY = /politi|président|dictat|homme d'état|femme d'état|chef d'état|militaire|général|révolutionnaire|terroris|criminel|tueur|pape|souverain|monarque|empereur|impératrice|\broi\b|\breine\b|prince|princesse|statesman|criminal|killer|pope|monarch|emperor|\bking\b|\bqueen\b|scientifique|physicien|chimiste|biologiste|footballeu|joueu|athlète|boxeu|astronaute|explorat|homme d'affaires|femme d'affaires|businessman|businesswoman|entrepreneur|scientist|physicist|chess|échecs|militant|activiste|activist|journaliste|journalist|philosophe|philosopher|théologien|religieu|saint/i;
  function cinemaPerson(desc, cr) {
    if (!desc) return cr.d.length + cr.w.length + cr.m.length > 0;
    if (JOB_STRONG.test(desc)) return true;
    if (JOB_DENY.test(desc)) return false;
    return JOB_OK.test(desc);
  }

  var ROLE_RX = {
    a: [/acteur|actrice|comédien|\bactor|actress|humoriste|comedian|doubl|cascad|mannequin|showman|music-hall|danseu|clown|imitat/i, 6],
    d: [/réalisat|cinéaste|director|filmmaker|metteu|animat|producteu|productrice|vidéaste|photograph/i, 3],
    m: [/compos|musicien|chef d'orchestre|chanteu|singer|pianist|guitar|groupe|band|rappeu|\bdj\b|music/i, 3],
    w: [/scénar|écrivain|romanci|auteur|autrice|poète|poétesse|dramaturge|writer|novelist|playwright|dessinat|bande dessinée|mangaka|conteu|journaliste/i, 3]
  };
  function roleOk(role, desc, cr) {
    var r = ROLE_RX[role];
    return cr[role].length >= r[1] || (!!desc && r[0].test(desc));
  }

  function roleLabel(role, g) { var r = ROLES[role]; return g === 2 ? r.f : g === 1 ? r.m : r.m; }
  Cat.roleLabel = roleLabel;

  Cat.load = function (raw) {
    var t0 = Date.now();
    Cat.raw = raw;
    var genres = raw.genres;
    var cards = [], byId = {};
    var P = raw.p, F = raw.f;

    // seuls les films qui ont une affiche deviennent des cartes (si le catalogue a des affiches)
    var withImg = F.filter(function (f) { return f[18] || f[17]; });
    if (withImg.length >= 1000) F = withImg;
    Cat.filmsTotal = raw.f.length;

    // personnes : index des crédits
    var credits = P.map(function () { return { d: [], w: [], m: [], a: [] }; });
    F.forEach(function (f, fi) {
      [['d', 8], ['w', 9], ['m', 10], ['a', 11]].forEach(function (kv) {
        (f[kv[1]] || []).forEach(function (pi) { if (credits[pi]) credits[pi][kv[0]].push(fi); });
      });
    });

    // films
    var films = F.map(function (f, fi) {
      var c = {
        id: 'f' + f[0], q: 'Q' + f[0], kind: 'film', fi: fi,
        name: f[1], alt: f[2], year: f[3], dur: f[4], sl: f[5],
        genres: f[6], genre: f[6][0], countries: f[7],
        dir: f[8], wri: f[9], mus: f[10], cast: f[11], saga: f[12],
        aw: f[13], no: f[14], bo: f[15], tmdb: f[16] || 0, commons: f[17] || '', poster: f[18] || ''
      };
      c.score = c.sl + 0.4 * c.aw + 0.1 * c.no;
      c.decade = c.year ? Math.floor(c.year / 10) * 10 : 0;
      c.genreName = genres[c.genre];
      return c;
    });

    // personnes devenues cartes
    var people = [];
    var personByIdx = {};
    P.forEach(function (p, pi) {
      var cr = credits[pi];
      var c = {
        id: 'p' + p[0], q: 'Q' + p[0], kind: 'person', pi: pi,
        name: p[1], desc: p[2], birth: p[3], death: p[4], sl: p[5], aw: p[6], no: p[7], g: p[8],
        country: p[9], credits: cr, card: !!p[10]
      };
      if (c.card && !cinemaPerson(c.desc, cr)) c.card = false;
      // pas de photo de personnes réelles : les personnes ne sont plus des cartes, seulement des noms dans les fiches
      if (!Cat.PEOPLE_CARDS) c.card = false;
      var w = { d: cr.d.length * 2.5, w: cr.w.length * 2, m: cr.m.length * 2.2, a: cr.a.length };
      var role = 'a', best = -1;
      Object.keys(w).forEach(function (k) { if (w[k] > best) { best = w[k]; role = k; } });
      // la description Wikidata tranche quand les crédits sont rares
      if (best <= 2.5 && c.desc) {
        if (/réalisat|cinéaste|director/i.test(c.desc)) role = 'd';
        else if (/compositeur|compositrice|composer/i.test(c.desc)) role = 'm';
        else if (/scénariste|screenwriter|écrivain|writer/i.test(c.desc) && !cr.a.length) role = 'w';
        else if (/acteur|actrice|actor|actress|comédien/i.test(c.desc)) role = 'a';
      }
      // le métier doit être plausible (description Wikidata ou nombre de crédits)
      if (c.card && !roleOk(role, c.desc, cr)) {
        var alt = Object.keys(w).filter(function (k) { return w[k] > 0 && k !== role && roleOk(k, c.desc, cr); })
          .sort(function (a, b) { return w[b] - w[a]; })[0];
        if (alt) role = alt; else c.card = false;
      }
      c.role = role;
      c.roleName = roleLabel(role, c.g);
      // les auteurs adaptés (Andersen, Dumas…) sont crédités « scénaristes » dans Wikidata
      if (role === 'w' && /écrivain|romanci|poète|poétesse|dramaturge|auteur|autrice|writer|novelist|playwright/i.test(c.desc) && !/scénariste|screenwriter/i.test(c.desc)) {
        c.roleName = c.g === 2 ? 'Autrice' : 'Auteur';
      }
      c.nFilms = cr.d.length + cr.w.length + cr.m.length + cr.a.length;
      // les vedettes du cinéma passent devant les célébrités qui n'ont fait que quelques apparitions
      c.score = (c.sl + 0.3 * c.aw + 0.05 * c.no) * (0.55 + 0.45 * Math.min(1, c.nFilms / 12));
      // genre et décennie dominants d'après la filmographie
      var gc = {}, years = [];
      ['d', 'w', 'm', 'a'].forEach(function (k) {
        cr[k].forEach(function (fi) {
          var f = films[fi]; gc[f.genre] = (gc[f.genre] || 0) + 1; if (f.year) years.push(f.year);
        });
      });
      var gBest = 15, gN = -1;
      Object.keys(gc).forEach(function (g) { if (gc[g] > gN) { gN = gc[g]; gBest = +g; } });
      c.genre = gBest; c.genres = [gBest]; c.genreName = genres[gBest];
      years.sort(); c.year = years.length ? years[Math.floor(years.length / 2)] : 0;
      c.decade = c.year ? Math.floor(c.year / 10) * 10 : 0;
      personByIdx[pi] = c;
      if (c.card) people.push(c);
    });
    Cat.personByIdx = personByIdx;

    // raretés par percentile, séparément pour films et personnes
    // Les hautes raretés sont plafonnées en nombre : avec 90 000 films, 3 % de Mythiques
    // ferait 2 800 « légendes du cinéma »… On garde donc des sommets vraiment célèbres.
    function rank(list, caps) {
      list.sort(function (a, b) { return b.score - a.score || (a.id < b.id ? -1 : 1); });
      var n = list.length;
      var size = [], acc = 0, cut = [];
      for (var r = 5; r >= 2; r--) { size[r] = Math.min(Math.round(SHARES[r] * n), caps[r]); }
      var rest = n - size[5] - size[4] - size[3] - size[2];
      size[1] = Math.round(rest / 2); size[0] = rest - size[1];
      for (r = 5; r >= 0; r--) { acc += size[r]; cut[r] = acc; }
      list.forEach(function (c, i) {
        var r = 5; while (r > 0 && i >= cut[r]) r--;
        c.rarity = r;
        c.pop = n > 1 ? 1 - i / (n - 1) : 1; // 1 = le plus populaire
        c.kindRank = i + 1;
      });
      // percentile à l'intérieur de la rareté (pour le prix)
      var byR = [[], [], [], [], [], []];
      list.forEach(function (c) { byR[c.rarity].push(c); });
      byR.forEach(function (arr) {
        arr.forEach(function (c, i) { c.rpop = arr.length > 1 ? 1 - i / (arr.length - 1) : 1; });
      });
    }
    rank(films, [0, 0, 12000, 2500, 750, 250]);
    rank(people, [0, 0, 6000, 1500, 450, 150]);

    cards = films.concat(people);
    cards.sort(function (a, b) { return b.score - a.score || (a.id < b.id ? -1 : 1); });
    cards.forEach(function (c, i) {
      c.num = i + 1;
      byId[c.id] = c;
      c.price = Math.max(1, Math.round(RARITIES[c.rarity].base * (0.7 + 0.9 * c.rpop)));
      c.stats = stats(c);
      c.search = B.norm(c.name + ' ' + (c.alt || ''));
    });

    Cat.cards = cards; Cat.byId = byId; Cat.films = films; Cat.people = people;
    Cat.total = cards.length;
    Cat.countByRarity = [0, 0, 0, 0, 0, 0];
    cards.forEach(function (c) { Cat.countByRarity[c.rarity]++; });

    buildAlbums();
    buildBoosters();
    Cat.ready = true;
    Cat.loadMs = Date.now() - t0;
    return Cat;
  };

  // ------------------------------------------------------------------ stats de combat
  var MULT = [1, 1.15, 1.35, 1.6, 2.0, 2.6];
  function stats(c) {
    var m = MULT[c.rarity], p = c.pop;
    var prestige = Math.log10(1 + c.aw * 3 + c.no);
    var s;
    if (c.kind === 'film') {
      var dur = Math.min(c.dur || 100, 240);
      s = {
        pv: (80 + 120 * p + dur / 2),
        atq: (20 + 22 * prestige + (c.bo ? 5 * Math.log10(c.bo / 1e6 + 1) : 0)),
        def: (14 + dur / 6 + 10 * p),
        vit: (10 + B.clamp(((c.year || 1990) - 1900) / 4, 0, 32))
      };
    } else {
      var nf = c.nFilms;
      s = {
        pv: (80 + 120 * p + Math.min(nf, 30) * 2),
        atq: (20 + 22 * prestige + Math.min(nf, 20)),
        def: (14 + Math.min(nf, 40) * 0.8 + 10 * p),
        vit: (10 + B.clamp(c.birth ? (c.birth - 1880) / 4 : 15, 0, 32))
      };
    }
    Object.keys(s).forEach(function (k) { s[k] = Math.round(s[k] * m); });
    s.puissance = Math.round((s.pv / 4 + s.atq + s.def + s.vit) / 2);
    return s;
  }
  Cat.statsOf = stats;

  // ------------------------------------------------------------------ albums
  function buildAlbums() {
    var albums = [];
    // sagas
    var bySaga = {};
    Cat.films.forEach(function (f) { if (f.saga >= 0) (bySaga[f.saga] || (bySaga[f.saga] = [])).push(f); });
    Object.keys(bySaga).forEach(function (s) {
      var list = bySaga[s];
      if (list.length < 2) return;
      list.sort(function (a, b) { return (a.year || 9999) - (b.year || 9999); });
      albums.push({ id: 's' + s, type: 'saga', name: Cat.raw.sagas[s], cards: list.map(function (c) { return c.id; }) });
    });
    // filmographies : réalisation (3 films ou plus) et interprètes très présents (6 films ou plus)
    var byP = Cat.personByIdx;
    Object.keys(byP).forEach(function (pi) {
      var p = byP[pi];
      var dl = p.credits.d.map(function (fi) { return Cat.films[fi]; }).filter(Boolean);
      if (dl.length >= 3) {
        dl.sort(function (a, b) { return (a.year || 9999) - (b.year || 9999); });
        albums.push({ id: 'd' + p.id, type: 'real', name: 'Filmographie de ' + p.name, person: p.id, cards: dl.map(function (c) { return c.id; }) });
      }
      var al = p.credits.a.map(function (fi) { return Cat.films[fi]; }).filter(Boolean);
      if (al.length >= 6 && p.sl >= 30) {
        al.sort(function (a, b) { return (a.year || 9999) - (b.year || 9999); });
        albums.push({ id: 'a' + p.id, type: 'casting', name: 'Avec ' + p.name, person: p.id, cards: al.slice(0, 40).map(function (c) { return c.id; }) });
      }
    });
    albums.forEach(function (a) {
      a.score = a.cards.reduce(function (s, id) { return s + (Cat.byId[id] ? Cat.byId[id].score : 0); }, 0) / a.cards.length;
    });
    albums.sort(function (a, b) { return b.score - a.score; });
    Cat.albums = albums;
    Cat.albumById = {};
    albums.forEach(function (a) { Cat.albumById[a.id] = a; });
  }

  // ------------------------------------------------------------------ boosters
  function buildBoosters() {
    var G = Cat.raw.genres;
    var list = [];
    function add(def) {
      var pool = Cat.cards.filter(def.filter);
      if (pool.length < (def.min || 40)) return;
      def.pool = pool;
      def.byR = [[], [], [], [], [], []];
      pool.forEach(function (c) { def.byR[c.rarity].push(c); });
      def.count = pool.length;
      list.push(def);
    }
    add({ id: 'mix', name: 'Mix ciné', sub: 'Tous les films et talents', glyph: '✦', hue: 38, free: true, group: 'free', filter: function () { return true; } });
    add({ id: 'films', name: 'Films', sub: 'Uniquement des films', glyph: '▶', hue: 8, free: true, group: 'free', filter: function (c) { return c.kind === 'film'; } });
    add({ id: 'acteurs', name: 'Acteurs & actrices', sub: 'Les visages du cinéma', glyph: '★', hue: 330, free: true, group: 'free', filter: function (c) { return c.kind === 'person' && c.role === 'a'; } });
    add({ id: 'realisation', name: 'Réalisation', sub: 'Derrière la caméra', glyph: '◉', hue: 45, free: true, group: 'free', filter: function (c) { return c.kind === 'person' && c.role === 'd'; } });
    add({ id: 'scenario', name: 'Scénario', sub: 'Les plumes', glyph: '✒', hue: 210, free: true, group: 'free', min: 30, filter: function (c) { return c.kind === 'person' && c.role === 'w'; } });
    add({ id: 'musique', name: 'Musique de film', sub: 'Compositeurs et compositrices', glyph: '♪', hue: 160, free: true, group: 'free', min: 30, filter: function (c) { return c.kind === 'person' && c.role === 'm'; } });
    var GLYPH = { 'Action': '⚡', 'Comédie': '☺', 'Horreur': '☠', 'Science-fiction': '☄', 'Animation': '✎', 'Drame': '☂', 'Thriller': '⌖', 'Romance': '♥', 'Fantastique': '✧', 'Aventure': '⚓', 'Western': '☼', 'Guerre': '✠', 'Musical': '♫', 'Historique': '⚜', 'Famille': '⌂', 'Documentaire': '◎' };
    var gHue = { 'Action': 18, 'Comédie': 48, 'Horreur': 0, 'Science-fiction': 190, 'Animation': 28, 'Drame': 265, 'Thriller': 220, 'Romance': 345, 'Fantastique': 280, 'Aventure': 140, 'Western': 30, 'Guerre': 90, 'Musical': 300, 'Historique': 35, 'Famille': 195, 'Documentaire': 210 };
    Object.keys(gHue).forEach(function (gname) {
      var gi = G.indexOf(gname); if (gi < 0) return;
      add({ id: 'g' + gi, name: gname, sub: 'Films et talents du genre', glyph: GLYPH[gname] || gname.charAt(0), hue: gHue[gname], free: true, group: 'genre', min: 60, filter: function (c) { return c.genre === gi || (c.kind === 'film' && c.genres.indexOf(gi) >= 0); } });
    });
    [
      [0, 1959, 'Classiques', 'Avant 1960'], [1960, 1979, 'Années 60-70', 'Nouvelle Vague et Nouvel Hollywood'],
      [1980, 1989, 'Années 80', 'VHS et blockbusters'], [1990, 1999, 'Années 90', 'L’âge d’or du vidéoclub'],
      [2000, 2009, 'Années 2000', 'Le numérique arrive'], [2010, 2019, 'Années 2010', 'L’ère des franchises'],
      [2020, 2100, 'Années 2020', 'Le cinéma d’aujourd’hui']
    ].forEach(function (d) {
      add({ id: 'y' + d[0], name: d[2], sub: d[3], glyph: d[0] ? String(d[0]).slice(2) : '★', hue: 25 + d[0] % 97 * 3, free: true, group: 'decade', min: 60, filter: function (c) { return c.year >= d[0] && c.year <= d[1]; } });
    });
    // édition limitée : sorties récentes
    var Y = new Date().getFullYear();
    add({
      id: 'saison', name: 'Sorties ' + (Y - 1) + '-' + Y, sub: 'Édition limitée', glyph: '✺', hue: 350, free: true, group: 'limited', min: 20,
      until: new Date(Y + 1, 0, 1).getTime(),
      filter: function (c) { return c.kind === 'film' ? c.year >= Y - 1 : c.credits && c.credits.a.concat(c.credits.d).some(function (fi) { return Cat.films[fi].year >= Y - 1; }); }
    });
    // boutique
    add({ id: 'premium', name: 'Premium', sub: 'Épique ou mieux garantie', glyph: '◆', hue: 280, price: 250, group: 'shop', special: 'gold', filter: function () { return true; } });
    add({ id: 'star', name: 'Tapis rouge', sub: 'Que des Rares ou mieux', glyph: '✧', hue: 0, price: 600, group: 'shop', special: 'star', filter: function () { return true; } });
    list.forEach(function (b) { if (b.glyph && b.glyph.length === 1 && b.glyph.charCodeAt(0) > 0x2000) b.glyph += '\uFE0E'; });
    Cat.boosters = list;
    Cat.boosterById = {};
    list.forEach(function (b) { Cat.boosterById[b.id] = b; });
    // probabilités par rareté (au moins une) et par carte
    list.forEach(function (b) { b.odds = boosterOdds(b); });
  }

  Cat.dailyBooster = function (date) {
    var cands = Cat.boosters.filter(function (b) { return b.group === 'genre' || b.group === 'decade'; });
    if (!cands.length) cands = Cat.boosters.filter(function (b) { return b.free; });
    var rnd = B.rng('daily-' + (date || B.today()));
    return cands[Math.floor(rnd() * cands.length)];
  };

  function slotTables(b, golden) {
    if (b.special === 'star') return [SLOTS.starBase, SLOTS.starBase, SLOTS.starBase, SLOTS.starBase, SLOTS.starTop];
    var last = (golden || b.special === 'gold') ? SLOTS.gold : SLOTS.s5;
    return [SLOTS.base, SLOTS.base, SLOTS.base, SLOTS.s4, last];
  }
  Cat.slotTables = slotTables;

  // redistribue le poids des raretés absentes du pool vers les voisines
  function effective(table, byR) {
    var t = table.slice();
    for (var r = 0; r < 6; r++) {
      if (t[r] > 0 && !byR[r].length) {
        var w = t[r]; t[r] = 0;
        var moved = false;
        for (var d = 1; d < 6 && !moved; d++) {
          if (r - d >= 0 && byR[r - d].length) { t[r - d] += w; moved = true; }
          else if (r + d < 6 && byR[r + d].length) { t[r + d] += w; moved = true; }
        }
      }
    }
    return t;
  }

  function atLeastOf(tables) {
    var out = [];
    for (var r = 0; r < 6; r++) {
      var none = 1;
      tables.forEach(function (t) { none *= 1 - t[r]; });
      out[r] = 1 - none;
    }
    return out;
  }
  function boosterOdds(b) {
    var tables = slotTables(b).map(function (t) { return effective(t, b.byR); });
    var gold = slotTables(b, true).map(function (t) { return effective(t, b.byR); });
    return { tables: tables, atLeast: atLeastOf(tables), atLeastGold: atLeastOf(gold) };
  }

  Cat.cardChance = function (card, b) {
    if (!b.byR[card.rarity].length || b.pool.indexOf(card) < 0) return 0;
    var n = b.byR[card.rarity].length, none = 1;
    b.odds.tables.forEach(function (t) { none *= 1 - t[card.rarity] / n; });
    return 1 - none;
  };

  Cat.inBooster = function (card, b) {
    return b.byR[card.rarity].indexOf(card) >= 0;
  };

  // Tirage d'un booster
  Cat.draw = function (b, opts) {
    opts = opts || {};
    var rnd = opts.rnd || Math.random;
    var tables = slotTables(b, opts.golden).map(function (t) { return effective(t, b.byR); });
    if (opts.pity) tables[4] = effective(SLOTS.myth, b.byR);
    if (opts.divine) {
      tables = [SLOTS.gold, SLOTS.gold, SLOTS.gold, SLOTS.gold, SLOTS.myth].map(function (t) { return effective(t, b.byR); });
    }
    var out = [], taken = {};
    tables.forEach(function (t) {
      var x = rnd(), r = 0, acc = 0;
      for (; r < 6; r++) { acc += t[r]; if (x < acc) break; }
      if (r > 5) r = 5;
      var arr = b.byR[r];
      var c = null;
      for (var tries = 0; tries < 8; tries++) {
        c = arr[Math.floor(rnd() * arr.length)];
        if (!taken[c.id]) break;
      }
      taken[c.id] = 1;
      out.push(c);
    });
    return out;
  };

  // ------------------------------------------------------------------ recherche & liens
  Cat.find = function (q, limit) {
    q = B.norm(q);
    if (!q) return [];
    var out = [];
    for (var i = 0; i < Cat.cards.length && out.length < (limit || 50); i++) {
      if (Cat.cards[i].search.indexOf(q) >= 0) out.push(Cat.cards[i]);
    }
    return out;
  };
  Cat.person = function (pi) { return Cat.personByIdx[pi]; };
  Cat.filmsOf = function (p) {
    var map = {};
    ['d', 'w', 'm', 'a'].forEach(function (k) {
      p.credits[k].forEach(function (fi) {
        var f = Cat.films[fi];
        (map[f.id] || (map[f.id] = { film: f, roles: [] })).roles.push(k);
      });
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return (b.film.year || 0) - (a.film.year || 0); });
  };
  // deux films sont liés s'ils partagent une saga ou quelqu'un (réalisation, scénario, musique, casting)
  function crewOf(f) { return f._crew || (f._crew = f.dir.concat(f.wri, f.mus, f.cast)); }
  Cat.links = function (a, b) {
    if (a.kind !== 'film' || b.kind !== 'film' || a === b) return false;
    if (a.saga >= 0 && a.saga === b.saga) return true;
    var ca = crewOf(a), cb = crewOf(b);
    for (var i = 0; i < ca.length; i++) if (cb.indexOf(ca[i]) >= 0) return true;
    return false;
  };
  Cat.colors = function (c) {
    if (c.kind === 'person') return ROLE_COLORS[c.role];
    return GENRE_COLORS[c.genreName] || ['#888', '#222'];
  };

  B.Cat = Cat;
})(window.Pellicule = window.Pellicule || {});
