#!/usr/bin/env node
/*
 * Construit data/catalog.js depuis Wikidata (Node 18+, aucune dépendance).
 *
 *   node tools/build-catalog.cjs                     # preset « maximum » (~90 000 films, 15-25 min)
 *   node tools/build-catalog.cjs --preset standard   # ~20 000 films
 *   node tools/build-catalog.cjs --from catalog.json # convertit un catalogue déjà construit
 *
 * Presets : rapide, standard, complet, maximum (voir js/builder.js).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const Builder = require('../js/builder.js');

const args = process.argv.slice(2);
function arg(name, def) {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
}
const preset = arg('preset', 'maximum');
const from = arg('from', null);
const out = path.join(__dirname, '..', 'data', 'catalog.js');

function write(cat) {
  // les personnes sans carte n'ont pas besoin de description (allège le fichier)
  // les personnes n'ont plus de carte (pas de photos de vraies personnes) : seuls les films en ont
  cat.p.forEach(function (p) { p[10] = 0; p[2] = ''; });
  // garde les affiches TMDB déjà trouvées par le workflow Affiches (sinon le jeu perdrait ses images)
  try {
    const old = fs.readFileSync(out, 'utf8');
    const m = old.match(/PELLICULE_CATALOG_JSON = (".*");/s);
    if (m) {
      const prev = JSON.parse(JSON.parse(m[1]));
      const byQ = new Map(prev.f.map(function (f) { return [f[0], f]; }));
      let kept = 0;
      cat.f.forEach(function (f) {
        const o = byQ.get(f[0]);
        if (!o) return;
        if (!f[18] && o[18]) { f[18] = o[18]; kept++; }
        if (!f[16] && o[16]) f[16] = o[16];
      });
      console.log('↺ ' + kept + ' affiches reprises de l’ancien catalogue');
    }
  } catch (e) { /* pas d'ancien catalogue */ }
  const json = JSON.stringify(cat);
  const js = '/* Catalogue Pellicule — généré le ' + new Date().toISOString() + ' depuis Wikidata (CC0). Ne pas modifier à la main. */\n' +
    'window.PELLICULE_CATALOG_JSON = ' + JSON.stringify(json) + ';\n';
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, js);
  console.log('✔ ' + cat.f.length + ' films, ' + cat.p.length + ' personnes, ' + cat.f.filter(function (f) { return f[17] || f[18]; }).length + ' films avec affiche → ' +
    path.relative(process.cwd(), out) + ' (' + (js.length / 1e6).toFixed(1) + ' Mo)');
}

if (from) {
  write(JSON.parse(fs.readFileSync(from, 'utf8')));
} else {
  const t0 = Date.now();
  let last = '';
  Builder.build({
    preset: preset,
    concurrency: 3,
    userAgent: 'PelliculeCatalogBuilder/1.0 (jeu de cartes de cinéma open source; Node ' + process.version + ')',
    onProgress: function (e) {
      if (e.msg && e.msg !== last) {
        last = e.msg;
        process.stdout.write('[' + Math.round((Date.now() - t0) / 1000) + ' s] ' + e.msg + '\n');
      }
    }
  }).then(write).catch(function (err) {
    console.error('✘ Échec : ' + err.message);
    process.exit(1);
  });
}
