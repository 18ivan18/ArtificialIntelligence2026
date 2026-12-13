/* The course outline. The sidebar, the home page and prev/next links are all built from this list,
   so adding a topic is one line here plus its page. Topics without a page link to their folder. */

export interface Topic {
  n: string;
  title: string;
  /** Folder in the repository, holding the README, notebook and homework. */
  folder: string;
  /** Route of the interactive page, when there is one. */
  page?: string;
  /** Whether the topic has a quiz at <page>/quiz/. */
  quiz?: boolean;
  /** Whether the topic has a slide deck at <page>/slides/. */
  slides?: boolean;
  blurb: string;
}

export const REPO = 'https://github.com/18ivan18/ArtificialIntelligence2026';

export const TOPICS: Topic[] = [
  { n: '00', title: 'Python Intro', folder: '00_python_intro', blurb: 'The Python you need for the notebooks.' },
  { n: '01', title: 'Blind Search', folder: '01_blind_search', blurb: 'BFS, DFS, UCS, iterative deepening.' },
  { n: '02', title: 'Informed Search', folder: '02_informed_search', page: '02-informed-search', blurb: 'Heuristics, Greedy, A*, Weighted A*, Beam Search.' },
  { n: '03', title: 'Constraint Satisfaction', folder: '03_constraint_satisfaction', page: '03-constraint-satisfaction', blurb: 'Backtracking, forward checking, min-conflicts.' },
  { n: '04', title: 'Genetic Algorithms', folder: '04_genetic_algorithms', page: '04-genetic-algorithms', blurb: 'Selection, crossover, mutation.' },
  { n: '05', title: 'Games', folder: '05_games', blurb: 'Minimax and alpha-beta pruning.' },
  { n: '06', title: 'Linear & Logistic Regression', folder: '06_linear_and_logistic_regression', blurb: 'Least squares, gradient descent, the sigmoid.' },
  { n: '07', title: 'kNN & Model Evaluation', folder: '07_kNN_model_evaluation', page: '07-knn-model-evaluation', blurb: 'Nearest neighbours, cross-validation, metrics.' },
  { n: '08', title: 'Naive Bayes', folder: '08_naive_bayes', page: '08-naive-bayes', quiz: true, slides: true, blurb: 'Bayes’ theorem, independence, smoothing.' },
  { n: '09', title: 'Decision Trees', folder: '09_decision_trees', page: '09-decision-trees', quiz: true, slides: true, blurb: 'Entropy, information gain, ID3, pruning, ensembles.' },
];

export const topicHref = (t: Topic, base: string) => (t.page ? `${base}${t.page}/` : `${REPO}/tree/main/${t.folder}`);

export const quizHref = (t: Topic, base: string) => `${base}${t.page}/quiz/`;

export const slidesHref = (t: Topic, base: string) => `${base}${t.page}/slides/`;
