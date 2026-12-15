import type { Day } from '../lib/pruneTree';

/* Sixty training days and twenty-two new ones, INVENTED for explaining post-pruning; they are not
   measurements. pruneTree.test.ts checks that ID3 with K = 18 grows exactly SMALL_TREE from the sixty. */

type Kind = [outlook: string, humidity: string, wind: string, temperature: string, yes: number, no: number];

const TRAINING: Kind[] = [
  ['sunny', 'high', 'weak', 'warm', 0, 3],
  ['sunny', 'high', 'weak', 'cool', 0, 3],
  ['sunny', 'high', 'strong', 'warm', 1, 3],
  ['sunny', 'high', 'strong', 'cool', 0, 3],
  ['sunny', 'normal', 'weak', 'warm', 2, 1],
  ['sunny', 'normal', 'weak', 'cool', 1, 0],
  ['sunny', 'normal', 'strong', 'cool', 1, 1],
  ['overcast', 'high', 'weak', 'warm', 3, 0],
  ['overcast', 'high', 'strong', 'warm', 3, 0],
  ['overcast', 'high', 'strong', 'cool', 4, 0],
  ['overcast', 'normal', 'weak', 'warm', 2, 0],
  ['overcast', 'normal', 'weak', 'cool', 1, 0],
  ['overcast', 'normal', 'strong', 'warm', 1, 1],
  ['overcast', 'normal', 'strong', 'cool', 1, 0],
  ['rain', 'high', 'weak', 'warm', 8, 2],
  ['rain', 'high', 'weak', 'cool', 0, 1],
  ['rain', 'high', 'strong', 'warm', 1, 3],
  ['rain', 'normal', 'weak', 'warm', 4, 1],
  ['rain', 'normal', 'weak', 'cool', 1, 1],
  ['rain', 'normal', 'strong', 'warm', 0, 2],
  ['rain', 'normal', 'strong', 'cool', 1, 0],
];

const NEW: Kind[] = [
  ['sunny', 'high', 'weak', 'warm', 0, 2],
  ['sunny', 'high', 'strong', 'cool', 0, 1],
  ['sunny', 'normal', 'weak', 'warm', 1, 1],
  ['sunny', 'normal', 'strong', 'cool', 1, 0],
  ['overcast', 'high', 'weak', 'warm', 2, 0],
  ['overcast', 'normal', 'strong', 'cool', 2, 1],
  ['rain', 'high', 'weak', 'warm', 2, 1],
  ['rain', 'normal', 'weak', 'warm', 2, 0],
  ['rain', 'high', 'weak', 'cool', 1, 1],
  ['rain', 'normal', 'weak', 'cool', 1, 0],
  ['rain', 'high', 'strong', 'warm', 0, 1],
  ['rain', 'normal', 'strong', 'cool', 1, 1],
];

const spread = (kinds: Kind[]): Day[] => kinds.flatMap(([outlook, humidity, wind, temperature, yes, no]) =>
  [...Array(yes).fill('yes'), ...Array(no).fill('no')].map((play) => ({ outlook, humidity, wind, temperature, play }) as Day));

export const SIXTY_DAYS = spread(TRAINING);
export const NEW_DAYS = spread(NEW);
export const DAY_ATTRIBUTES = ['outlook', 'humidity', 'wind', 'temperature'];
