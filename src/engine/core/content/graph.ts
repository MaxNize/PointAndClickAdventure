// Inhaltsgraph (FA-DEV-12): wo jedes Flag und jeder Gegenstand gesetzt und gelesen wird, dazu je Dialog alle Knoten und
// Übergänge. Reine Funktion über geladenen Inhalten, dieselben Fundstellen wie der Validator (references.ts, uses.ts).
// Den Befehl dazu stellt tools/content/graph.mjs bereit.
import { dialogTransitions, type DialogTransitions } from "./dialogGraph.ts";
import type { ContentIndex } from "./load.ts";
import { collectUses, neverSetFlags } from "./references.ts";
import type { FlagSite, ItemUse, Uses } from "./uses.ts";

/** Fundstelle: Datei und Ort darin, z. B. `hotspots.hotspot-kiste.verbs.open.0`. */
export type Site = { file: string; where: string };
export type ItemSite = Site & { use: ItemUse };

/** `set`: `setFlag`, `cleared`: `clearFlag`, `read`: Bedingungen (`flag`). */
export type FlagEntry = { set: Site[]; cleared: Site[]; read: Site[] };
/** `set`: `addItem`, `pickUp`, Platzierung im Raum. `read`: `hasItem`, `removeItem`, `useItem`, `give`, `combine`. */
export type ItemEntry = { set: ItemSite[]; read: ItemSite[] };
/** `startedAt`: Stellen mit `startDialog`. */
export type DialogEntry = DialogTransitions & { file: string; startedAt: Site[] };

/** Schlüssel sind sortiert. `neverSet` sind die Lesestellen, die auch der Validator als `content.flag-never-set` meldet. */
export type ContentGraph = {
  flags: Record<string, FlagEntry>;
  items: Record<string, ItemEntry>;
  dialogs: Record<string, DialogEntry>;
  neverSet: FlagSite[];
};

const ITEM_SETS: ReadonlySet<ItemUse> = new Set(["addItem", "pickUp", "placed"]);

const site = (s: Site): Site => ({ file: s.file, where: s.where });
const sorted = <T>(map: Map<string, T>): Record<string, T> =>
  Object.fromEntries([...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

function entry<T>(map: Map<string, T>, key: string, make: () => T): T {
  let value = map.get(key);
  if (value === undefined) map.set(key, (value = make()));
  return value;
}

function flagEntries(uses: Uses): Record<string, FlagEntry> {
  const flags = new Map<string, FlagEntry>();
  const add = (list: FlagSite[], role: keyof FlagEntry) => {
    for (const f of list) entry(flags, f.flag, () => ({ set: [], cleared: [], read: [] }))[role].push(site(f));
  };
  add(uses.flagsSet, "set");
  add(uses.flagsCleared, "cleared");
  add(uses.flagsRead, "read");
  return sorted(flags);
}

/** Jeder bekannte Gegenstand steht im Graphen, auch ohne Fundstelle, dazu jeder verwendete ohne `item.json`. */
function itemEntries(content: ContentIndex, uses: Uses): Record<string, ItemEntry> {
  const items = new Map<string, ItemEntry>([...content.items.keys()].map((id) => [id, { set: [], read: [] }]));
  for (const r of uses.refs) {
    if (r.kind !== "item" || r.use === undefined) continue;
    const role = ITEM_SETS.has(r.use) ? "set" : "read";
    entry(items, r.id, () => ({ set: [], read: [] }))[role].push({ ...site(r), use: r.use });
  }
  return sorted(items);
}

function dialogEntries(content: ContentIndex, uses: Uses): Record<string, DialogEntry> {
  const dialogs = new Map<string, DialogEntry>();
  for (const [id, d] of content.dialogs)
    dialogs.set(id, { file: `content/dialogs/${id}.json`, startedAt: [], ...dialogTransitions(d) });
  for (const r of uses.refs) if (r.kind === "dialog") dialogs.get(r.id)?.startedAt.push(site(r));
  return sorted(dialogs);
}

export function contentGraph(content: ContentIndex): ContentGraph {
  const uses = collectUses(content);
  return {
    flags: flagEntries(uses),
    items: itemEntries(content, uses),
    dialogs: dialogEntries(content, uses),
    neverSet: neverSetFlags(uses).map((f) => ({ flag: f.flag, file: f.file, where: f.where })),
  };
}

/** Anzahl der Kanten: je Fundstelle eine, je Dialog-Übergang eine. Gegenprobe für das Mermaid-Diagramm. */
export function edgeCount(graph: ContentGraph): number {
  const flags = Object.values(graph.flags).reduce((n, f) => n + f.set.length + f.cleared.length + f.read.length, 0);
  const items = Object.values(graph.items).reduce((n, i) => n + i.set.length + i.read.length, 0);
  const dialogs = Object.values(graph.dialogs).reduce((n, d) => n + d.edges.length + d.startedAt.length, 0);
  return flags + items + dialogs;
}
