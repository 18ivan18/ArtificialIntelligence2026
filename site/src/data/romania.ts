import { makeGraph, type Road } from '../lib/graph';

/* The Romania map from 02_informed_search.ipynb. h is the straight-line distance to Bucharest.
   Positions are the AIMA map coordinates, flipped so north is up. */
const CITIES: Record<string, [h: number, x: number, y: number]> = {
  Arad: [366, 91, 492],
  Bucharest: [0, 400, 327],
  Craiova: [160, 253, 288],
  Drobeta: [242, 165, 299],
  Eforie: [161, 562, 293],
  Fagaras: [176, 305, 449],
  Giurgiu: [77, 375, 270],
  Hirsova: [151, 534, 350],
  Iasi: [226, 473, 506],
  Lugoj: [244, 165, 379],
  Mehadia: [241, 168, 339],
  Neamt: [234, 406, 537],
  Oradea: [380, 131, 571],
  Pitesti: [100, 320, 368],
  'Rimnicu Vilcea': [193, 233, 410],
  Sibiu: [253, 207, 457],
  Timisoara: [329, 94, 410],
  Urziceni: [80, 456, 350],
  Vaslui: [199, 509, 444],
  Zerind: [374, 108, 531],
};

// Same roads, in the same order, as the notebook's make_graph call.
const ROADS: Road[] = [
  ['Arad', 'Zerind', 75], ['Arad', 'Sibiu', 140], ['Arad', 'Timisoara', 118],
  ['Zerind', 'Oradea', 71],
  ['Oradea', 'Sibiu', 151],
  ['Timisoara', 'Lugoj', 111],
  ['Lugoj', 'Mehadia', 70],
  ['Mehadia', 'Drobeta', 75],
  ['Drobeta', 'Craiova', 120],
  ['Craiova', 'Rimnicu Vilcea', 146], ['Craiova', 'Pitesti', 138],
  ['Sibiu', 'Fagaras', 99], ['Sibiu', 'Rimnicu Vilcea', 80],
  ['Rimnicu Vilcea', 'Pitesti', 97],
  ['Fagaras', 'Bucharest', 211],
  ['Pitesti', 'Bucharest', 101],
  ['Bucharest', 'Giurgiu', 90], ['Bucharest', 'Urziceni', 85],
  ['Urziceni', 'Hirsova', 98], ['Urziceni', 'Vaslui', 142],
  ['Hirsova', 'Eforie', 86],
  ['Vaslui', 'Iasi', 92],
  ['Iasi', 'Neamt', 87],
];

// Names go above each city unless that would collide with a road or a neighbour's name.
const LABEL_SIDE: Record<string, 's' | 'e' | 'w'> = {
  Arad: 'w', Zerind: 'w', Timisoara: 'w', Lugoj: 'w', Mehadia: 'w', Drobeta: 'w', 'Rimnicu Vilcea': 'w',
  Craiova: 's', Giurgiu: 's', Eforie: 's', Pitesti: 's',
  Iasi: 'e', Vaslui: 'e', Hirsova: 'e',
};

const TOP = 600;
export const romania = makeGraph(
  'Bucharest',
  Object.fromEntries(Object.entries(CITIES).map(([id, [h, x, y]]) => [id, { h, x, y: TOP - y, label: LABEL_SIDE[id] ?? 'n' }])),
  ROADS,
);
