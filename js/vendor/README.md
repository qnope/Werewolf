# Bibliothèque tierce

`firebase.js` regroupe les seules parties du [SDK JavaScript de Firebase](https://github.com/firebase/firebase-js-sdk) (licence Apache 2.0) dont le mode en ligne a besoin. Le fichier est servi par le site, sans passer par un CDN, et n'est chargé que si l'on joue en ligne.

Pour le régénérer, dans un dossier vide :

```sh
npm init -y && npm install firebase@13.5.1 esbuild@0.28.2
cat > entry.js <<'JS'
export { initializeApp, deleteApp } from 'firebase/app';
export { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, signInAnonymously, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
export { getDatabase, connectDatabaseEmulator, ref, onValue, get, set, update, remove, onDisconnect, serverTimestamp } from 'firebase/database';
JS
npx esbuild entry.js --bundle --format=esm --minify --legal-comments=eof --target=es2020 --outfile=firebase.js
```
