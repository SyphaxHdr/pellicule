/*
 * Pellicule — constructeur de catalogue depuis Wikidata (données CC0).
 * Fonctionne dans le navigateur (window.PelliculeBuilder) et dans Node 18+ (module.exports).
 *
 * Étapes :
 *  1. liste des films (sitelinks = nombre de Wikipédias, sert de « popularité »)
 *  2. par lots de films : titres, dates, durées, genres, pays, équipe, casting, récompenses, box-office
 *  3. par lots de personnes : noms, descriptions, naissance, décès, récompenses, popularité
 *  4. libellés des genres / pays / sagas
 *  5. compactage en un objet « catalogue » léger
 */
(function (root) {
  'use strict';

  var ENDPOINT = 'https://query.wikidata.org/sparql';
  var FILM_TYPES = ['Q11424', 'Q24869', 'Q202866', 'Q29168811', 'Q93204'];
  var ANIM_TYPES = { Q202866: 1, Q29168811: 1 };
  var DOC_TYPES = { Q93204: 1 };

  var PRESETS = {
    demo:     { label: 'Démo',     minSitelinks: 90, castMin: 25, personMin: 40, approx: '≈ 300 films', castPerFilm: 6 },
    rapide:   { label: 'Rapide',   minSitelinks: 30, castMin: 12, personMin: 20, approx: '≈ 4 000 films · 1 min', castPerFilm: 10 },
    standard: { label: 'Standard', minSitelinks: 12, castMin: 9,  personMin: 14, approx: '≈ 20 000 films · 3-5 min', castPerFilm: 12 },
    complet:  { label: 'Complet',  minSitelinks: 6,  castMin: 7,  personMin: 12, approx: '≈ 55 000 films · 8-12 min', castPerFilm: 12 },
    maximum:  { label: 'Maximum',  minSitelinks: 4,  castMin: 6,  personMin: 11, approx: '≈ 90 000 films · 15-25 min', castPerFilm: 12 }
  };

  // Grands genres utilisés par le jeu (ordre = priorité pour le genre principal)
  var MACRO = [
    ['Animation', /anim|dessin anim|cartoon|stop.motion|pâte à modeler/i],
    ['Documentaire', /documentaire|documentary|docufiction/i],
    ['Horreur', /horreur|horror|slasher|zombie|gore|épouvante|vampire|found footage/i],
    ['Science-fiction', /science.fiction|cyberpunk|space opera|dystop|post.apocalyp|anticipation|voyage dans le temps|kaij/i],
    ['Fantastique', /fantasy|fantastique|merveilleux|heroic|sword and sorcery|conte/i],
    ['Musical', /comédie musicale|film musical|musical|musique|danse|dance film/i],
    ['Western', /western/i],
    ['Guerre', /guerre|war film|militaire|war drama/i],
    ['Action', /action|arts martiaux|martial|kung.fu|wuxia|super.?h[ée]ros|superhero|espionnage|spy|catastrophe|disaster/i],
    ['Thriller', /thriller|suspense|noir|policier|crime|criminel|gangster|mafia|heist|braquage|polar|détective|detective|mystère|mystery|judiciaire|legal/i],
    ['Aventure', /aventure|adventure|swashbuckler|cape et d|pirate|road movie/i],
    ['Comédie', /comédie|comedy|burlesque|parodi|satir|humour|slapstick|buddy/i],
    ['Romance', /romanti|romance|amour|sentimental/i],
    ['Famille', /famil|enfant|children|jeunesse|teen|adolescen|coming.of.age|passage à l'âge/i],
    ['Historique', /histor|biograph|biopic|péplum|epic|period|cape et/i],
    ['Drame', /drame|drama|dramatique|mélodrame|melodrama|tragédie|tragedy|social/i],
    ['Expérimental', /expériment|experimental|avant.garde|art et essai|art film|court/i]
  ];

  // séries Wikidata qui sont en fait des listes / classements, pas des sagas
  var NOT_SAGA = /meilleur|liste|list of|classement|top \d|\d{2,} (films|greatest)|greatest|BFI|AFI|BBC|Sight|Cahiers|registre|registry|criterion|collection|sélection|selection|palmarès|festival|catalogue|1001/i;

  // ------------------------------------------------------------------ utilitaires
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function qid(iri) {
    var m = /\/(Q\d+)>?$/.exec(iri) || /^(Q\d+)$/.exec(iri);
    return m ? m[1] : null;
  }
  function pid(iri) {
    var m = /\/(P\d+)>?$/.exec(iri);
    if (m) return m[1];
    if (/sitelinks/.test(iri)) return 'SL';
    return iri;
  }

  // Analyse une cellule TSV de SPARQL (IRI, littéral "…"@fr, nombre…)
  function cell(v) {
    if (v === undefined || v === '') return null;
    var c = v.charAt(0);
    if (c === '<') return { iri: v.slice(1, -1) };
    if (c === '"') {
      var out = '', i = 1;
      for (; i < v.length; i++) {
        var ch = v.charAt(i);
        if (ch === '\\') {
          var n = v.charAt(++i);
          out += n === 'n' ? '\n' : n === 't' ? '\t' : n === 'r' ? '' : n;
        } else if (ch === '"') break;
        else out += ch;
      }
      var rest = v.slice(i + 1);
      var lang = rest.charAt(0) === '@' ? rest.slice(1) : null;
      return { s: out, lang: lang, type: rest.indexOf('^^') === 0 ? rest.slice(2) : null };
    }
    var num = Number(v);
    return isNaN(num) ? { s: v } : { n: num };
  }
  function num(c) {
    if (!c) return null;
    if (c.n !== undefined) return c.n;
    if (c.s !== undefined) { var x = Number(c.s); return isNaN(x) ? null : x; }
    return null;
  }

  function parseTSV(text) {
    var lines = text.split('\n');
    var rows = [];
    for (var i = 1; i < lines.length; i++) {
      if (!lines[i]) continue;
      rows.push(lines[i].split('\t').map(cell));
    }
    return rows;
  }

  function chunk(arr, n) {
    var out = [];
    for (var i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
    return out;
  }

  function values(ids, v) {
    return 'VALUES ?' + (v || 'f') + ' {' + ids.map(function (i) { return 'wd:' + i; }).join(' ') + '}';
  }

  // ------------------------------------------------------------------ client SPARQL
  function makeClient(opts) {
    var headers = {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': 'text/tab-separated-values'
    };
    if (opts.userAgent) headers['User-Agent'] = opts.userAgent;
    var fetchFn = opts.fetch || (typeof fetch !== 'undefined' ? fetch.bind(root) : null);
    if (!fetchFn) throw new Error('fetch indisponible');
    var stats = { queries: 0, retries: 0, ms: 0 };

    function run(query, attempt) {
      attempt = attempt || 0;
      var t0 = Date.now();
      return fetchFn(ENDPOINT, { method: 'POST', headers: headers, body: 'query=' + encodeURIComponent(query) })
        .then(function (r) {
          return r.text().then(function (text) {
            stats.queries++; stats.ms += Date.now() - t0;
            if (r.status === 200) return parseTSV(text);
            var timeout = /TimeoutException|timeout/i.test(text) || r.status === 500 && Date.now() - t0 > 50000;
            var err = new Error('HTTP ' + r.status + (timeout ? ' (timeout)' : ''));
            err.status = r.status; err.timeout = timeout;
            throw err;
          });
        }, function (e) {
          var err = new Error('Réseau : ' + (e && e.message || e)); err.status = 0; throw err;
        })
        .catch(function (err) {
          if (err.timeout || attempt >= 6) throw err;
          var wait = err.status === 429 ? 15000 + attempt * 10000 : 4000 * (attempt + 1);
          stats.retries++;
          if (opts.onRetry) opts.onRetry(err, wait);
          return sleep(wait).then(function () { return run(query, attempt + 1); });
        });
    }

    // Requête par lot de VALUES : en cas de timeout, coupe le lot en deux.
    function batch(ids, make) {
      return run(make(ids)).catch(function (err) {
        if (err.timeout && ids.length > 50) {
          var h = Math.ceil(ids.length / 2);
          return batch(ids.slice(0, h), make).then(function (a) {
            return batch(ids.slice(h), make).then(function (b) { return a.concat(b); });
          });
        }
        throw err;
      });
    }
    return { run: run, batch: batch, stats: stats };
  }

  // Exécute des tâches avec une concurrence limitée
  function pool(tasks, conc, onDone) {
    var i = 0, done = 0, results = new Array(tasks.length);
    return new Promise(function (resolve, reject) {
      var failed = false;
      function next() {
        if (failed) return;
        if (done === tasks.length) return resolve(results);
        if (i >= tasks.length) return;
        var k = i++;
        tasks[k]().then(function (res) {
          results[k] = res; done++;
          if (onDone) onDone(done, tasks.length);
          next();
        }, function (e) { failed = true; reject(e); });
      }
      if (!tasks.length) return resolve(results);
      for (var c = 0; c < Math.min(conc, tasks.length); c++) next();
    });
  }

  // ------------------------------------------------------------------ libellés
  function pickLabel(store, id) {
    var e = store[id];
    if (!e) return null;
    return e.fr || e.en || e.mul || null;
  }

  function fetchLabels(client, ids, conc, progress, withDesc) {
    var labels = {}, descs = {};
    var tasks = chunk(ids, 700).map(function (part) {
      return function () {
        return client.batch(part, function (b) {
          return 'SELECT ?f ?k ?l WHERE { ' + values(b) +
            ' { ?f rdfs:label ?l BIND("l" AS ?k) }' +
            (withDesc ? ' UNION { ?f schema:description ?l BIND("d" AS ?k) }' : '') +
            ' FILTER(LANG(?l) IN ("fr","en","mul")) }';
        }).then(function (rows) {
          rows.forEach(function (r) {
            var id = qid(r[0].iri), k = r[1].s, l = r[2];
            if (!id || !l) return;
            var store = k === 'd' ? descs : labels;
            (store[id] || (store[id] = {}))[l.lang] = l.s;
          });
        });
      };
    });
    return pool(tasks, conc, progress).then(function () { return { labels: labels, descs: descs }; });
  }

  // ------------------------------------------------------------------ construction
  function build(options) {
    options = options || {};
    var preset = PRESETS[options.preset || 'standard'] || PRESETS.standard;
    var cfg = {};
    Object.keys(preset).forEach(function (k) { cfg[k] = preset[k]; });
    ['minSitelinks', 'castMin', 'personMin', 'castPerFilm'].forEach(function (k) {
      if (options[k] != null) cfg[k] = options[k];
    });
    var conc = options.concurrency || 3;
    var client = makeClient({ fetch: options.fetch, userAgent: options.userAgent, onRetry: function (e, w) {
      log('Wikidata occupé (' + e.message + '), nouvel essai dans ' + Math.round(w / 1000) + ' s…');
    } });
    var onProgress = options.onProgress || function () {};
    var t0 = Date.now();

    function log(msg) { onProgress({ msg: msg }); }
    function step(phase, done, total, msg) { onProgress({ phase: phase, done: done, total: total, msg: msg }); }

    var films = {};      // qid -> objet film brut
    var people = {};     // qid -> objet personne brut
    var filmIds;

    // 1. liste des films ------------------------------------------------------
    function listType(type) {
      var q = 'SELECT ?f ?sl WHERE { ?f wdt:P31 wd:' + type + '; wikibase:sitelinks ?sl. FILTER(?sl >= ' + cfg.minSitelinks + ') }';
      return client.run(q).catch(function (err) {
        if (!err.timeout) throw err;
        // repli : bandes de popularité
        var cuts = [cfg.minSitelinks, cfg.minSitelinks + 1, cfg.minSitelinks + 2, cfg.minSitelinks + 4, cfg.minSitelinks + 7, cfg.minSitelinks + 12, cfg.minSitelinks + 25, 100000];
        var all = [];
        var seq = Promise.resolve();
        cuts.slice(0, -1).forEach(function (a, i) {
          var b = cuts[i + 1];
          seq = seq.then(function () {
            return client.run('SELECT ?f ?sl WHERE { ?f wdt:P31 wd:' + type + '; wikibase:sitelinks ?sl. FILTER(?sl >= ' + a + ' && ?sl < ' + b + ') }')
              .then(function (rows) { all = all.concat(rows); });
          });
        });
        return seq.then(function () { return all; });
      });
    }

    var p = Promise.resolve();
    FILM_TYPES.forEach(function (type, i) {
      p = p.then(function () {
        step('liste', i, FILM_TYPES.length, 'Liste des films (' + (i + 1) + '/' + FILM_TYPES.length + ')…');
        return listType(type).then(function (rows) {
          rows.forEach(function (r) {
            var id = qid(r[0].iri); if (!id) return;
            var f = films[id] || (films[id] = { id: id, sl: num(r[1]) || 0, types: {} });
            f.types[type] = 1;
          });
        });
      });
    });

    // 2. détails des films ----------------------------------------------------
    p = p.then(function () {
      filmIds = Object.keys(films);
      step('liste', 1, 1, filmIds.length + ' films trouvés');
      var parts = chunk(filmIds, 600);
      var tasks = [];
      parts.forEach(function (part) {
        tasks.push(function () {
          return client.batch(part, function (b) {
            return 'SELECT ?f ?p ?v WHERE { ' + values(b) +
              ' VALUES ?p { wdt:P57 wdt:P58 wdt:P86 wdt:P136 wdt:P179 wdt:P495 wdt:P166 wdt:P1411 wdt:P577 wdt:P2047 wdt:P31 wdt:P4947 wdt:P3383 } ?f ?p ?v }';
          }).then(function (rows) {
            rows.forEach(function (r) {
              var f = films[qid(r[0].iri)]; if (!f) return;
              var prop = pid(r[1].iri), v = r[2];
              if (!v) return;
              switch (prop) {
                case 'P577':
                  var y = v.s ? parseInt(v.s.slice(0, 5), 10) : null;
                  if (v.s && v.s.charAt(0) === '-') y = null;
                  if (y && (!f.year || y < f.year)) f.year = y; break;
                case 'P2047': var d = num(v); if (d && d > 0 && d < 1500) f.dur = Math.max(f.dur || 0, Math.round(d)); break;
                case 'P166': (f.aw || (f.aw = {}))[v.iri] = 1; break;
                case 'P1411': (f.no || (f.no = {}))[v.iri] = 1; break;
                case 'P31': var t = qid(v.iri); if (t) f.types[t] = 1; break;
                case 'P4947': var tm = parseInt(v.s || v.n, 10); if (tm && !f.tmdb) f.tmdb = tm; break;
                case 'P3383': // affiche du film (fichier libre sur Commons) ; pas P18, souvent une photo d'acteur
                  var fm = v.iri && /FilePath\/(.+)$/.exec(v.iri);
                  if (fm && !f.cp) f.cp = decodeURIComponent(fm[1]);
                  break;
                default:
                  var id = qid(v.iri); if (!id) return;
                  var key = { P57: 'd', P58: 'w', P86: 'm', P136: 'g', P179: 's', P495: 'c' }[prop];
                  var arr = f[key] || (f[key] = []);
                  if (arr.indexOf(id) < 0) arr.push(id);
              }
            });
          });
        });
        tasks.push(function () {
          return client.batch(part, function (b) {
            return 'SELECT ?f ?v ?psl WHERE { ' + values(b) + ' ?f wdt:P161 ?v. ?v wikibase:sitelinks ?psl. FILTER(?psl >= ' + cfg.castMin + ') }';
          }).then(function (rows) {
            rows.forEach(function (r) {
              var f = films[qid(r[0].iri)]; var id = qid(r[1].iri); if (!f || !id) return;
              (f.a || (f.a = [])).push([id, num(r[2]) || 0]);
            });
          });
        });
        tasks.push(function () {
          return client.batch(part, function (b) {
            return 'SELECT ?f (MAX(?a) AS ?bo) WHERE { ' + values(b) +
              ' ?f p:P2142 ?st. ?st psv:P2142 ?q. ?q wikibase:quantityAmount ?a; wikibase:quantityUnit wd:Q4917 } GROUP BY ?f';
          }).then(function (rows) {
            rows.forEach(function (r) {
              var f = films[qid(r[0].iri)]; if (f) f.bo = Math.round(num(r[1]) || 0);
            });
          });
        });
      });
      return pool(tasks, conc, function (d, t) { step('films', d, t, 'Détails des films : ' + Math.round(d / t * 100) + ' %'); });
    });

    // 3. titres des films --------------------------------------------------------
    var filmLabels;
    p = p.then(function () {
      return fetchLabels(client, filmIds, conc, function (d, t) {
        step('titres', d, t, 'Titres des films : ' + Math.round(d / t * 100) + ' %');
      }, false).then(function (res) { filmLabels = res; });
    });

    // 4. personnes ------------------------------------------------------------------
    var personLabels;
    p = p.then(function () {
      filmIds.forEach(function (id) {
        var f = films[id];
        if (f.a) {
          f.a.sort(function (x, y) { return y[1] - x[1]; });
          f.a = f.a.slice(0, cfg.castPerFilm).map(function (x) { return x[0]; });
        }
        ['d', 'w', 'm', 'a'].forEach(function (k) {
          (f[k] || []).forEach(function (pid) {
            var pe = people[pid] || (people[pid] = { id: pid, cr: { d: 0, w: 0, m: 0, a: 0 } });
            pe.cr[k]++;
          });
        });
      });
      var ids = Object.keys(people);
      step('personnes', 0, 1, ids.length + ' personnes à documenter…');
      var tasks = chunk(ids, 700).map(function (part) {
        return function () {
          return client.batch(part, function (b) {
            return 'SELECT ?f ?p ?v WHERE { ' + values(b) +
              ' VALUES ?p { wdt:P569 wdt:P570 wdt:P166 wdt:P1411 wdt:P21 wdt:P27 wikibase:sitelinks } ?f ?p ?v }';
          }).then(function (rows) {
            rows.forEach(function (r) {
              var pe = people[qid(r[0].iri)]; if (!pe) return;
              var prop = pid(r[1].iri), v = r[2]; if (!v) return;
              switch (prop) {
                case 'SL': pe.sl = num(v) || 0; break;
                case 'P569': if (v.s && v.s.charAt(0) !== '-') pe.b = pe.b || parseInt(v.s.slice(0, 4), 10); break;
                case 'P570': if (v.s && v.s.charAt(0) !== '-') pe.dd = pe.dd || parseInt(v.s.slice(0, 4), 10); break;
                case 'P166': (pe.aw || (pe.aw = {}))[v.iri] = 1; break;
                case 'P1411': (pe.no || (pe.no = {}))[v.iri] = 1; break;
                case 'P21': var g = qid(v.iri); pe.g = g === 'Q6581072' || g === 'Q1052281' ? 2 : g === 'Q6581097' || g === 'Q2449503' ? 1 : 0; break;
                case 'P27': var c = qid(v.iri); if (c && !pe.c) pe.c = c; break;
              }
            });
          });
        };
      });
      return pool(tasks, conc, function (d, t) { step('personnes', d, t, 'Fiches des personnes : ' + Math.round(d / t * 100) + ' %'); })
        .then(function () {
          return fetchLabels(client, ids, conc, function (d, t) {
            step('noms', d, t, 'Noms et descriptions : ' + Math.round(d / t * 100) + ' %');
          }, true);
        }).then(function (res) { personLabels = res; });
    });

    // 5. libellés des genres / pays / sagas -------------------------------------------
    var miscLabels;
    p = p.then(function () {
      var set = {};
      filmIds.forEach(function (id) {
        var f = films[id];
        ['g', 's', 'c'].forEach(function (k) { (f[k] || []).forEach(function (x) { set[x] = 1; }); });
      });
      Object.keys(people).forEach(function (id) { if (people[id].c) set[people[id].c] = 1; });
      return fetchLabels(client, Object.keys(set), conc, function (d, t) {
        step('libellés', d, t, 'Genres, pays et sagas : ' + Math.round(d / t * 100) + ' %');
      }, false).then(function (res) { miscLabels = res; });
    });

    // 6. compactage --------------------------------------------------------------------
    return p.then(function () {
      step('compactage', 0, 1, 'Assemblage du catalogue…');
      var cat = compact(films, people, filmLabels, personLabels, miscLabels, cfg);
      cat.meta.preset = options.preset || 'standard';
      cat.meta.seconds = Math.round((Date.now() - t0) / 1000);
      cat.meta.queries = client.stats.queries;
      step('fini', 1, 1, cat.f.length + ' films et ' + cat.p.length + ' personnes.');
      return cat;
    });
  }

  function macroGenres(f, misc) {
    var out = [];
    function add(i) { if (out.indexOf(i) < 0) out.push(i); }
    Object.keys(f.types || {}).forEach(function (t) {
      if (ANIM_TYPES[t]) add(0);
      if (DOC_TYPES[t]) add(1);
    });
    (f.g || []).forEach(function (gid) {
      var lab = misc.labels[gid];
      if (!lab) return;
      var txt = [lab.fr, lab.en].filter(Boolean).join(' | ');
      for (var i = 0; i < MACRO.length; i++) {
        if (MACRO[i][1].test(txt)) { add(i); }
      }
    });
    out.sort(function (a, b) { return a - b; });
    // le genre « Drame » est très générique : il passe après les autres
    var di = out.indexOf(15);
    if (di >= 0 && out.length > 1) { out.splice(di, 1); out.push(15); }
    if (!out.length) out.push(15);
    return out.slice(0, 4);
  }

  function compact(films, people, filmLabels, personLabels, misc, cfg) {
    var countries = [], countryIdx = {};
    var sagas = [], sagaIdx = {};
    function cIdx(id) {
      if (!id) return -1;
      if (countryIdx[id] != null) return countryIdx[id];
      var l = pickLabel(misc.labels, id); if (!l) return -1;
      countryIdx[id] = countries.length; countries.push(l); return countryIdx[id];
    }
    function sIdx(id) {
      if (!id) return -1;
      if (sagaIdx[id] != null) return sagaIdx[id];
      var l = pickLabel(misc.labels, id); if (!l) return -1;
      sagaIdx[id] = sagas.length; sagas.push(l); return sagaIdx[id];
    }

    // personnes gardées : celles qui ont un nom
    var pList = [], pIndex = {};
    Object.keys(people).forEach(function (id) {
      var name = pickLabel(personLabels.labels, id);
      if (!name || /^Q\d+$/.test(name)) return;
      var pe = people[id];
      pe.name = name;
      pIndex[id] = pList.length;
      pList.push(pe);
    });

    var fOut = [];
    Object.keys(films).forEach(function (id) {
      var f = films[id];
      var lab = filmLabels.labels[id] || {};
      var title = lab.fr || lab.en || lab.mul;
      if (!title || /^Q\d+$/.test(title)) return;
      var alt = lab.en && lab.en !== title ? lab.en : '';
      var ppl = function (k) {
        return (f[k] || []).map(function (x) { return pIndex[x]; }).filter(function (x) { return x != null; });
      };
      var saga = -1;
      (f.s || []).some(function (sid) {
        var l = pickLabel(misc.labels, sid);
        if (!l || NOT_SAGA.test(l)) return false;
        saga = sIdx(sid); return saga >= 0;
      });
      fOut.push([
        +id.slice(1), title, alt, f.year || 0, f.dur || 0, f.sl || 0,
        macroGenres(f, misc),
        (f.c || []).slice(0, 3).map(cIdx).filter(function (x) { return x >= 0; }),
        ppl('d'), ppl('w'), ppl('m'), ppl('a'),
        saga,
        f.aw ? Object.keys(f.aw).length : 0,
        f.no ? Object.keys(f.no).length : 0,
        f.bo || 0,
        f.tmdb || 0, f.cp || '', ''
      ]);
    });

    // carte personne : assez populaire, ou réalisateur·rice récurrent·e
    var pOut = pList.map(function (pe) {
      var sl = pe.sl || 0;
      var card = sl >= cfg.personMin || (pe.cr.d >= 3 && sl >= Math.max(5, cfg.personMin / 2)) ? 1 : 0;
      var desc = personLabels.descs[pe.id] || {};
      return [
        +pe.id.slice(1), pe.name, desc.fr || desc.en || '', pe.b || 0, pe.dd || 0, sl,
        pe.aw ? Object.keys(pe.aw).length : 0, pe.no ? Object.keys(pe.no).length : 0,
        pe.g || 0, cIdx(pe.c), card
      ];
    });

    return {
      v: 1,
      meta: {
        built: new Date().toISOString(),
        source: 'Wikidata (CC0) — query.wikidata.org',
        minSitelinks: cfg.minSitelinks
      },
      genres: MACRO.map(function (m) { return m[0]; }),
      countries: countries,
      sagas: sagas,
      // films : [qid, titre, titre anglais, année, durée, popularité, genres[], pays[], réal[], scén[], musique[], casting[], saga, prix, nominations, box-office USD, id TMDB, image Commons, affiche TMDB]
      f: fOut,
      // personnes : [qid, nom, description, naissance, décès, popularité, prix, nominations, genre(1 H, 2 F), pays, carte]
      p: pOut
    };
  }

  var api = { build: build, PRESETS: PRESETS, GENRES: MACRO.map(function (m) { return m[0]; }), _parseTSV: parseTSV, _cell: cell };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PelliculeBuilder = api;
})(typeof window !== 'undefined' ? window : globalThis);
