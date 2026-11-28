# 🎬 Pellicule — boosters de cartes de cinéma

Un jeu de cartes à collectionner dans le navigateur, inspiré des mécaniques de Kyara, mais pour le cinéma :
**93 194 films** et **38 700 talents** (acteurs, actrices, réalisation, scénario, musique), soit plus de **130 000 cartes**, tirés de [Wikidata](https://www.wikidata.org) (licence CC0).

Tout tourne côté navigateur : aucun serveur, aucune dépendance, aucune étape de build. La partie est enregistrée localement.

## Jouer

- **En local** : double-clique sur `index.html` (Chrome, Edge, Firefox). Le catalogue est déjà inclus dans `data/catalog.js`.
- **En ligne** : https://syphaxhdr.github.io/pellicule/ (GitHub Pages, publié par `.github/workflows/pages.yml` à chaque push sur `main`).

## Ce qu’il y a dedans

| Kyara | Pellicule |
|---|---|
| Boosters gratuits toutes les 10 min (stock de 10) | Pareil : Mix ciné, Films, Acteurs & actrices, Réalisation, Scénario, Musique de film, 16 genres, 7 époques |
| Pack du jour, édition limitée, boutique | Pack du jour (Épique+ garantie), « Sorties de l’année », Premium et Tapis rouge en pop-corn |
| 6 raretés selon la popularité | Commune → Mythique selon le nombre de Wikipédias et les récompenses ; sommets plafonnés (250 films / 150 personnes Mythiques) |
| Composition 5 cartes, Rare+ garantie, pitié 250, doré tous les 10, divin 1/2000 | Identique |
| Recyclage des doublons en chakra | Recyclage en pop-corn (1/1/3/10/40/150) |
| Wiki verrouillé jusqu’à l’obtention | Fiches : casting, équipe, saga, box-office, prix, filmographie, chances par booster, cote au marché |
| Albums par univers | Albums : sagas, filmographies de réalisation, castings |
| Marché : achat, vente, enchères, échanges, ordres d’achat | Marché simulé (PNJ) + échanges entre vrais amis par code |
| Missions : connexion 7 jours, premiers pas, du jour, de la semaine, 34 succès | Identique (34 succès) |
| Salle de jeux + tickets d’arcade + boss de la semaine | 8 mini-jeux : Main du jour, Raid (du jour / libre), Quel film ?, Casting express, Le plus populaire ?, Chronologie, Pellicule 21, Mémoire ; comptoir à tickets ; boss et boss secret |
| Renaissance + cartes Éveil | Renaissance + cartes **Director’s Cut** |
| Classement | Prestige, Renommée, titres (Figurant → Monument du cinéma), records |

### Stats des cartes

Chaque carte a des **PV, Attaque, Défense, Vitesse** calculés depuis les vraies données, puis multipliés par la rareté :

- **Films** : PV ← popularité et durée · Attaque ← prix, nominations, box-office · Défense ← durée · Vitesse ← année de sortie
- **Personnes** : PV ← popularité et nombre de films · Attaque ← prix et carrière · Défense ← filmographie · Vitesse ← génération

Dans le Raid, une équipe gagne +15 % d’attaque par **lien de casting** (un film et quelqu’un qui y a travaillé, ou deux personnes d’un même film) et +10 % si 3 cartes partagent un genre.

## Affiches des films

Comme Kyara qui sert ses cartes en deux tailles (`cards/sm`, `cards/lg`), chaque film a son affiche en petite (`w342`) et grande (`w780`) taille, servie par le CDN de TMDB. Le catalogue ne stocke que le chemin de l’affiche.

1. Crée une clé API gratuite sur https://www.themoviedb.org/settings/api
2. Ajoute-la au dépôt : `gh secret set TMDB_API_KEY` (ou *Settings → Secrets and variables → Actions*)
3. Lance `gh workflow run Affiches` : environ 90 000 affiches sont récupérées, commitées, puis le site se republie.

Sans clé, les films avec une affiche libre sur Wikimedia Commons l’affichent quand même, et un joueur peut coller sa propre clé dans *Réglages*. Les personnes n’ont pas de photo (portrait graphique).

« This product uses the TMDB API but is not endorsed or certified by TMDB. »

## Mettre à jour le catalogue

```bash
node tools/build-catalog.cjs                     # « maximum » : ~93 000 films, 15-25 min
node tools/build-catalog.cjs --preset standard   # ~20 000 films, 3-5 min
```

Ou lance le workflow **« Mettre à jour le catalogue »** dans l’onglet *Actions* de GitHub (il tourne aussi automatiquement le 1er de chaque mois). Le jeu peut aussi reconstruire un catalogue directement dans le navigateur (menu → *Catalogue de films*).

Les cartes sont identifiées par leur numéro Wikidata (`f25188` = Inception) : une mise à jour du catalogue ne casse pas les sauvegardes.

## Structure

```
index.html            page unique
css/style.css         tout le style
js/builder.js         construction du catalogue depuis Wikidata (navigateur + Node)
js/catalog.js         cartes, raretés, stats, albums, boosters, tirages
js/state.js           sauvegarde locale
js/cards.js           rendu des cartes
js/views-*.js         pages (boosters, collection & fiches, profil, raretés…)
js/market.js          marché simulé et échanges par code
js/missions.js        missions, série de connexion, succès
js/games.js           mini-jeux, boss, comptoir
data/catalog.js       catalogue généré (18 Mo)
tools/build-catalog.cjs   script Node de génération
tests/smoke.cjs       test de fumée Playwright
```

## Limites connues

- Pas de serveur : le marché est simulé et le classement ne compare que tes propres records. Pour un vrai multijoueur, il faudrait un backend (Supabase, Firebase…).
- Pas de photos de personnes : leurs cartes ont un portrait graphique.
- Les données viennent de Wikidata telles quelles : quelques bizarreries sont possibles (dates, genres).

Données : Wikidata, CC0. Pellicule n’est affilié ni à Kyara ni à Wikimedia.
