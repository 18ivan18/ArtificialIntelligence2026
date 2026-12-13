import { useEffect, useRef, useState, type ReactElement } from 'react';
import { PictureGa, type PictureCrossover, type PictureMutation } from '../lib/picture';
import logo from '../data/fmiLogo.json';
import { GaChart } from './GaChart';

type Size = '24x24' | '48x31' | '64x41';
interface Settings { size: Size; crossover: PictureCrossover; mutation: PictureMutation; mutationRate: number }

const IMAGES = logo as Record<Size, { w: number; h: number; rgb: number[] }>;
const GENERATIONS = 1200;
const NOTEBOOK: Settings = { size: '24x24', crossover: 'uniform', mutation: 'reset', mutationRate: 0.002 };
const CROSSOVERS: Record<PictureCrossover, string> = { uniform: 'uniform', block: '2-D block', none: 'none (copy a parent)' };
const MUTATIONS: Record<PictureMutation, string> = { reset: 'random reset', gaussian: 'Gaussian, σ = 12' };

function Picture({ w, h, rgb, label }: { w: number; h: number; rgb: ArrayLike<number>; label: string }): ReactElement {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const data = ctx.createImageData(w, h);
    for (let p = 0; p < w * h; p++) {
      data.data[p * 4] = rgb[p * 3];
      data.data[p * 4 + 1] = rgb[p * 3 + 1];
      data.data[p * 4 + 2] = rgb[p * 3 + 2];
      data.data[p * 4 + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
  });
  return <canvas ref={ref} width={w} height={h} className="ga-picture" role="img" aria-label={label} />;
}

export default function EvolvePicture(): ReactElement {
  const [settings, setSettings] = useState<Settings>(NOTEBOOK);
  const [running, setRunning] = useState(false);
  const [, setTick] = useState(0);
  const ga = useRef<PictureGa | null>(null);
  const img = IMAGES[settings.size];

  const fresh = (s: Settings): PictureGa => new PictureGa({ w: IMAGES[s.size].w, h: IMAGES[s.size].h, target: IMAGES[s.size].rgb, crossover: s.crossover, mutation: s.mutation, mutationRate: s.mutationRate });
  if (ga.current === null) ga.current = fresh(settings);
  const g = ga.current;

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const loop = (): void => {
      const start = performance.now();
      while (g.generation < GENERATIONS - 1 && performance.now() - start < 14) g.step();
      setTick((t) => t + 1);
      if (g.generation < GENERATIONS - 1) frame = requestAnimationFrame(loop);
      else setRunning(false);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [running, g]);

  const change = (patch: Partial<Settings>): void => {
    const s = { ...settings, ...patch };
    setSettings(s);
    ga.current = fresh(s);
    setRunning(false);
    setTick((t) => t + 1);
  };

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">grid
          <select value={settings.size} onChange={(e) => change({ size: e.target.value as Size })}>
            {(Object.keys(IMAGES) as Size[]).map((s) => <option key={s} value={s}>{s.replace('x', ' × ')} ({(IMAGES[s].w * IMAGES[s].h * 3).toLocaleString('en')} genes)</option>)}
          </select>
        </label>
        <label className="param">crossover
          <select value={settings.crossover} onChange={(e) => change({ crossover: e.target.value as PictureCrossover })}>
            {(Object.keys(CROSSOVERS) as PictureCrossover[]).map((c) => <option key={c} value={c}>{CROSSOVERS[c]}</option>)}
          </select>
        </label>
        <label className="param">mutation
          <select value={settings.mutation} onChange={(e) => change({ mutation: e.target.value as PictureMutation })}>
            {(Object.keys(MUTATIONS) as PictureMutation[]).map((m) => <option key={m} value={m}>{MUTATIONS[m]}</option>)}
          </select>
        </label>
        <label className="param">rate
          <select value={settings.mutationRate} onChange={(e) => change({ mutationRate: Number(e.target.value) })}>
            {[0.0005, 0.002, 0.02].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
      </div>
      <div className="pg-options" style={{ marginTop: '0.6rem' }}>
        <button type="button" className="btn on" onClick={() => setRunning(!running)} disabled={g.generation >= GENERATIONS - 1}>{running ? 'pause' : g.generation ? 'continue' : 'evolve'}</button>
        <button type="button" className="btn" onClick={() => change({})}>start again</button>
        <button type="button" className="btn" onClick={() => change(NOTEBOOK)}>the notebook's settings</button>
      </div>
      <div className="ga-pictures">
        <figure><Picture w={img.w} h={img.h} rgb={img.rgb} label="Target" /><figcaption>target</figcaption></figure>
        <figure><Picture w={img.w} h={img.h} rgb={g.best} label={`Best individual at generation ${g.generation}`} /><figcaption>best, generation {g.generation}</figcaption></figure>
        <div className="ga-picture-chart">
          <GaChart label="RMSE of the best individual per generation" upTo={g.generationRmse.length - 1} max={120} total={GENERATIONS}
            series={[{ values: g.generationRmse, cls: 'train', label: 'RMSE of the best, per channel (0 to 255)' }]} />
          <p className="stats"><span>RMSE <b>{g.rmse.toFixed(1)}</b></span><span>mutations per child ≈ <b>{(settings.mutationRate * img.w * img.h * 3).toFixed(1)}</b></span></p>
        </div>
      </div>
      <p className="muted small-text">Population 200, elite 5, tournament k = 3, 1200 generations: the notebook's engine with the notebook's settings. Random numbers come from a different generator than numpy's, so a run lands close to the notebook's value, not on it.</p>
    </div>
  );
}
