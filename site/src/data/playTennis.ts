/* The lecture's PlayTennis data (Mitchell, Machine Learning, table 3.2; lecture 10 of the FMI
   course): 14 days, four categorical attributes, and whether Hristo played tennis. The same rows as
   08_naive_bayes/data/play_tennis.csv, which nb.test.ts checks. */

export const ATTRIBUTES = [
  { name: 'Outlook', values: ['Sunny', 'Overcast', 'Rain'] },
  { name: 'Temperature', values: ['Hot', 'Mild', 'Cool'] },
  { name: 'Humidity', values: ['High', 'Normal'] },
  { name: 'Wind', values: ['Weak', 'Strong'] },
] as const;

export const N_VALUES = ATTRIBUTES.map((a) => a.values.length);
/** Sorted, as scikit-learn orders them: index 1 is "yes". */
export const CLASSES = ['no', 'yes'] as const;
export const NO = 0, YES = 1;

const RAW = `Sunny Hot High Weak no
Sunny Hot High Strong no
Overcast Hot High Weak yes
Rain Mild High Weak yes
Rain Cool Normal Weak yes
Rain Cool Normal Strong no
Overcast Cool Normal Strong yes
Sunny Mild High Weak no
Sunny Cool Normal Weak yes
Rain Mild Normal Weak yes
Sunny Mild Normal Strong yes
Overcast Mild High Strong yes
Overcast Hot Normal Weak yes
Rain Mild High Strong no`;

const rows = RAW.split('\n').map((l) => l.split(' '));
/** X[d][i]: index of day d's value of attribute i. */
export const X: number[][] = rows.map((r) => ATTRIBUTES.map((a, i) => (a.values as readonly string[]).indexOf(r[i])));
export const Y: number[] = rows.map((r) => (CLASSES as readonly string[]).indexOf(r[4]));

/** The lecture's new day, ⟨Sunny, Cool, High, Strong⟩, as value indices. */
export const LECTURE_DAY = [0, 2, 0, 1];
