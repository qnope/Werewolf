// Les messages du chat. Module pur : ni écran ni réseau.
//
// Comme le moteur, il ne publie que chez le créateur : chaque joueur lui envoie ses messages, et il les ajoute à room.chat.
// room.chat : { list: [{ n, by, who, text, round, id }], last: { joueur: numéro de son dernier message reçu } }

export const SAY_MAX = 160;
const SAY_JSON_MAX = 190; // un geste et un message voyagent ensemble, dans les 300 caractères permis par les règles de la base
const LOG_JSON_MAX = 16000; // tout le chat voyage dans la vue commune : on garde les cent derniers messages, environ

export const newChat = () => ({ list: [], last: {} });

/** Un message sur une seule ligne, à la bonne longueur. Retourne '' s'il ne reste rien à dire. */
export function cleanSay(text) {
  if (typeof text !== 'string') return '';
  const chars = [...text.slice(0, 1000).replace(/[\p{Cc}\s]+/gu, ' ').replace(/[\u202a-\u202e\u2066-\u2069]/g, '').trim()];
  while (chars.length && (chars.join('').length > SAY_MAX || JSON.stringify(chars.join('')).length > SAY_JSON_MAX)) chars.pop();
  return chars.join('').trim();
}

/** Ce qui empêche un joueur d'écrire : 'night' (tout le monde dort), 'silence' (le masque posé sur sa carte), ou null. */
export function gag(phase, art) {
  if (phase === 'night') return 'night';
  return (phase === 'day' || phase === 'vote') && art === 'silence' ? 'silence' : null;
}

/**
 * Publie un message de player ({ id, name }), à table (g : la partie en cours) ou au salon (g : null).
 * id : numéro donné par le téléphone qui écrit, toujours plus grand, pour ne pas publier deux fois un message reçu de nouveau ;
 * inutile pour un joueur conduit par le créateur lui-même. Retourne vrai si le message est publié.
 */
export const say = (room, g, player, text, id) => publish(room, g, player, cleanSay(text), id);

/** La même chose, pour un texte écrit chez le créateur, sans limite de longueur. */
export function publish(room, g, player, text, id) {
  const { list, last } = room.chat;
  if (id !== undefined) {
    if (!Number.isSafeInteger(id) || id <= (last[player.id] || 0)) return false;
    last[player.id] = id;
  }
  const seat = g ? g.players.findIndex((p) => p.id === player.id) : -1;
  if (!text || gag(g?.phase, g?.art[seat])) return false;
  list.push({ n: (list.at(-1)?.n || 0) + 1, by: player.id, who: player.name, text, round: room.round, id });
  while (JSON.stringify(list).length > LOG_JSON_MAX) list.shift();
  return true;
}
