import type { CSSProperties, ReactElement, ReactNode } from 'react';

/* Pseudocode set the way the book sets it: numbered lines, keywords in bold, procedure names in
   small capitals, indentation guides, and an optional margin note per line. No JavaScript. */

export interface PseudoLine {
  /** The line, written plainly; keywords and UPPER-CASE procedure names are styled automatically. */
  text: string;
  /** Nesting depth. */
  indent?: number;
  /** A short gloss shown in the margin. */
  note?: string;
  /** 'base' marks a base case, 'key' the line that does the real work. */
  tone?: 'base' | 'key';
}

const KEYWORDS = new Set(['function', 'returns', 'return', 'if', 'then', 'else', 'for', 'each', 'do', 'to', 'break', 'and', 'of', 'in', 'not']);
const TOKEN = /([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+|[A-Z]{3,}(?![a-z])|[A-Za-z]+|[^A-Za-z]+)/g;

function styled(text: string): ReactNode[] {
  return (text.match(TOKEN) ?? []).map((t, i) => {
    if (/^[A-Z][A-Z0-9-]{2,}$/.test(t)) return <span key={i} className="algo-proc">{t.toLowerCase()}</span>;
    if (KEYWORDS.has(t)) return <b key={i}>{t}</b>;
    return t;
  });
}

export function Pseudocode({ signature, lines, label }: { signature: string; lines: PseudoLine[]; label?: string }): ReactElement {
  return (
    <figure className="algo" aria-label={label}>
      <div className="algo-sig">{styled(signature)}</div>
      <ol className="algo-lines">
        {lines.map((line, i) => (
          <li key={i} className={line.tone ? `algo-${line.tone}` : undefined}>
            <span className="algo-n">{i + 1}</span>
            <span className="algo-code" style={{ '--d': line.indent ?? 0 } as CSSProperties}>{styled(line.text)}</span>
            {line.note && <span className="algo-note">{line.note}</span>}
          </li>
        ))}
      </ol>
    </figure>
  );
}

/* The two algorithms of topic 09, shared by the page and the slides. */

export const LEARN_DECISION_TREE: PseudoLine[] = [
  { text: 'if examples is empty then return PLURALITY-VALUE(parent_examples)', indent: 1, tone: 'base', note: 'no example had these values: use the parent’s majority' },
  { text: 'else if all examples have the same class then return that class', indent: 1, tone: 'base', note: 'pure: no test can do better' },
  { text: 'else if attributes is empty then return PLURALITY-VALUE(examples)', indent: 1, tone: 'base', note: 'contradictory data: take the majority' },
  { text: 'else', indent: 1 },
  { text: 'A ← the attribute in attributes with the highest GAIN(A, examples)', indent: 2, tone: 'key', note: 'the greedy choice, never reconsidered' },
  { text: 'tree ← a new decision tree with root test A', indent: 2 },
  { text: 'for each value v of A do', indent: 2, note: 'one branch per value' },
  { text: 'exs ← { e ∈ examples : e.A = v }', indent: 3 },
  { text: 'subtree ← LEARN-DECISION-TREE(exs, attributes − A, examples)', indent: 3, tone: 'key', note: 'the same question, on fewer rows' },
  { text: 'add a branch to tree with label (A = v) and subtree subtree', indent: 3 },
  { text: 'return tree', indent: 2 },
];

export const ADABOOST: PseudoLine[] = [
  { text: 'w ← N example weights, all 1/N', indent: 1 },
  { text: 'for k = 1 to K do', indent: 1 },
  { text: 'h[k] ← L(examples, w)', indent: 2, tone: 'key', note: 'learn on the weighted data, usually a stump' },
  { text: 'error ← the sum of w[j] over the examples h[k] gets wrong', indent: 2 },
  { text: 'if error > 1/2 then break', indent: 2, tone: 'base', note: 'worse than chance: stop' },
  { text: 'for each example j that h[k] gets right do', indent: 2 },
  { text: 'w[j] ← w[j] · error / (1 − error)', indent: 3, tone: 'key', note: 'shrink what it got right…' },
  { text: 'w ← NORMALIZE(w)', indent: 2, note: '…so the mistakes now weigh more' },
  { text: 'z[k] ← ½ log((1 − error) / error)', indent: 2, note: 'an accurate member gets a loud vote' },
  { text: 'return WEIGHTED-MAJORITY(h, z)', indent: 1 },
];
