import contextlib
import io
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / "04_genetic_algorithms"


def code_cells(name):
    return ["".join(c["source"]) for c in json.loads((ROOT / name).read_text())["cells"] if c["cell_type"] == "code"]


seminar, main = code_cells("04_genetic_algorithms_seminar.ipynb"), code_cells("04_genetic_algorithms.ipynb")


class _Numpy:
    ndarray = object


env = {"__name__": "reference", "np": _Numpy}
exec("from dataclasses import dataclass\nfrom typing import Any, Callable, Optional\nimport math\nimport random", env)
with contextlib.redirect_stdout(io.StringIO()):
    for marker in ("class GAProblem", "def evolve(", "def select(", "def one_point_crossover(", "def two_point_crossover(",
                   "def mutate_string(", "def string_problem(", "def queens_problem("):
        exec(next(c for c in seminar if marker in c), env)
    exec(next(c for c in main if "def pmx(" in c), env)

evolve, string_problem, queens_problem = env["evolve"], env["string_problem"], env["queens_problem"]


def run(problem, seed, **kwargs):
    random.seed(seed)
    tops = []
    best, fitness, history = evolve(problem, on_generation=lambda g, b, f: tops.append(b), **kwargs)
    return {"best": best, "fitness": fitness, "history": history, "tops": tops}


def raw():
    random.seed(0)
    out = {"random": [random.random() for _ in range(5)],
           "bits": [random.getrandbits(k) for k in (1, 5, 17, 31, 32)],
           "randrange": [random.randrange(23) for _ in range(10)] + [random.randrange(3, 9) for _ in range(5)],
           "choices": "".join(random.choices(env["GENES"], k=23)),
           "samplePool": random.sample(range(12), 3),
           "sampleSet": random.sample(range(120), 3),
           "sampleBig": random.sample(range(200), 10)}
    random.seed(12345678901)
    out["bigSeed"] = [random.random() for _ in range(3)]
    return out


string_settings = [
    ("as tuned", dict(mutation_rate=0.02, elite=2)),
    ("no mutation", dict(mutation_rate=0.0, elite=2)),
    ("far too much mutation", dict(mutation_rate=0.5, elite=2)),
    ("no elitism", dict(mutation_rate=0.02, elite=0)),
]

random.seed(0)
pmx_readme = env["pmx"]([1, 2, 3, 4, 5, 6, 7, 8, 9], [4, 5, 2, 1, 8, 7, 6, 9, 3])
random.seed(1)
pairs = []
for _ in range(30):
    n = random.randint(4, 12)
    a, b = random.sample(range(n), n), random.sample(range(n), n)
    state = random.getstate()
    pairs.append({"a": a, "b": b, "pmx": env["pmx"](a, b), "cycle": env["cycle_crossover"](a, b)})
    random.setstate(state)

random.seed(7)
crossovers = []
for _ in range(20):
    m = "".join(random.choices(env["GENES"], k=10))
    f = "".join(random.choices(env["GENES"], k=10))
    crossovers.append({"m": m, "f": f, "one": env["one_point_crossover"](m, f), "two": env["two_point_crossover"](m, f),
                       "mutated": env["mutate_string"](m, 0.3, env["GENES"])})

out = {
    "raw": raw(),
    "strings": [{"label": label, **kwargs, **run(string_problem(), 0, population_size=120, generations=400, **kwargs)}
                for label, kwargs in string_settings],
    "queens": run(queens_problem(8), 1, population_size=100, generations=500, mutation_rate=0.05),
    "pmxReadme": pmx_readme,
    "permutations": pairs,
    "crossovers": crossovers,
}
print(json.dumps(out))
