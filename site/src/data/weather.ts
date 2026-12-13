import type { Row } from '../lib/dtree';

/* The fourteen days from 09_decision_trees.ipynb, in the same order (dtree.test.ts checks this). */
const RAW: [string, string, string, string, string][] = [
  ['sunny', 'hot', 'high', 'weak', 'no'],
  ['sunny', 'hot', 'high', 'strong', 'no'],
  ['overcast', 'hot', 'high', 'weak', 'yes'],
  ['rain', 'mild', 'high', 'weak', 'yes'],
  ['rain', 'cool', 'normal', 'weak', 'yes'],
  ['rain', 'cool', 'normal', 'strong', 'no'],
  ['overcast', 'cool', 'normal', 'strong', 'yes'],
  ['sunny', 'mild', 'high', 'weak', 'no'],
  ['sunny', 'cool', 'normal', 'weak', 'yes'],
  ['rain', 'mild', 'normal', 'weak', 'yes'],
  ['sunny', 'mild', 'normal', 'strong', 'yes'],
  ['overcast', 'mild', 'high', 'strong', 'yes'],
  ['overcast', 'hot', 'normal', 'weak', 'yes'],
  ['rain', 'mild', 'high', 'strong', 'no'],
];

export const WEATHER: Row[] = RAW.map(([outlook, temperature, humidity, wind, play]) => ({ outlook, temperature, humidity, wind, play }));
export const WEATHER_ATTRIBUTES = ['outlook', 'temperature', 'humidity', 'wind'];
export const WEATHER_VALUES: Record<string, string[]> = {
  outlook: ['sunny', 'overcast', 'rain'],
  temperature: ['hot', 'mild', 'cool'],
  humidity: ['high', 'normal'],
  wind: ['weak', 'strong'],
};

/* The same days as numbers (Witten & Frank's weather.numeric): every value agrees with the
   categories above, e.g. humidity > 82.5 is exactly "high". */
export const WEATHER_NUMERIC = {
  humidity: [85, 90, 86, 96, 80, 70, 65, 95, 70, 80, 70, 90, 75, 91],
  temperature: [85, 80, 83, 70, 68, 65, 64, 72, 69, 75, 75, 72, 81, 71],
};
