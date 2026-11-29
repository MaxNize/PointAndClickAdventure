// A* auf einem kleinen Graphen (FA-E-08). Knoten sind Indizes 0 … size − 1.
// Die Heuristik muss konsistent sein (z. B. Luftlinie), sonst ist der Weg nicht garantiert kürzest.

export type Graph = {
  size: number;
  neighbors(node: number): number[];
  cost(from: number, to: number): number;
  heuristic(node: number): number;
};

type Search = { g: Map<number, number>; prev: Map<number, number>; open: Set<number>; closed: Set<number> };

const costSoFar = (s: Search, node: number) => s.g.get(node) ?? Infinity;

/** Offener Knoten mit der kleinsten Schätzung g + h. Die offene Liste ist klein, ein Durchlauf genügt. */
function cheapest(s: Search, graph: Graph): number {
  let best = -1;
  let bestF = Infinity;
  for (const node of s.open) {
    const f = costSoFar(s, node) + graph.heuristic(node);
    if (f < bestF) [best, bestF] = [node, f];
  }
  return best;
}

function relax(s: Search, graph: Graph, from: number, to: number): void {
  if (s.closed.has(to)) return;
  const tentative = costSoFar(s, from) + graph.cost(from, to);
  if (tentative >= costSoFar(s, to)) return;
  s.g.set(to, tentative);
  s.prev.set(to, from);
  s.open.add(to);
}

function trace(s: Search, goal: number): number[] {
  const order = [goal];
  for (let node = s.prev.get(goal); node !== undefined; node = s.prev.get(node)) order.unshift(node);
  return order;
}

/** Kürzeste Knotenfolge von start nach goal, beide eingeschlossen, oder null, wenn goal nicht erreichbar ist. */
export function aStar(graph: Graph, start: number, goal: number): number[] | null {
  const s: Search = { g: new Map([[start, 0]]), prev: new Map(), open: new Set([start]), closed: new Set() };
  while (s.open.size > 0) {
    const current = cheapest(s, graph);
    if (current === goal) return trace(s, goal);
    s.open.delete(current);
    s.closed.add(current);
    for (const next of graph.neighbors(current)) relax(s, graph, current, next);
  }
  return null;
}
