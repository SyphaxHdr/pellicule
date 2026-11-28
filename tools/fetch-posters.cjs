#!/usr/bin/env node
/*
 * Ajoute au catalogue le chemin de l'affiche TMDB de chaque film (affiche française si elle existe).
 * Les images restent sur le CDN de TMDB (image.tmdb.org) : on ne stocke que leur chemin, comme Kyara
 * ne stocke qu'un identifiant de carte pour ses images « sm » et « lg ».
 *
 *   TMDB_API_KEY=xxxx node tools/fetch-posters.cjs            # films sans affiche seulement
 *   TMDB_API_KEY=xxxx node tools/fetch-posters.cjs --all      # tout revérifier
 *
 * Clé gratuite : https://www.themoviedb.org/settings/api (clé v3 ou jeton de lecture v4).
 * « This product uses the TMDB API but is not endorsed or certified by TMDB. »
 */
'use strict';
const fs = require('fs');
const path = require('path');

const KEY = process.env.TMDB_API_KEY || '';
if (!KEY) { console.error('✘ Variable TMDB_API_KEY manquante'); process.exit(1); }
const ALL = process.argv.includes('--all');
const file = path.join(__dirname, '..', 'data', 'catalog.js');
const src = fs.readFileSync(file, 'utf8');
const m = /window\.PELLICULE_CATALOG_JSON = (".*");\s*$/s.exec(src);
if (!m) { console.error('✘ data/catalog.js illisible'); process.exit(1); }
const cat = JSON.parse(JSON.parse(m[1]));
const header = src.slice(0, m.index);

const v4 = KEY.length > 60;
const headers = v4 ? { Authorization: 'Bearer ' + KEY } : {};
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function poster(id, lang, attempt = 0) {
  const url = 'https://api.themoviedb.org/3/movie/' + id + '?' + (lang ? 'language=' + lang + '&' : '') + (v4 ? '' : 'api_key=' + KEY);
  const r = await fetch(url, { headers });
  if (r.status === 429 && attempt < 5) { await sleep(2000 * (attempt + 1)); return poster(id, lang, attempt + 1); }
  if (r.status === 401) throw new Error('clé TMDB refusée (401)');
  if (!r.ok) return null;
  const j = await r.json();
  return j.poster_path || null;
}

(async () => {
  const todo = cat.f.filter(f => f[16] && (ALL || !f[18]));
  console.log(todo.length + ' films à interroger sur TMDB…');
  let i = 0, found = 0, done = 0;
  const t0 = Date.now();
  async function worker() {
    while (i < todo.length) {
      const f = todo[i++];
      try {
        let p = await poster(f[16], 'fr-FR');
        if (!p) p = await poster(f[16], '');
        while (f.length < 19) f.push(f.length === 16 ? 0 : '');
        f[18] = p || '';
        if (p) found++;
      } catch (e) {
        if (/401/.test(e.message)) { console.error('✘ ' + e.message); process.exit(1); }
      }
      if (++done % 2000 === 0) console.log('  ' + done + '/' + todo.length + ' (' + found + ' affiches, ' + Math.round((Date.now() - t0) / 1000) + ' s)');
    }
  }
  await Promise.all(Array.from({ length: 16 }, worker));
  const json = JSON.stringify(cat);
  fs.writeFileSync(file, header + 'window.PELLICULE_CATALOG_JSON = ' + JSON.stringify(json) + ';\n');
  const total = cat.f.filter(f => f[18]).length;
  console.log('✔ ' + found + ' affiches trouvées cette fois · ' + total + '/' + cat.f.length + ' films ont une affiche TMDB');
})();
