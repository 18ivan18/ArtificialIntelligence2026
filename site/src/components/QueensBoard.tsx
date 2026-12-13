/* An N-Queens board, one queen per column (the variable) on some row (its value). Shared by the
   backtracking and min-conflicts widgets. Optional layers: which squares are still in a column's
   domain, numbers written on squares (conflict counts), and highlighted columns or queens. */

export interface BoardProps {
  n: number;
  rows: (number | undefined)[];
  /** Squares no longer in their column's domain, as a set of "col:row". */
  pruned?: Set<string>;
  numbers?: { col: number; values: number[]; best?: number[] };
  focusCol?: number;
  badQueens?: number[];
  label: string;
}

export function QueensBoard({ n, rows, pruned, numbers, focusCol, badQueens = [], label }: BoardProps) {
  const S = 36;
  const size = n * S;
  const showLabels = n <= 12;
  return (
    <svg className="board" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      {Array.from({ length: n }, (_, c) => Array.from({ length: n }, (_, r) => {
        const x = c * S, y = r * S;
        const gone = pruned?.has(`${c}:${r}`) && rows[c] === undefined;
        return (
          <g key={`${c}-${r}`}>
            <rect x={x} y={y} width={S} height={S} className={`sq ${(r + c) % 2 ? 'dark' : 'light'}${c === focusCol ? ' focus' : ''}`} />
            {gone && <path d={`M${x + 10},${y + 10} L${x + S - 10},${y + S - 10} M${x + S - 10},${y + 10} L${x + 10},${y + S - 10}`} className="sq-x" />}
          </g>
        );
      }))}
      {numbers && showLabels && numbers.values.map((v, r) => (rows[numbers.col] === r ? null : (
        <text key={`n${r}`} x={numbers.col * S + S / 2} y={r * S + S / 2} className={`sq-num${numbers.best?.includes(r) ? ' best' : ''}`}>{v}</text>
      )))}
      {rows.map((r, c) => r === undefined ? null : (
        <g key={`q${c}`} className={`queen${badQueens.includes(c) ? ' bad' : ''}`}>
          <circle cx={c * S + S / 2} cy={r * S + S / 2} r={S * 0.32} />
          {showLabels && <text x={c * S + S / 2} y={r * S + S / 2}>{numbers && numbers.col === c ? numbers.values[r] : '♛'}</text>}
        </g>
      ))}
      {focusCol !== undefined && <rect x={focusCol * S + 1} y={1} width={S - 2} height={size - 2} className="col-focus" />}
    </svg>
  );
}
