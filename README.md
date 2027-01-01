# Werewolf

[![CI](https://github.com/qnope/Werewolf/actions/workflows/ci.yml/badge.svg)](https://github.com/qnope/Werewolf/actions/workflows/ci.yml)

Maître du jeu vocal pour les parties de **Loup-Garou pour une nuit** (édition Epic Battle) : on choisit les rôles, le téléphone raconte la nuit, puis aide à trouver le vainqueur.

Appli de fan non officielle, sans lien avec l'éditeur du jeu. Les illustrations et les intonations ont été créées pour ce projet.

## Ce que fait l'appli

- **Choix des rôles** : les 28 personnages, classés par camp, avec leur numéro de jeton. Le nombre de joueurs se calcule tout seul : une carte par joueur et trois au milieu.
- **Marques** : dès qu'un rôle à marque est choisi, l'appli liste les marques à préparer, ajoute la phase Crépuscule et la découverte des marques, et adapte les répliques du Trappeur, du Gremlin et de la Diseuse de bonne aventure.
- **Nuit racontée** : les répliques du dépliant du maître du jeu, dans l'ordre des jetons, avec pause, retour au rôle précédent et saut. Le temps d'action de chaque rôle se règle de 5 à 15 secondes.
- **Une intonation par rôle** : chaque personnage a sa hauteur de voix, son débit, sa mélodie de phrase et ses silences (voir `js/voice.js`).
- **Jour** : minuteur de discussion, puis décompte du vote.
- **Vainqueur** : le schéma de vérification, question par question, en partie classique ou en bataille épique (Village contre Loups-Garous contre Vampires).

## Utilisation

Le site est en ligne sur <https://qnope.github.io/Werewolf/>. Il est statique : aucune étape de construction, aucun serveur. Il fonctionne hors ligne une fois chargé.

La voix utilise la synthèse vocale du navigateur (Web Speech API). Sa qualité dépend donc des voix françaises installées sur l'appareil ; on peut en choisir une autre dans les réglages. Sur iPhone, le mode silencieux coupe la voix.

## Développement

```sh
npm install        # outils de développement seulement (ESLint, Playwright)
npm start          # sert le site sur http://127.0.0.1:8000
npm run lint       # qualité du code
npm test           # tests de la logique : déroulé de la nuit, intonations, vainqueur
npm run e2e        # une partie complète dans Chromium (npx playwright install chromium la première fois)
npm run check      # tout d'un coup
```

## Intégration continue

Le workflow `.github/workflows/ci.yml` tourne à chaque push, sur toutes les branches : qualité du code, tests de la logique, puis une partie complète jouée dans un navigateur. Sur `main`, si tout est vert, il publie le site en recopiant `main` sur la branche `gh-pages`, que GitHub Pages sert.

## Organisation du code

| Fichier | Rôle |
| --- | --- |
| `js/data.js` | Rôles, marques et répliques du maître du jeu |
| `js/details.js` | Fiches détaillées : pouvoir complet, victoire, conseil, phrase d'ambiance |
| `js/sequence.js` | Construit le déroulé de la nuit selon les rôles choisis |
| `js/voice.js` | Synthèse vocale et intonations par rôle |
| `js/night.js` | Lecteur du déroulé (pause, retour, saut) |
| `js/winner.js` | Schéma de vérification du vainqueur |
| `js/art.js` | Illustrations SVG des rôles et des marques |
| `js/cards.js` | Cartes à jouer en SVG : `cardFace(id, { variant })` et `cardBack()` |
| `js/app.js` | Écrans et réglages |
| `tests/` | Tests de la logique, et parcours complet dans `tests/e2e/` |
| `tools/serve.mjs` | Serveur statique local |

Pour ajouter un rôle : une entrée dans `ROLES`, une étape dans `SCRIPT` s'il se réveille, un profil dans `PROFILES`, une scène dans `SCENES` (`js/art.js`) et une fiche dans `DETAILS`.

### Cartes

`cardFace(id, { variant })` renvoie la carte d'un rôle en SVG, au format 300 × 420, en trois variantes : `full` (nom, illustration, jeton, camp, pouvoir), `mini` (sans le texte du pouvoir) et `tiny` (illustration seule, lisible dès 50 px de large). `cardBack()` renvoie le dos de carte au même format. Chaque appel fabrique ses propres identifiants : il faut rappeler la fonction pour chaque carte affichée.
