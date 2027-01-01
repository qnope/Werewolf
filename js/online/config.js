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
