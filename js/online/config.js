// Adresse du projet Firebase qui relie les joueurs entre eux.
//
// Rien ici n'est secret : Google prévoit que ces valeurs soient visibles dans le code d'un site web.
// Elles disent à quel projet se connecter ; ce sont les règles de database.rules.json qui protègent les parties.
// En revanche, ne mettez jamais ici une « clé de compte de service » : le jeu n'en a pas besoin.
//
// Si la valeur est null, le mode en ligne est annoncé mais désactivé.
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyD6w9zD_N8Qxt8b-xiCb-N00wLZZUTRm2Y',
  authDomain: 'werewolf-67ce8.firebaseapp.com',
  databaseURL: 'https://werewolf-67ce8-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'werewolf-67ce8',
  storageBucket: 'werewolf-67ce8.firebasestorage.app',
  messagingSenderId: '969724388242',
  appId: '1:969724388242:web:4ba74092c3920381a8974b',
};

// Le vocal entre joueurs. Tant que VOICE_OPEN est à false, il est en essai : seule l'adresse « …/?vocal » le montre.
export const VOICE_OPEN = false;

// Ces serveurs publics disent à chaque téléphone son adresse vue d'Internet. Le son n'y passe pas.
export const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];

// Facultatif : une adresse qui renvoie des relais (TURN), pour les réseaux où deux téléphones ne se joignent pas directement.
// Par exemple, chez Metered : 'https://<appli>.metered.live/api/v1/turn/credentials?apiKey=<clé>'.
// La clé est visible de tous : au pire, quelqu'un d'autre consomme le volume gratuit.
export const RELAY_URL = null;
