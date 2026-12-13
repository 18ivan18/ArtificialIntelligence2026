/* CPython's set of small non-negative integers, emulated closely enough to iterate in the same order.

   The notebook's naive value order is `list(csp.domains[var])`, the order of the set's hash table,
   and that order changes as forward checking removes values and backtracking puts them back: a
   removed value leaves a "dummy" slot behind, and a value added later takes the last dummy on its
   probe path, which need not be its own old slot.
   To reproduce the notebook's assignment counts exactly, the solver keeps its domains in this.
   (Objects/setobject.c: open addressing, 9 linear probes, then perturbed probing; the table grows
   when filled slots, dummies included, reach 3/5 of it.) csp.test.ts checks the iteration order
   against real Python after hundreds of random additions and removals. */

const LINEAR_PROBES = 9, PERTURB_SHIFT = 5, MINSIZE = 8;
const EMPTY = -2, DUMMY = -1;

export class PySet {
  private table: number[] = new Array(MINSIZE).fill(EMPTY);
  private mask = MINSIZE - 1;
  private fill = 0;
  used = 0;

  constructor(values: Iterable<number> = []) {
    for (const v of values) this.add(v);
  }

  has(key: number) {
    return this.find(key) >= 0;
  }

  /** The slot holding key, or -1. */
  private find(key: number): number {
    let i = key & this.mask, perturb = key;
    for (;;) {
      const probes = i + LINEAR_PROBES <= this.mask ? LINEAR_PROBES : 0;
      for (let j = 0; j <= probes; j++) {
        const e = this.table[i + j];
        if (e === EMPTY) return -1;
        if (e === key) return i + j;
      }
      perturb = Math.floor(perturb / 2 ** PERTURB_SHIFT);
      i = (i * 5 + 1 + perturb) & this.mask;
    }
  }

  add(key: number) {
    let i = key & this.mask, perturb = key, freeslot = -1;
    for (;;) {
      const probes = i + LINEAR_PROBES <= this.mask ? LINEAR_PROBES : 0;
      for (let j = 0; j <= probes; j++) {
        const e = this.table[i + j];
        if (e === key) return;
        if (e === DUMMY) freeslot = i + j;
        if (e === EMPTY) {
          // the key is not in the set: reuse the last dummy passed on the way, if there was one
          if (freeslot >= 0) {
            this.table[freeslot] = key;
            this.used++;
            return;
          }
          this.table[i + j] = key;
          this.fill++;
          this.used++;
          if (this.fill * 5 >= this.mask * 3) this.resize(this.used > 50000 ? this.used * 2 : this.used * 4);
          return;
        }
      }
      perturb = Math.floor(perturb / 2 ** PERTURB_SHIFT);
      i = (i * 5 + 1 + perturb) & this.mask;
    }
  }

  delete(key: number) {
    const slot = this.find(key);
    if (slot < 0) return false;
    this.table[slot] = DUMMY;
    this.used--;
    return true;
  }

  private resize(minused: number) {
    let size = MINSIZE;
    while (size <= minused) size *= 2;
    if (size === MINSIZE && this.table.length === MINSIZE && this.fill === this.used) return; // nothing to purge
    const old = this.table;
    this.table = new Array(size).fill(EMPTY);
    this.mask = size - 1;
    this.fill = this.used;
    for (const key of old) if (key >= 0) this.insertClean(key);
  }

  private insertClean(key: number) {
    let i = key & this.mask, perturb = key;
    for (;;) {
      if (this.table[i] === EMPTY) { this.table[i] = key; return; }
      if (i + LINEAR_PROBES <= this.mask) {
        for (let j = 1; j <= LINEAR_PROBES; j++) if (this.table[i + j] === EMPTY) { this.table[i + j] = key; return; }
      }
      perturb = Math.floor(perturb / 2 ** PERTURB_SHIFT);
      i = (i * 5 + 1 + perturb) & this.mask;
    }
  }

  get size() {
    return this.used;
  }

  /** Iteration order: table order, like `list(s)`. */
  values(): number[] {
    return this.table.filter((k) => k >= 0);
  }

  clone() {
    const s = new PySet();
    s.table = [...this.table];
    s.mask = this.mask;
    s.fill = this.fill;
    s.used = this.used;
    return s;
  }
}
