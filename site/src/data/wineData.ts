import wine from './wine.json';
import { fitScaler, type Vec } from '../lib/knn';

/* The wine data (scikit-learn's load_wine) and the notebook's 80/20 stratified split, written by
   scripts/knn_reference.py. Helpers pick two features and standardise them with the training rows. */

export const FEATURES: string[] = wine.features;
export const CLASSES: string[] = wine.classes.map((c: string) => c.replace('class_', 'cultivar '));
const X = wine.X as Vec[];
export const TRAIN = wine.train as number[];
export const TEST = wine.test as number[];
export const LABELS = wine.y as number[];

export function pair(a: string, b: string) {
  const cols = [FEATURES.indexOf(a), FEATURES.indexOf(b)];
  const raw = (i: number) => cols.map((c) => X[i][c]);
  const trainRaw = TRAIN.map(raw), testRaw = TEST.map(raw);
  const scaler = fitScaler(trainRaw);
  return {
    names: [a, b], cols, scaler,
    trainRaw, testRaw, train: trainRaw.map(scaler.apply), test: testRaw.map(scaler.apply),
    trainY: TRAIN.map((i) => LABELS[i]), testY: TEST.map((i) => LABELS[i]),
  };
}

export const allTrain = () => TRAIN.map((i) => X[i]);
export const allTest = () => TEST.map((i) => X[i]);
