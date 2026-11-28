/* Pellicule — profil, classement, Renaissance, raretés, infos, catalogue */
(function (B) {
  'use strict';
  var S = B.State, Cat = B.Cat;

  var TITLES = [[0, 'Figurant'], [100, 'Silhouette'], [500, 'Second rôle'], [1500, 'Tête d’affiche'], [4000, 'Star'], [10000, 'Icône'], [25000, 'Légende du 7e art'], [60000, 'Monument du cinéma']];
  function titleOf(p) { var t = TITLES[0][1]; TITLES.forEach(function (x) { if (p >= x[0]) t = x[1]; }); return t; }
  B.titleOf = titleOf;

  // ---------------------------------------------------------------- profil & classement
  B.views.profile = function (el) {
    el.dataset.title = 'Profil';
    var d = S.data, pts = S.points(), by = S.ownedByRarity();
    var next = TITLES.filter(function (x) { return x[0] > d.ren.renommee; })[0];
    var albums = B.Missions.nAlbumsDone();
    el.innerHTML = '<div class="kicker">PROFIL · <span class="slate">CARTE DE MEMBRE</span></div><h1 class="h1">' + B.esc(d.pseudo || 'Spectateur anonyme') + '</h1>' +
      '<div class="row" style="margin:8px 0 22px"><span class="chip on">' + B.esc(titleOf(d.ren.renommee)) + '</span>' + (d.ren.level ? '<span class="chip">♻ Renaissance ' + d.ren.level + '</span>' : '') + '<span class="chip">Membre depuis ' + new Date(d.created).toLocaleDateString('fr-FR') + '</span></div>' +
      '<div class="grid2"><div class="panel"><h3 class="h3">Pseudo</h3><div class="row"><input type="text" id="ps" maxlength="24" value="' + B.esc(d.pseudo) + '" placeholder="Ton pseudo"><button class="btn sm" id="psg">Enregistrer</button></div></div>' +
      '<div class="panel"><h3 class="h3">Renommée</h3><div class="stat-big">' + B.fmt(d.ren.renommee) + '</div><div class="small muted">' + (next ? 'Prochain titre « ' + next[1] + ' » à ' + B.fmt(next[0]) : 'Titre maximum atteint') + '. La Renommée ne baisse jamais.</div></div></div>' +
      '<section class="section"><div class="kicker">CLASSEMENT · TES CHIFFRES</div><h2 class="h2">Prestige</h2>' +
      '<p class="lead">Points de collection : chaque carte différente compte selon sa rareté (Commune 1, Peu commune 2, Rare 5, Épique 15, Légendaire 50, Mythique 200). Pas de serveur ici : le classement compare tes propres records.</p>' +
      '<div class="statgrid"><div><b>' + B.fmt(pts) + '</b><span>Points de collection</span></div><div><b>' + B.fmt(S.uniqueCount()) + '</b><span>Cartes différentes</span></div><div><b>' + by[5] + '</b><span>Mythiques</span></div><div><b>' + albums + '</b><span>Albums complets</span></div>' +
      '<div><b>' + B.fmt(d.opened.total) + '</b><span>Boosters ouverts</span></div><div><b>' + B.fmt(d.opened.legendPlus) + '</b><span>Légendaires+ tirées</span></div><div><b>' + Object.keys(d.missions.claimed).filter(function (k) { return k.indexOf('a_') === 0; }).length + '</b><span>Succès</span></div><div><b>' + B.fmt(d.counters.games) + '</b><span>Parties jouées</span></div></div>' +
      '<h3 class="h3" style="margin-top:20px">Records de la salle de jeux</h3><div class="panel tight">' + (B.Games.LIST.map(function (g) {
        var best = d.games.best[g.id]; return best ? '<div class="row between"><span>' + B.esc(g.name) + '</span><b>' + B.fmt(best) + '</b></div>' : '';
      }).join('') || '<span class="muted">Aucun record pour l’instant.</span>') + '</div></section>' +
      '<section class="section"><div class="kicker">SAUVEGARDE</div><h2 class="h2">Ta partie</h2><p class="lead">Ta partie est enregistrée dans ce navigateur. Exporte-la pour la garder ou la transférer sur un autre appareil.</p>' +
      '<div class="row"><button class="btn" id="exp">Exporter (.json)</button><label class="btn ghost">Importer…<input type="file" id="imp" accept=".json,application/json" class="hidden"></label><button class="btn ghost" id="rst">Recommencer de zéro</button></div></section>';
    B.$('#psg', el).onclick = function () {
      var v = B.$('#ps', el).value.trim().slice(0, 24);
      if (!v) return B.toast('Choisis un pseudo', 'bad');
      d.pseudo = v; d.pseudoSet = true; S.save(); B.toast('Pseudo enregistré', 'good'); B.refreshHeader(); B.route();
    };
    B.$('#exp', el).onclick = function () {
      var blob = new Blob([S.export()], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pellicule-sauvegarde-' + B.today() + '.json'; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    };
    B.$('#imp', el).onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      f.text().then(function (txt) {
        try { S.import(txt); B.toast('Sauvegarde importée', 'good'); B.refreshHeader(); B.route(); } catch (err) { B.toast(B.esc(err.message), 'bad'); }
      });
    };
    B.$('#rst', el).onclick = function () {
      B.confirm('Effacer toute ta progression (cartes, pop-corn, missions) ? C’est définitif, pense à exporter avant.', 'Tout effacer').then(function (ok) {
        if (ok) { S.reset(); S.load(); B.refreshHeader(); location.hash = '#/'; B.route(); }
      });
    };
  };

  // ---------------------------------------------------------------- Renaissance
  function renConditions() {
    var d = S.data, by = S.ownedByRarity(), N = Cat.countByRarity;
    var lvl = d.ren.level;
    var f = Math.min(0.9, 0.5 + lvl * 0.1);
    var needs = [
      ['Communes différentes', by[0], Math.ceil(N[0] * f)],
      ['Peu communes différentes', by[1], Math.ceil(N[1] * f)],
      ['Rares différentes', by[2], Math.ceil(N[2] * f * 0.8)],
      ['Épiques différentes', by[3], Math.ceil(N[3] * f * 0.6)],
      ['Légendaires différentes', by[4], Math.ceil(N[4] * f * 0.3)],
      ['Mythiques différentes', by[5], Math.min(N[5], 10 + lvl * 5)],
      ['Boosters ouverts dans ce cycle', d.opened.cycle, 1500]
    ].map(function (x) { return { t: x[0], v: x[1], goal: Math.max(1, x[2]) }; });
    var selling = d.market.mine.length + d.market.orders.length;
    needs.push({ t: 'Rien en vente ni en ordre d’achat', v: selling ? 0 : 1, goal: 1, bool: true });
    return needs;
  }
  B.views.renaissance = function (el) {
    el.dataset.title = 'Renaissance';
    var d = S.data, needs = renConditions();
    var ok = needs.every(function (n) { return n.v >= n.goal; });
    var met = needs.filter(function (n) { return n.v >= n.goal; }).length;
    el.innerHTML = '<div class="kicker">RENAISSANCE · <span class="slate">LE REMAKE</span></div><h1 class="h1">Renaissance</h1>' +
      '<div class="row" style="margin-bottom:18px"><span class="chip on">Niveau ' + d.ren.level + '</span><span class="chip">Renommée ' + B.fmt(d.ren.renommee) + '</span><span class="chip">Chance Director’s Cut ×' + Math.min(5, d.ren.level) + '</span></div>' +
      '<p class="lead">Repars de zéro, garde l’essentiel, et multiplie ta chance de tirer des cartes <b>Director’s Cut</b> à chaque niveau (jusqu’à ×5).</p>' +
      '<div class="grid2"><div class="panel"><h3 class="h3">Ta route vers la Renaissance ' + (d.ren.level + 1) + '</h3><p class="small muted">' + met + ' sur ' + needs.length + ' conditions remplies</p>' +
      needs.map(function (n) {
        return '<div class="row between" style="padding:6px 0;border-bottom:1px solid var(--line)"><span>' + (n.v >= n.goal ? '✓ ' : '✕ ') + B.esc(n.t) + '</span>' + (n.bool ? '' : '<b class="mono">' + B.fmt(Math.min(n.v, n.goal)) + ' / ' + B.fmt(n.goal) + '</b>') + '</div>';
      }).join('') + '<div style="margin-top:14px"><button class="btn red" id="reborn"' + (ok ? '' : ' disabled') + '>Renaître</button>' + (ok ? '' : ' <span class="small muted">Pas encore : il te manque ce qui est en ✕.</span>') + '</div></div>' +
      '<div class="panel"><h3 class="h3">Ce qui repart, ce qui reste</h3><p><b>Repart à zéro :</b> Communes, Peu communes, Rares et Épiques. Elles sont recyclées au tarif habituel.</p>' +
      '<p><b>Tu gardes :</b> Légendaires, Mythiques, cartes Director’s Cut, pop-corn, tickets, succès et Renommée.</p>' +
      '<h3 class="h3" style="margin-top:16px">Les cartes Director’s Cut</h3><p class="muted">Certaines cartes sortent en version longue, avec un cadre spécial. On ne sait jamais lesquelles : on le découvre à l’ouverture d’un booster. Il faut avoir fait au moins une Renaissance pour en tirer.</p></div></div>';
    B.$('#reborn', el).onclick = function () {
      B.confirm('Renaître ? Tes Communes, Peu communes, Rares et Épiques seront recyclées.', 'Renaître').then(function (yes) {
        if (!yes) return;
        var gain = 0;
        Object.keys(d.cards).forEach(function (id) {
          var c = Cat.byId[id]; if (!c || c.rarity >= 4) return;
          gain += Cat.RARITIES[c.rarity].recycle * d.cards[id];
          delete d.cards[id];
        });
        d.popcorn += gain; d.ren.level++; d.opened.cycle = 0;
        S.save(); B.refreshHeader();
        B.toast('Renaissance ' + d.ren.level + ' ! +' + B.fmt(gain) + ' 🍿', 'good');
        B.route();
      });
    };
  };

  // ---------------------------------------------------------------- raretés
  B.views.rarities = function (el) {
    el.dataset.title = 'Raretés';
    var desc = ['Cadre gris mat, aucun effet.', 'Cadre vert, filet lumineux.', 'Cadre bleu, halo externe léger.', 'Cadre violet, premier reflet holo animé.', 'Cadre or brossé, holo et forte lueur.', 'Cadre arc-en-ciel, holo intégral.'];
    // rangs de popularité réels (films) pour chaque rareté
    var lo = [0, 0, 0, 0, 0, 0], hi = [0, 0, 0, 0, 0, 0];
    Cat.films.forEach(function (f) { var r = f.rarity; if (!lo[r] || f.kindRank < lo[r]) lo[r] = f.kindRank; if (f.kindRank > hi[r]) hi[r] = f.kindRank; });
    var pop = Cat.RARITIES.map(function (R, i) { return 'films classés #' + B.fmt(lo[i]) + ' à #' + B.fmt(hi[i]); });
    var ex = Cat.RARITIES.map(function (R, i) { return Cat.boosterById.mix.byR[i][0]; });
    el.innerHTML = '<div class="kicker">SYSTÈME DE RARETÉ</div><h1 class="h1">De Commune à Mythique</h1>' +
      '<p class="lead">La rareté d’une carte dépend de sa popularité : plus un film est connu dans le monde (nombre de Wikipédias qui en parlent, récompenses, box-office), plus sa carte est rare. Les sommets sont plafonnés : 250 Mythiques, 750 Légendaires, 2 500 Épiques et 12 000 Rares, le reste se partage entre Peu communes et Communes. Seuls les films qui ont une affiche ont une carte.</p>' +
      '<div class="cards" style="--cw:190px">' + Cat.RARITIES.map(function (R, i) {
        var c = ex[i];
        return '<div>' + (c ? B.cardHTML(c, { link: true }) : '') + '<div style="margin-top:8px"><span class="rname" style="--rc:' + R.color + '">' + R.name + '</span><div class="small muted">Popularité : ' + pop[i] + '<br>' + desc[i] + '<br>' + B.fmt(Cat.countByRarity[i]) + ' cartes</div></div></div>';
      }).join('') + '</div>' +
      '<div class="grid2 section"><div class="panel"><h3 class="h3">Composition d’un booster</h3><p>5 cartes par booster.</p><dl class="kv"><dt>Cartes 1 à 3</dt><dd>Commune ou mieux</dd><dt>Carte 4</dt><dd>Peu commune ou mieux</dd><dt>Carte 5</dt><dd>Rare ou mieux, garantie</dd></dl>' +
      '<h3 class="h3" style="margin-top:14px">Chances par booster</h3><table class="table">' + (function () {
        var T = Cat.SLOTS, slots = [T.base, T.base, T.base, T.s4, T.s5];
        return Cat.RARITIES.map(function (R, r) {
          if (r < 2) return '';
          var none = slots.reduce(function (m, t) { var p = 0; for (var k = r; k < 6; k++) p += t[k]; return m * (1 - p); }, 1);
          var p1 = 1 - none, every = p1 > 0 ? Math.round(1 / p1) : 0;
          return '<tr><td><span class="rname" style="--rc:' + R.color + '">' + R.name + ' ou mieux</span></td><td><b>' + (p1 * 100).toFixed(p1 < .01 ? 2 : 1).replace('.', ',') + ' %</b></td><td class="muted">≈ 1 booster sur ' + B.fmt(every) + '</td></tr>';
        }).join('');
      })() + '</table><p class="small muted">Hors booster doré (1 sur 10) et pitié. Dans une ouverture, les cartes se révèlent de la plus commune à la plus rare.</p>' +
      '<p><b>Pitié :</b> au 250e booster sans Mythique, la 5e carte est forcément Mythique. Le compteur repart à zéro à chaque Mythique.</p>' +
      '<p><b>Booster doré :</b> chaque 10e booster standard contient une Épique ou mieux. Le pack du jour est toujours doré.</p>' +
      '<p><b>Booster divin :</b> 1 chance sur 2 000 d’avoir 5 Épiques ou mieux d’un coup, dont une Mythique garantie.</p></div>' +
      '<div class="panel"><h3 class="h3">Recyclage : doublons → pop-corn</h3><table class="table">' + Cat.RARITIES.map(function (R) { return '<tr><td><span class="rname" style="--rc:' + R.color + '">' + R.name + '</span></td><td><b>' + R.recycle + ' 🍿</b></td><td class="muted">' + R.points + ' pt de collection</td></tr>'; }).join('') + '</table>' +
      '<p class="small muted">Tu gardes toujours un exemplaire de chaque carte. Recycle depuis ta collection.</p>' +
      '<h3 class="h3">Dos de carte</h3><div style="width:130px">' + B.cardBackHTML(38) + '</div><p class="small muted">Bobine dorée, sceau P. Il prend la teinte du booster, jamais celle de la rareté.</p></div></div>';
  };

  // ---------------------------------------------------------------- infos & règles
  B.views.infos = function (el) {
    el.dataset.title = 'Règles & infos';
    var m = Cat.raw.meta || {};
    el.innerHTML = '<div class="kicker">RÈGLES · <span class="slate">GÉNÉRIQUE</span></div><h1 class="h1">Règles & infos</h1>' +
      '<div class="grid2"><div class="panel"><h3 class="h3">Comment jouer</h3>' +
      '<p>Tu reçois un booster gratuit toutes les 10 minutes (jusqu’à 10 en stock), plus le pack du jour. Chaque booster contient 5 cartes de films, révélées de la plus commune à la plus rare. Les acteurs, réalisateurs, scénaristes et compositeurs apparaissent sur les fiches des films et dans les albums.</p>' +
      '<p>Complète des albums (sagas, filmographies, castings), recycle tes doublons en pop-corn, achète et vends au marché, joue aux mini-jeux pour gagner des tickets, et fais une Renaissance quand ta collection est bien remplie.</p>' +
      '<p><b>Stats :</b> chaque carte a des PV, une attaque, une défense et une vitesse calculées à partir de vraies données (popularité, prix et nominations, box-office, durée, carrière) puis multipliées selon la rareté.</p></div>' +
      '<div class="panel"><h3 class="h3">Ce qui est simulé</h3><p>Pellicule tourne entièrement dans ton navigateur, sans serveur : ta partie est enregistrée localement. Les vendeurs et enchérisseurs du marché sont des personnages simulés. Les échanges entre vrais amis passent par des codes à copier-coller.</p>' +
      '<p>Le jeu est fait pour s’amuser : pas d’argent réel, pas de vente de cartes ou de comptes.</p></div></div>' +
      '<div class="panel section"><h3 class="h3">Les données</h3><p>Tous les films et leurs équipes viennent de <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a>, la base de connaissances libre de Wikimedia (licence CC0). Les affiches viennent de TMDB (chemins stockés dans le catalogue, images servies par le CDN de TMDB) et de Wikimedia Commons (images libres). Seuls les films avec une affiche sont gardés comme cartes.</p>' +
      '<dl class="kv"><dt>Catalogue</dt><dd>' + B.fmt(Cat.films.length) + ' films avec affiche · ' + B.fmt(Cat.total) + ' cartes · ' + B.fmt(Cat.people.length) + ' personnes citées</dd>' +
      '<dt>Construit le</dt><dd>' + (m.built ? new Date(m.built).toLocaleString('fr-FR') : '—') + '</dd><dt>Seuil de popularité</dt><dd>' + (m.minSitelinks || '?') + ' Wikipédias minimum</dd>' +
      '<dt>Source chargée</dt><dd>' + (B.catalogSource === 'local' ? 'catalogue construit dans ce navigateur' : 'catalogue fourni avec le site') + '</dd></dl>' +
      '<p><a href="#/catalogue">Gérer le catalogue →</a></p></div>';
  };

  // ---------------------------------------------------------------- configuration du catalogue
  B.views.setup = function (el) {
    el.dataset.title = 'Catalogue';
    var P = window.PelliculeBuilder ? window.PelliculeBuilder.PRESETS : {};
    var have = Cat.ready;
    var sel = have ? 'complet' : 'standard';
    el.innerHTML = '<div class="setup"><div class="kicker">CATALOGUE · <span class="slate">LA SALLE DES MACHINES</span></div><h1 class="h1">' + (have ? 'Le catalogue' : 'Bienvenue dans Pellicule') + '</h1>' +
      (have ? '<p class="lead">Catalogue actuel : <b>' + B.fmt(Cat.films.length) + ' films</b> et <b>' + B.fmt(Cat.people.length) + ' personnes</b> (' + (B.catalogSource === 'local' ? 'construit dans ce navigateur' : 'fourni avec le site') + '). Tu peux le reconstruire depuis Wikidata pour avoir plus de films ou des données plus fraîches. Ta collection est conservée (les cartes sont identifiées par leur numéro Wikidata).</p>'
        : '<p class="lead">Aucun catalogue n’est encore chargé. Pellicule va le construire directement depuis <b>Wikidata</b> (gratuit, sans compte). Plus il y a de films, plus c’est long. Le catalogue est ensuite gardé dans ton navigateur.</p>') +
      '<div class="presets" id="pr">' + Object.keys(P).filter(function (k) { return k !== 'demo'; }).map(function (k) {
        return '<button class="preset' + (k === sel ? ' on' : '') + '" data-k="' + k + '"><b>' + P[k].label + '</b><span class="small muted">' + P[k].approx + '</span><br><span class="small dim">films cités dans ≥ ' + P[k].minSitelinks + ' Wikipédias</span></button>';
      }).join('') + '</div>' +
      '<div class="row" style="margin-top:16px"><button class="btn lg" id="build">Construire le catalogue</button>' +
      (have && B.catalogSource === 'local' && (window.PELLICULE_CATALOG_JSON || window.PELLICULE_CATALOG) ? '<button class="btn ghost" id="useBundled">Revenir au catalogue du site</button>' : '') + '</div>' +
      '<div class="panel hidden" id="prog" style="margin-top:18px"><div class="row between"><b id="pmsg">Démarrage…</b><span class="mono small" id="ptime"></span></div><div class="bar" style="margin-top:10px"><i id="pbar" style="width:0%"></i></div><div class="progress-log" id="plog"></div></div>' +
      '<p class="small muted" style="margin-top:20px">Astuce : pour éviter cette attente à tout le monde, lance <code>node tools/build-catalog.cjs</code> (ou laisse GitHub Actions le faire) : le catalogue est alors livré avec le site.</p></div>';
    B.$$('.preset', el).forEach(function (b) { b.onclick = function () { sel = b.dataset.k; B.$$('.preset', el).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    var ub = B.$('#useBundled', el);
    if (ub) ub.onclick = function () { localStorage.setItem('pellicule.catalog.source', 'bundled'); location.reload(); };
    var phases = ['liste', 'films', 'titres', 'personnes', 'noms', 'libellés', 'compactage', 'fini'];
    B.$('#build', el).onclick = function () {
      if (!window.PelliculeBuilder) return B.toast('Module de construction introuvable', 'bad');
      var btn = this; btn.disabled = true; B.$$('.preset', el).forEach(function (x) { x.disabled = true; });
      B.$('#prog', el).classList.remove('hidden');
      var t0 = Date.now();
      var tm = setInterval(function () { var n = B.$('#ptime'); if (n) n.textContent = B.duration(Date.now() - t0); }, 1000);
      var logEl = B.$('#plog', el);
      window.PelliculeBuilder.build({
        preset: sel,
        onProgress: function (e) {
          var pm = B.$('#pmsg'); if (!pm) return;
          if (e.msg) pm.textContent = e.msg;
          if (e.phase) {
            var pi = phases.indexOf(e.phase), frac = e.total ? e.done / e.total : 0;
            B.$('#pbar').style.width = Math.min(100, (pi + frac) / (phases.length - 1) * 100) + '%';
          } else if (e.msg) logEl.insertAdjacentHTML('afterbegin', '<div>' + B.esc(e.msg) + '</div>');
        }
      }).then(function (cat) {
        clearInterval(tm);
        B.$('#pmsg').textContent = 'Enregistrement…';
        return B.idbSet('catalog', cat).catch(function () { B.toast('Catalogue non enregistré (stockage indisponible) : il sera perdu en fermant la page', 'bad'); }).then(function () {
          localStorage.setItem('pellicule.catalog.source', 'local');
          B.catalogSource = 'local';
          B.toast(B.fmt(cat.f.length) + ' films chargés !', 'good');
          location.hash = '#/';
          B.start(cat);
        });
      }).catch(function (err) {
        clearInterval(tm);
        btn.disabled = false;
        B.$('#pmsg').innerHTML = '<span style="color:var(--red2)">Échec : ' + B.esc(err.message) + '</span> — Wikidata est peut-être surchargé, réessaie dans quelques minutes.';
      });
    };
  };

  // ---------------------------------------------------------------- réglages (affiches TMDB)
  B.views.settings = function (el) {
    el.dataset.title = 'Réglages';
    var st = B.Img.stats(), key = B.Img.key();
    el.innerHTML = '<div class="kicker">RÉGLAGES</div><h1 class="h1">Réglages</h1>' +
      '<div class="grid2" style="margin-top:20px"><div class="panel"><h3 class="h3">Affiches des films</h3>' +
      '<p class="mut">Les cartes de films affichent leur affiche. ' + B.fmt(st.tmdb) + ' films ont déjà une affiche TMDB et ' + B.fmt(st.commons) + ' une image libre de Wikimedia Commons, sur ' + B.fmt(st.films) + ' films.</p>' +
      '<p class="mut">Pour charger les affiches manquantes, colle une clé API TMDB gratuite (<a class="link-acc" target="_blank" rel="noopener" href="https://www.themoviedb.org/settings/api">themoviedb.org → Paramètres → API</a>). Elle reste dans ce navigateur.</p>' +
      '<div class="row"><input type="password" id="tk" class="grow" placeholder="Clé API v3 ou jeton de lecture v4" value="' + B.esc(key) + '"><button class="btn" id="tks">Enregistrer</button></div>' +
      (B.Img.badKey ? '<p style="color:var(--acc)">TMDB a refusé cette clé.</p>' : '') +
      '<p class="sm dim" style="margin-top:12px">This product uses the TMDB API but is not endorsed or certified by TMDB.</p></div>' +
      '<div class="panel"><h3 class="h3">Ta partie</h3><p class="mut">Ta partie est enregistrée dans ce navigateur.</p><div class="row"><button class="btn ghost" id="exp">Exporter</button><a class="btn ghost" href="#/profil">Importer / réinitialiser</a></div></div></div>';
    B.$('#tks', el).onclick = function () { B.Img.setKey(B.$('#tk', el).value); B.Img.badKey = false; B.toast('Clé enregistrée : les affiches vont se charger au fil de la navigation', 'good'); B.route(); };
    B.$('#exp', el).onclick = function () { B.exportSave(); };
  };
})(window.Pellicule = window.Pellicule || {});
