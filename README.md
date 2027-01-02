# Werewolf

[![CI](https://github.com/qnope/Werewolf/actions/workflows/ci.yml/badge.svg)](https://github.com/qnope/Werewolf/actions/workflows/ci.yml)

Maître du jeu vocal pour les parties de **Loup-Garou pour une nuit** (édition Epic Battle) : on choisit les rôles, le téléphone raconte la nuit, puis aide à trouver le vainqueur.

Appli de fan non officielle, sans lien avec l'éditeur du jeu. Les illustrations et les intonations ont été créées pour ce projet.

## Ce que fait l'appli

- **Choix des rôles** : les 30 personnages, classés par camp, avec leur numéro de jeton. Le nombre de joueurs se calcule tout seul : une carte par joueur et trois au milieu.
- **Scénarios** : les 31 du livret, avec leurs cartes pour chaque nombre de joueurs. On en touche un, le paquet est prêt, et on peut encore y changer une carte (voir [Les scénarios du livret](#les-scénarios-du-livret)).
- **Marques** : dès qu'un rôle à marque est choisi, l'appli liste les marques à préparer, ajoute la phase Crépuscule et la découverte des marques, et adapte les répliques du Trappeur, du Gremlin et de la Diseuse de bonne aventure.
- **Nuit racontée** : les répliques du dépliant du maître du jeu, dans l'ordre des jetons, avec pause, retour au rôle précédent et saut. Le temps d'action de chaque rôle se règle de 5 à 15 secondes.
- **Une intonation par rôle** : chaque personnage a sa hauteur de voix, son débit, sa mélodie de phrase et ses silences (voir `js/voice.js`).
- **Jour** : minuteur de discussion, puis décompte du vote.
- **Vainqueur** : le schéma de vérification, question par question, en partie classique ou en bataille épique (Village contre Loups-Garous contre Vampires).
- **En ligne** : chacun sur son téléphone, à distance, réunis par un code autour de la même table (voir plus bas).

### Les scénarios du livret

L'appli suit le livret français à la lettre, sauf dans quatre scénarios où il se trompe. Dans les trois premiers, il demande en double une carte que la boîte n'a qu'une fois.

| Scénario | Le livret | L'appli |
| --- | --- | --- |
| Confusion, à 8 et 9 joueurs | Un second Loup rêveur | Le Loup shaman |
| Incertitudes, à 9 et 10 joueurs | Un second Loup rêveur | Le Loup shaman |
| Bêtes traquées, à 9 et 10 joueurs | Un second Chasseur de fantômes | Le Copycat |
| Revenants | Deux lignes « 9 joueurs » | La seconde est celle de 10 joueurs |

Pour les deux derniers, c'est ce que dit la [règle anglaise](https://rulespal.com/one-night-ultimate-werewolf-epic-battle/rulebook). Elle a la même erreur que le livret pour les deux premiers : le Loup shaman y est un choix de l'appli.

Métamorphoses maléfiques prend les quatre cartes de loups dès 5 joueurs, alors que le Loup alpha en demande une de plus au milieu. Autour d'une vraie table, l'appli propose d'y poser une carte inutilisée, qui vaudra un Loup-Garou.

L'Anarchie tire ses cartes au hasard dans toute la boîte, avec trois Loups-Garous ou Vampires au maximum. En ligne, chaque manche a son propre tirage.

## Utilisation

Le site est en ligne sur <https://qnope.github.io/Werewolf/>. Il est statique : aucune étape de construction, aucun serveur à tenir. Autour d'une vraie table, il fonctionne hors ligne une fois chargé.

La voix utilise la synthèse vocale du navigateur (Web Speech API). Sa qualité dépend donc des voix françaises installées sur l'appareil ; on peut en choisir une autre dans les réglages. Sur iPhone, le mode silencieux coupe la voix.

## Jouer en ligne

Une personne touche « Créer une partie » et donne le code de cinq lettres ; les autres touchent « Rejoindre la partie » et l'entrent. On joue de 3 à 10. Le créateur choisit un scénario du livret, dont les cartes suivent le nombre de joueurs ; ou il compose le paquet lui-même, et l'appli lui demande une carte de plus à chaque arrivée. Ensuite, les cartes sont distribuées au hasard, la table apparaît à l'écran, et l'histoire se raconte étape par étape, au même moment chez tout le monde : la nuit, la discussion, le vote, puis le récit de ce qui s'est vraiment passé.

Un chat permet aussi de s'écrire, du salon au dénouement. Il se tait la nuit, quand tout le monde dort, et pour qui reçoit le Masque du Silence. Il ne demande aucun réglage de plus dans Firebase : les messages passent par l'appareil du créateur, comme les gestes.

Il manque du monde ? Le créateur peut ajouter des joueurs simulés dans le salon, et même jouer seul avec au moins deux d'entre eux. La nuit, ils jouent leur rôle ; le jour, ils annoncent leur carte dans le chat, vraie ou fausse, accusent et se défendent ; puis ils votent. Ce sont des règles écrites dans le code, qui s'exécutent sur l'appareil du créateur : ni compte, ni clé, ni coût, et rien à régler dans Firebase.

Pour leur parler, le chat propose le jour des phrases à trous, qu'ils comprennent : « Je suis la Sorcière et j'ai donné à Camille la carte Chasseur, prise au milieu. » On touche les mots dorés pour choisir sa carte, ce qu'on a fait de sa nuit, et avec qui. D'autres phrases servent à accuser, défendre ou interroger quelqu'un, ou à dire qu'on ne voit aucun monstre. Ils répondent, vous croient ou non, et en tiennent compte dans leur vote. Qui joue avec le Village trouve sa vraie nuit déjà écrite ; les autres partent d'une phrase vide, à eux d'inventer.

Pour se parler, l'appli a son propre vocal (voir ci-dessous). Sinon, prenez l'appel de votre choix. Dans les deux cas, mettez des écouteurs si les téléphones racontent à voix haute.

À savoir :

- L'appareil du créateur conduit la partie. Sa page doit rester ouverte ; s'il la quitte, l'histoire l'attend, et elle reprend où elle en était à son retour.
- Il détient donc toutes les cartes : quelqu'un qui sait fouiller dans son navigateur pourrait les lire. Les autres joueurs, eux, ne reçoivent que ce qui les concerne.
- Chaque étape de la nuit dure le même temps, que le rôle soit joué, endormi au milieu de la table ou déjà prêt : la durée ne trahit personne. Une action obligatoire laissée sans réponse est tirée au sort.
- Une étape de la nuit dure une vingtaine de secondes. Après l'appel, il reste 7 secondes pour agir, réglables de 5 à 30 dans le salon ; un peu moins quand la consigne est longue, puisqu'on peut agir pendant qu'elle est dite.
- Un vote peut se changer ou s'annuler. Quand tout le monde a voté, il reste cinq secondes avant la révélation.
- Si le Village, les Loups-Garous et les Vampires ont chacun un joueur à table, le deuxième plus désigné meurt aussi, même avec une seule voix, et tous ses ex æquo avec lui : c'est la règle officielle des batailles épiques. Le carnet explique chaque mort, et le tir d'un Chasseur éliminé reste fléché en rouge sur la table.
- Le joueur que pointe le Garde du corps ne peut pas mourir, ni le Maître si un autre Vampire le pointe. Le suivant meurt à sa place, s'il a au moins deux voix. Aucune règle trouvée ne précise deux cas, que l'appli tranche ainsi : cette protection arrête aussi le tir du Chasseur, et en cas d'égalité elle ne sauve que le joueur protégé. Rien ne protège, en revanche, d'un chagrin d'amour.
- Un joueur simulé ne triche pas : il ne décide qu'avec ce qu'un vrai joueur verrait à sa place. Il ne comprend que les phrases toutes prêtes : ni vos paroles, ni vos autres messages. Tant que vous n'avez pas annoncé votre carte avec l'une d'elles, il vous accorde un peu le bénéfice du doute.
- Un petit robot signale les joueurs simulés. À une table pleine, un vrai joueur qui arrive prend la place du dernier d'entre eux.
- La carte que pose le Loup alpha compte parmi celles du milieu : les rôles qui regardent ou échangent une carte du milieu peuvent la choisir, comme le prévoit la règle officielle.

### Le vocal

Il demande les règles de la base à jour (étape 3 ci-dessous) : sans elles, le bouton répond que le vocal n'est pas encore activé.

- Chacun touche « Rejoindre le vocal » et autorise son micro. Un toucher le coupe ou le rouvre ; le menu « Quitter » permet de sortir du vocal sans quitter la table.
- Les micros restent ouverts la nuit. Seul le Masque du Silence coupe celui de son joueur, pendant la discussion et le vote.
- Le petit micro près d'un joueur s'éclaire quand on l'entend, et devient rouge si la liaison avec lui est impossible.
- Le son va directement d'un téléphone à l'autre, chiffré. Les joueurs au vocal peuvent donc, en cherchant bien, voir l'adresse IP des autres.
- Chaque téléphone envoie sa voix à tous les autres : au-delà de huit environ, un réseau lent peut peiner.
- Sur certains réseaux, surtout en 4G ou 5G, deux téléphones ne peuvent pas se joindre directement. Il faut alors un relais : créer un compte gratuit chez [Metered](https://metered.ca/tools/openrelay/) (20 Go par mois), puis renseigner `RELAY_URL` dans `js/online/config.js`.
- Sur iPhone, la page doit rester à l'écran, et la voix du conteur se tait pendant le vocal : elle y couperait le micro pour de bon ([défaut de Safari, depuis iOS 27](https://bugs.webkit.org/show_bug.cgi?id=218815)). Son texte reste à l'écran. Un autre appareil qui a le même défaut est traité pareil, dès la première coupure.
- Un micro repris par le téléphone, après un appel par exemple, est redemandé tout seul.
- Les joueurs simulés n'entendent pas le vocal.

### Relier Firebase

Les joueurs se retrouvent grâce à [Firebase](https://firebase.google.com/pricing?hl=fr) (Realtime Database et connexion anonyme), dont l'offre gratuite suffit largement et ne demande pas de carte bancaire. Dans la [console Firebase](https://console.firebase.google.com) :

1. Créer un projet.
2. **Databases & Storage → Realtime Database → Create database** : choisir `europe-west1`, puis **Locked mode**.
3. Onglet **Rules** : remplacer le contenu par celui de [`database.rules.json`](database.rules.json), puis **Publish**.
4. **Security → Authentication → Sign-in method** : activer **Anonymous**.
5. **Project settings → Your apps → Web** : enregistrer une application, et recopier son objet `firebaseConfig` dans [`js/online/config.js`](js/online/config.js). Il doit contenir `databaseURL`.

Cet objet n'est pas un secret : Google le décrit comme un ensemble d'[identifiants uniques mais non secrets](https://firebase.google.com/docs/web/learn-more#config-object), visibles dans tout site qui utilise Firebase. Ce sont les règles de l'étape 3 qui protègent les parties. En revanche, une clé de compte de service ne doit jamais se trouver dans ce dépôt ; le jeu n'en a pas besoin.

### Ce que les règles garantissent

- Personne ne peut lister les parties : il faut connaître un code.
- Une carte, un choix ou une découverte ne sont lisibles que par le joueur concerné, et l'état complet que par le créateur.
- Chacun n'écrit que ses propres gestes, que le moteur vérifie un par un.
- Quand le créateur ferme la partie, tout est effacé. Une partie abandonnée peut être remplacée au bout de deux jours.

## Développement

```sh
npm install        # outils de développement seulement (ESLint, Playwright)
npm start          # sert le site sur http://127.0.0.1:8000
npm run lint       # qualité du code
npm test           # tests de la logique : déroulé de la nuit, intonations, vainqueur
npm run e2e        # une partie complète dans Chromium (npx playwright install chromium la première fois)
npm run check      # tout ce qui précède, d'un coup
npm run online     # parties en ligne à plusieurs navigateurs, avec un Firebase local (demande Java 21)
```

## Intégration continue

Le workflow `.github/workflows/ci.yml` tourne à chaque push, sur toutes les branches : qualité du code, tests de la logique, puis une partie complète jouée dans un navigateur, et des parties en ligne jouées à plusieurs navigateurs contre un Firebase local. Sur `main`, si tout est vert, il publie le site en recopiant `main` sur la branche `gh-pages`, que GitHub Pages sert.

## Organisation du code

| Fichier | Rôle |
| --- | --- |
| `js/data.js` | Rôles, marques et répliques du maître du jeu |
| `js/scenarios.js` | Scénarios du livret : leurs cartes selon le nombre de joueurs, et la liste où les choisir, commune aux deux modes |
| `js/details.js` | Fiches détaillées : pouvoir complet, victoire, conseil, phrase d'ambiance |
| `js/sequence.js` | Construit le déroulé de la nuit selon les rôles choisis |
| `js/voice.js` | Synthèse vocale et intonations par rôle |
| `js/night.js` | Lecteur du déroulé (pause, retour, saut) |
| `js/winner.js` | Schéma de vérification du vainqueur |
| `js/art.js` | Illustrations SVG des rôles et des marques |
| `js/cards.js` | Cartes à jouer en SVG : `cardFace(id, { variant })` et `cardBack()` |
| `js/app.js` | Écrans et réglages |
| `js/online/` | Mode en ligne (détail ci-dessous), chargé seulement si l'on joue en ligne |
| `tests/` | Tests de la logique, parcours complet dans `tests/e2e/`, parties en ligne dans `tests/online/` |
| `tools/serve.mjs` | Serveur statique local |

Pour ajouter un rôle : une entrée dans `ROLES`, une étape dans `SCRIPT` s'il se réveille, un profil dans `PROFILES`, une scène dans `SCENES` (`js/art.js`) et une fiche dans `DETAILS`.

### Cartes

`cardFace(id, { variant })` renvoie la carte d'un rôle en SVG, au format 300 × 420, en trois variantes : `full` (nom, illustration, jeton, camp, pouvoir), `mini` (sans le texte du pouvoir) et `tiny` (illustration seule, lisible dès 50 px de large). `cardBack()` renvoie le dos de carte au même format. Chaque appel fabrique ses propres identifiants : il faut rappeler la fonction pour chaque carte affichée.

### Mode en ligne

| Fichier | Rôle |
| --- | --- |
| `engine.js` | Moteur de la partie, sans écran ni réseau : déroulé, horloge commune, vue de chaque joueur |
| `actions.js` | Ce que chaque rôle peut faire la nuit, et les artefacts |
| `outcome.js` | Morts, camps et vainqueurs, d'après le schéma de `js/winner.js` |
| `tale.js` | Le conte : une phrase d'ambiance avant chaque rôle |
| `net.js` | Liaison Firebase, seul module à parler au réseau |
| `host.js` | Conduite de la partie, chez le créateur |
| `main.js` | Entrée, retour à la table après un rechargement, passage d'un écran à l'autre |
| `lobby.js`, `game.js`, `table.js` | Le salon, l'écran de jeu et la table |
| `chat.js`, `chatlog.js` | Le chat : son écran, et ses règles chez le créateur (`say` publie un message) |
| `talk.js` | Le vocal : micro, liaisons directes entre téléphones (WebRTC), bouton et témoins |
| `bots.js` | Les joueurs simulés, conduits chez le créateur : leurs choix de nuit, leur conversation, leur vote |
| `mind.js`, `claims.js`, `banter.js` | Ce qu'un joueur simulé retient et déduit, ce qu'il annonce ou invente, et ses phrases |
| `phrases.js`, `composer.js` | Les phrases à trous que comprennent les joueurs simulés : leur texte et leur sens, puis leur écran dans le chat |
| `narrator.js`, `deckview.js`, `villagers.js`, `dom.js` | Voix, cartes, portraits et outils d'affichage |
| `config.js` | Adresse du projet Firebase, réglages du vocal |

Un nouveau rôle qui se réveille demande aussi une entrée dans `ACTIONS` et une phrase dans `TALE`. Pour que les joueurs simulés sachent le jouer, il faut aussi dire ce que son pouvoir change (`deed`, dans `mind.js`), ce qu'il raconte de sa nuit (`STORY`, dans `banter.js`), ce qu'un vrai joueur peut en raconter (`THE` et `TALES`, dans `phrases.js`) et s'il peut servir de couverture à un menteur (`bluff`, dans `claims.js`). Ce que voit un joueur passe toujours par `publicView` ou `privateView` : rien de secret ne doit entrer dans la première, et un test le vérifie.
