/**
 * The first check on everything friends can read: messages, break texts, group names and names.
 * It stops links and the worst words. It is short on purpose: people report the rest, and the team decides.
 */
const LINK_START = /https?:\/\/|www\.|(?<![\p{L}\d])t\.me\//iu;
// A real address: a word, a dot and a common ending. Endings that are also ordinary words ("ok.me too") need a slash.
const ADDRESS = /[\p{L}\d-]+\.(?:(?:com|net|org|ru|uz|io|dev|ly|gg|tv|co)(?![\p{L}\d.-])|(?:me|app|link|site|online|info)\/)/iu;

const WORDS = new Set([
  // English
  'fuck', 'fucking', 'fucker', 'motherfucker', 'cunt', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'kys',
  // Russian
  'хуй', 'хуйня', 'пизда', 'пиздец', 'ебать', 'ебаный', 'ёбаный', 'блядь', 'блять', 'пидор', 'пидорас', 'шлюха', 'сука',
  // Uzbek
  'jalab', 'jalap', 'fohisha', "qo'toq", 'qotoq', 'sikaman', 'sikay', 'жалаб', 'қўтоқ',
]);

export function messageProblem(text: string): 'link' | 'words' | null {
  if (LINK_START.test(text) || ADDRESS.test(text)) return 'link';
  const words = text.toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").match(/[\p{L}']+/gu) ?? [];
  return words.some((word) => WORDS.has(word.replace(/^'+|'+$/g, ''))) ? 'words' : null;
}
