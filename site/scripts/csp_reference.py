"""Reference values for the constraint-satisfaction page (03_constraint_satisfaction).

Runs the notebook's own CSP class, problem builders, backtracking_search, mrv, lcv, forward_check
and ac3. Colours are passed as the integers 0, 1, 2 (red, green, blue): Python iterates a set of
small integers in ascending order, so "values in any order" is the same order as on the site, while
for strings it would depend on the hash seed.

src/lib/csp.test.ts checks the site against this. Regenerate with `npm run reference:csp`.
"""
import contextlib
import io
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NOTEBOOK = ROOT / "03_constraint_satisfaction" / "03_constraint_satisfaction.ipynb"
cells = ["".join(c["source"]) for c in json.loads(NOTEBOOK.read_text())["cells"] if c["cell_type"] == "code"]
env = {"__name__": "reference"}
# The solver needs only these; the notebook's setup cell also imports numpy and matplotlib for plotting.
exec("from dataclasses import dataclass\nfrom typing import Callable, Hashable, Optional\nfrom collections import deque\n"
     "from copy import deepcopy\nimport random\nimport time", env)
with contextlib.redirect_stdout(io.StringIO()):
    for marker in ("Variable = Hashable", "class CSP:", "AUSTRALIA_NEIGHBOURS: Neighbours",
                   "def n_queens_csp(", "EASY_SUDOKU: list", "def backtracking_search(", "def mrv(", "def lcv(",
                   "def forward_check(", "def revise("):
        exec(next(c for c in cells if marker in c), env)

def reorder(csp, order):
    csp.variables = order
    return csp


bt, mrv, lcv, fc, ac3 = env["backtracking_search"], env["mrv"], env["lcv"], env["forward_check"], env["ac3"]
problems = {
    "australia": lambda: env["australia_csp"]((0, 1, 2)),
    # a poor fixed order, so that plain backtracking hits a dead end: WA, NT and NSW take three colours
    # that Q and SA cannot both avoid
    "australiaPoor": lambda: reorder(env["australia_csp"]((0, 1, 2)), ["WA", "NT", "NSW", "Q", "SA", "V", "T"]),
    **{f"queens{n}": (lambda n=n: env["n_queens_csp"](n)) for n in range(4, 11)},
}
out = {"australiaNeighbours": {k: sorted(v) for k, v in env["AUSTRALIA_NEIGHBOURS"].items()}, "runs": {}}

for name, make in problems.items():
    rows = []
    for select in (None, mrv):
        for order in (None, lcv):
            for inference in (None, fc):
                solution = bt(make(), select, order, inference)
                rows.append({
                    "mrv": select is not None, "lcv": order is not None, "fc": inference is not None,
                    "assignments": bt.assignments,
                    "solution": None if solution is None else {str(k): v for k, v in solution.items()},
                })
    out["runs"][name] = rows

sudoku = env["sudoku_csp"](env["EASY_SUDOKU"])
out["sudokuPuzzle"] = env["EASY_SUDOKU"]
solution = bt(env["sudoku_csp"](env["EASY_SUDOKU"]), mrv, None, fc)
out["sudokuMrvFc"] = {"assignments": bt.assignments, "solution": [[solution[(r, c)] for c in range(9)] for r in range(9)]}
bt(env["sudoku_csp"](env["EASY_SUDOKU"]), mrv, lcv, fc)
out["sudokuMrvLcvFc"] = bt.assignments
before = sum(len(d) for d in sudoku.domains.values())
ok = ac3(sudoku)
out["sudokuAc3"] = {"before": before, "after": sum(len(d) for d in sudoku.domains.values()), "ok": ok,
                    "domains": [[sorted(sudoku.domains[(r, c)]) for c in range(9)] for r in range(9)]}

# The AIMA example: after WA = red and Q = green, forward checking leaves NT and SA both {blue};
# arc consistency notices that they are neighbours.
csp = env["australia_csp"]((0, 1, 2))
assignment = {}
for var, value in (("WA", 0), ("Q", 1)):
    assignment[var] = value
    csp.domains[var] = {value}
    fc(csp, var, value, assignment)
out["fcAfterWaQ"] = {k: sorted(v) for k, v in csp.domains.items()}
out["ac3AfterWaQ"] = ac3(csp)

# Python's iteration order over a set of small integers after removals and re-insertions, which is
# what "values in any order" means in the notebook. The site emulates the set table (pyset.ts).
import random as _random
_rng = _random.Random(3)
traces = []
for n in (3, 5, 7, 9, 12, 20):
    s, ops = set(range(n)), []
    for _ in range(300):
        x = _rng.randrange(n)
        if x in s:
            s.discard(x); ops.append([-1, x, list(s)])
        else:
            s.add(x); ops.append([1, x, list(s)])
    traces.append({"n": n, "ops": ops})
out["setOrder"] = traces
out["pythonVersion"] = __import__("sys").version.split()[0]

print(json.dumps(out, indent=1))
