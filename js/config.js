/* Pellicule — configuration du site.
 * tmdbKey : clé TMDB (v3) ou jeton de lecture (v4) utilisée pour charger les affiches manquantes dans le navigateur.
 * Laisse vide si tu lances tools/fetch-posters.cjs (le catalogue contient alors déjà les affiches).
 * Attention : une clé mise ici est publique (visible par tous les visiteurs du site).
 */
window.PELLICULE_CONFIG = {
  tmdbKey: ''
};
