"""Run the search functions from 02_informed_search.ipynb and print what they do, as JSON.

The site's search engine is tested against this output (src/lib/search.test.ts), so the
interactive pages and the notebook cannot drift apart. Regenerate with `npm run reference`.
Cells are found by what they define, not by position, so reordering the notebook is fine.
"""
import contextlib
import io
import json
from pathlib import Path

NOTEBOOK = Path(__file__).resolve().parents[2] / "02_informed_search" / "02_informed_search.ipynb"
NEEDED = ("import heapq", "def make_graph", "ROMANIA_H = {", "romania = make_graph(",
          "def greedy_best_first", "def a_star", "def beam_search", "def weighted_a_star",
          "def hill_climbing", "def ida_star", "def memory_bounded_a_star", "def rbfs", "def objective(x)")

cells = ["".join(c["source"]) for c in json.loads(NOTEBOOK.read_text())["cells"] if c["cell_type"] == "code"]
env = {"__name__": "reference"}
# Drawing helpers live in cells we do not run; the searches only need these two to exist.
env["display_graph"] = lambda *a, **k: None
env["reset_colors"] = lambda g: [setattr(n, "color", "white") for n in g.nodes.values()]
with contextlib.redirect_stdout(io.StringIO()):
    for marker in NEEDED:
        cell = next(c for c in cells if marker in c)
        if marker == "def objective(x)":
            # Only the landscape itself, not the cell's plotting call.
            cell = cell.split("def plot_landscape")[0]
        exec(cell, env)

# Every expansion (and the final goal pop) is drawn exactly once, so the drawing hook gives the order.
order = []
env["display_graph"] = lambda graph, curr, *a, **k: order.append(curr)
romania = env["romania"]


def run(fn, start, **kw):
    for node in romania.nodes.values():
        node.color = "white"
    order.clear()
    with contextlib.redirect_stdout(io.StringIO()):
        path, cost = fn(romania, start, "Bucharest", **kw)
    return {"path": path, "cost": cost, "order": list(order)}


cases = {}
for start in ("Arad", "Timisoara", "Oradea", "Neamt"):
    cases[f"greedy|{start}"] = run(env["greedy_best_first"], start)
    cases[f"astar|{start}"] = run(env["a_star"], start)
    cases[f"ucs|{start}"] = run(env["weighted_a_star"], start, weight=0.0)
    for k in (1, 2, 3):
        cases[f"beam:{k}|{start}"] = run(env["beam_search"], start, k=k)
    for w in (1.1, 1.2, 1.5, 2.0, 5.0):
        cases[f"weighted:{w}|{start}"] = run(env["weighted_a_star"], start, weight=w)

    cases[f"mbastar:1|{start}"] = run(env["memory_bounded_a_star"], start, limit=1, draw=True)
    cases[f"mbastar:2|{start}"] = run(env["memory_bounded_a_star"], start, limit=2, draw=True)
    cases[f"mbastar:3|{start}"] = run(env["memory_bounded_a_star"], start, limit=3, draw=True)


def plain(fn, start, **kw):
    """Searches that do not draw every expansion: record what they return and count."""
    for node in romania.nodes.values():
        node.color = "white"
    with contextlib.redirect_stdout(io.StringIO()):
        path, cost = fn(romania, start, "Bucharest", **kw)
    return {"path": path, "cost": cost}


extra = {"hill": {}, "ida": {}, "rbfs": {}}
for start in sorted(romania.nodes):
    extra["hill"][start] = plain(env["hill_climbing"], start)
    extra["ida"][start] = {**plain(env["ida_star"], start), "rounds": env["ida_star"].rounds, "expansions": env["ida_star"].expansions}
    extra["rbfs"][start] = {**plain(env["rbfs"], start), "expansions": env["rbfs"].expansions}

# The landscape, sampled, so the widget can be checked against the notebook's function.
import numpy as np
xs = [round(i * 0.1, 1) for i in range(101)]
extra["landscape"] = {"x": xs, "y": [float(v) for v in env["objective"](np.array(xs))]}

print(json.dumps({**cases, "_extra": extra}, indent=1))
