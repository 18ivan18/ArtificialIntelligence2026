# Course site

Interactive companions to the topic notebooks, built with [Astro](https://astro.build), MDX and React.
Pages are static HTML; a widget loads its JavaScript only when it scrolls into view.

    npm install
    npm run dev        # http://localhost:4321/ArtificialIntelligence2026/
    npm test           # engine checks against the notebook
    npm run build      # static site in dist/

## Layout

| path | what lives there |
| --- | --- |
| `src/pages/*.mdx` | one page per topic: Markdown, `$maths$`, and widgets dropped in as tags |
| `src/pages/<topic>/quiz.astro`, `slides.astro` | a topic's self-check quiz and slide deck, when it has them (flags in `topics.ts`) |
| `src/data/quizzes/*.ts` | quiz content: tasks, parts, answers and explanations, graded by `src/lib/quiz.ts` |
| `src/data/topics.ts` | the course outline; menu, home page and links are built from it |
| `src/data/*.ts` | problem data (the Romania map) |
| `src/lib/` | algorithms as plain TypeScript generators, no DOM, unit-tested |
| `src/components/` | React widgets and the pieces they share |

## How a widget is put together

Three layers, each reusable on its own:

1. **Algorithm** (`src/lib/search.ts`): a generator that yields a snapshot after every step.
   It knows nothing about drawing.
2. **Stepper** (`useStepper`, `StepControls`): replays any list of snapshots, with
   play/pause, a scrubber and ← → / space. It knows nothing about the algorithm.
3. **Views** (`GraphView`, `FrontierTable`, `StepLog`): draw one snapshot.

`SearchPlayground` is about a hundred lines of wiring between them. A new topic (CSP
backtracking, minimax, k-means) adds a generator in `src/lib` and a view; the stepper and
controls come for free.

On a page:

    <SearchPlayground client:visible graph={romania} algorithms={['greedy', 'astar']} />

Leave out `client:visible` and the component renders once at build time with no JavaScript;
`HeuristicCheck` and `WeightSweep` work that way.

## Quizzes and slides

Ported from the Data Structures course site. A quiz is plain data (`src/data/quizzes/topic08.ts`)
rendered by `Quiz`; answers stay in the browser's local storage. `npm test` checks every quiz's
structure, and recomputes each numeric answer from the same engine the page uses. A deck
(`Topic08Deck`) is a list of slides for `Deck`, which handles ← →, F for full screen, Esc back to the
notes, and `#slide-n` links; slides reuse the page's widgets. Both pages are linked from the menu,
the home card and the topic header when the topic sets `quiz: true` / `slides: true`.

## Staying in sync with the notebook

`scripts/notebook_reference.py` runs the search functions from `02_informed_search.ipynb` and
records path, cost and expansion order for 44 cases. `npm test` checks the TypeScript engine
against that file. After changing the notebook, run `npm run reference` and then `npm test`.

`scripts/nb_reference.py` does the same for naive Bayes (`08_naive_bayes.ipynb`): it exports the
notebook's tweet model (vocabulary and per-class counts) and test tweets for the widgets, and
scikit-learn's scores on PlayTennis and the tweets for `src/lib/nb.test.ts`. It needs
scikit-learn: `PYTHON=/path/to/python npm run reference:nb`.
