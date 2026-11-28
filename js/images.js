/* Pellicule — affiches des films
 *
 * Ordre de priorité :
 *  1. affiche TMDB déjà connue (chemin stocké dans le catalogue par tools/fetch-posters.cjs,
 *     ou appris dans le navigateur avec une clé TMDB) → servie par le CDN image.tmdb.org ;
 *  2. affiche ou image libre de Wikimedia Commons (licence libre, sans clé) ;
 *  3. visuel généré (couleurs du genre).
 * Comme Kyara (cards/sm et cards/lg), deux tailles : « sm » pour les grilles, « lg » pour les grandes cartes.
 * Les personnes n'ont pas de photo : leurs cartes gardent un portrait graphique.
 */
(function (B) {
  'use strict';
  var Img = B.Img = {};
  var TMDB_IMG = 'https://image.tmdb.org/t/p/';
  var SIZES = { sm: 'w342', lg: 'w780' };
  var paths = {};        // tmdbId -> poster_path appris côté navigateur
  var pending = {}, queue = [], running = 0;
  var cfg = window.PELLICULE_CONFIG || {};

  Img.key = function () {
    try { return localStorage.getItem('pellicule.tmdb.key') || cfg.tmdbKey || ''; } catch (e) { return cfg.tmdbKey || ''; }
  };
  Img.setKey = function (k) {
    try { if (k) localStorage.setItem('pellicule.tmdb.key', k.trim()); else localStorage.removeItem('pellicule.tmdb.key'); } catch (e) { }
  };

  Img.init = function () {
    return (B.idbGet ? B.idbGet('tmdbPaths') : Promise.resolve(null)).then(function (p) { if (p) paths = p; }).catch(function () { });
  };
  var saveTimer = null;
  function savePaths() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { if (B.idbSet) B.idbSet('tmdbPaths', paths).catch(function () { }); }, 2000);
  }

  function commons(name, w) {
    return 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(name) + '?width=' + w;
  }

  // URL de l'affiche d'une carte, ou null
  Img.url = function (c, size) {
    if (!c || c.kind !== 'film') return null;
    size = size || 'sm';
    var p = c.poster || (c.tmdb && paths[c.tmdb]);
    if (p) return TMDB_IMG + SIZES[size] + p;
    if (c.tmdb && Img.key() && paths[c.tmdb] === undefined) request(c.tmdb);
    if (c.commons) return commons(c.commons, size === 'lg' ? 600 : 320);
    return null;
  };
  Img.has = function (c) { return !!Img.url(c, 'sm'); };

  // ---------------------------------------------------------------- TMDB à la volée (clé du joueur)
  function request(id) {
    if (pending[id]) return;
    pending[id] = 1; queue.push(id); pump();
  }
  function pump() {
    while (running < 6 && queue.length) {
      var id = queue.shift(); running++;
      fetchPath(id).then(function (r) {
        paths[r.id] = r.path || null; savePaths(); apply(r.id);
      }).catch(function () { }).then(function () { running--; pump(); });
    }
  }
  function fetchPath(id) {
    var key = Img.key();
    var v4 = key.length > 60;
    var url = 'https://api.themoviedb.org/3/movie/' + id + '?language=fr-FR' + (v4 ? '' : '&api_key=' + encodeURIComponent(key));
    var opt = v4 ? { headers: { Authorization: 'Bearer ' + key } } : {};
    return fetch(url, opt).then(function (r) {
      if (r.status === 401) { Img.badKey = true; throw new Error('clé TMDB refusée'); }
      return r.ok ? r.json() : null;
    }).then(function (j) {
      if (j && !j.poster_path && j.id) {
        // pas d'affiche française : on prend l'affiche par défaut
        return fetch('https://api.themoviedb.org/3/movie/' + id + (v4 ? '' : '?api_key=' + encodeURIComponent(key)), opt)
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j2) { return { id: id, path: j2 && j2.poster_path }; });
      }
      return { id: id, path: j && j.poster_path };
    });
  }
  // met à jour les cartes déjà affichées
  function apply(id) {
    if (!paths[id]) return;
    B.$$('.card[data-tmdb="' + id + '"]').forEach(function (el) {
      var c = B.Cat.byId[el.dataset.id]; if (!c) return;
      var big = el.classList.contains('lg');
      var img = el.querySelector('img.ph');
      var src = Img.url(c, big ? 'lg' : 'sm');
      if (!img) { img = document.createElement('img'); img.className = 'ph'; img.alt = ''; img.loading = 'lazy'; img.onerror = Img.onError; el.querySelector('.cv').appendChild(img); }
      img.src = src; el.classList.add('has-img');
    });
  }
  Img.onError = function () {
    var card = this.closest('.card');
    if (card) card.classList.remove('has-img');
    this.remove();
  };
  window.__pelImgErr = Img.onError;

  Img.stats = function () {
    var films = B.Cat.films, t = 0, c = 0, any = 0;
    films.forEach(function (f) {
      if (f.poster || paths[f.tmdb]) t++;
      else if (f.commons) c++;
    });
    any = t + c;
    return { films: films.length, tmdb: t, commons: c, any: any, learned: Object.keys(paths).length };
  };
})(window.Pellicule = window.Pellicule || {});
