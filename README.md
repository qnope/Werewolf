# Werewolf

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

Le site est en ligne sur <https://qnope.github.io/Werewolf/>. Il est servi depuis la branche `gh-pages`, que le workflow `.github/workflows/publish.yml` recopie depuis `main` à chaque changement, une fois les tests passés.

Le site est statique : aucune installation, aucune dépendance, aucun serveur. Il fonctionne hors ligne une fois chargé.

```sh
python3 -m http.server 8000   # puis ouvrir http://localhost:8000
node --test tests/*.mjs       # tests de la logique (déroulé de la nuit, intonations, vainqueur)
```

La voix utilise la synthèse vocale du navigateur (Web Speech API). Sa qualité dépend donc des voix françaises installées sur l'appareil ; on peut en choisir une autre dans les réglages. Sur iPhone, le mode silencieux coupe la voix.

## Organisation du code

| Fichier | Rôle |
| --- | --- |
| `js/data.js` | Rôles, marques et répliques du maître du jeu |
| `js/sequence.js` | Construit le déroulé de la nuit selon les rôles choisis |
| `js/voice.js` | Synthèse vocale et intonations par rôle |
| `js/night.js` | Lecteur du déroulé (pause, retour, saut) |
| `js/winner.js` | Schéma de vérification du vainqueur |
| `js/art.js` | Illustrations SVG des rôles et des marques |
| `js/app.js` | Écrans et réglages |

Pour ajouter un rôle : une entrée dans `ROLES`, une étape dans `SCRIPT` s'il se réveille, un profil dans `PROFILES` et un dessin dans `ART`.
