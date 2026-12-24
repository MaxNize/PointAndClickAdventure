// Rechnet ein CPU-Profil von Chromium (`Profiler.stop`) in Zeiten je Funktion um. Ohne Browser, damit es prüfbar ist.

/**
 * `total`: Zeit in der Funktion samt allem, was sie aufruft, in ms. Ruft sie sich selbst auf, zählt das nur einmal.
 * `self`: nur ihre eigenen Zeilen. `busy`: alles außer Leerlauf.
 */
export function functionTimes({ nodes, samples, timeDeltas }) {
  const byId = new Map(nodes.map((n) => [n.id, { name: n.callFrame.functionName || "(ohne Namen)", children: n.children ?? [], self: 0 }]));
  samples.forEach((id, i) => { byId.get(id).self += Math.max(0, timeDeltas[i]) / 1000; });
  const times = new Map(), open = new Map();
  const add = (name, key, ms) => { const t = times.get(name) ?? { total: 0, self: 0 }; t[key] += ms; times.set(name, t); };
  const visit = (node) => {
    const depth = open.get(node.name) ?? 0;
    open.set(node.name, depth + 1);
    const sum = node.children.reduce((s, id) => s + visit(byId.get(id)), node.self);
    open.set(node.name, depth);
    add(node.name, "self", node.self);
    if (!depth) add(node.name, "total", sum);
    return sum;
  };
  const children = new Set(nodes.flatMap((n) => n.children ?? [])), all = nodes.filter((n) => !children.has(n.id)).reduce((s, n) => s + visit(byId.get(n.id)), 0);
  return { times, busy: all - (times.get("(idle)")?.self ?? 0) };
}
