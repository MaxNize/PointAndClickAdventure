// Inhaltsgraph (FA-DEV-12): wo jedes Flag und jeder Gegenstand gesetzt und gelesen wird, dazu je Dialog alle Knoten und
// Übergänge. Reine Funktion über geladenen Inhalten, dieselben Fundstellen wie der Validator (references.ts, uses.ts).
// Den Befehl dazu stellt tools/content/graph.mjs bereit.
import { takenFlag } from "../state/placedItems.ts";
import { dialogTransitions, type DialogTransitions } from "./dialogGraph.ts";
import type { ContentIndex } from "./load.ts";
import { collectUses, neverSetFlags } from "./references.ts";
import type { FlagSite, ItemUse, Uses } from "./uses.ts";

/** Fundstelle: Datei und Ort darin, z. B. `hotspots.hotspot-kiste.verbs.open.0`. */
export type Site = { file: string; where: string };
/**
 * `implicit`: Platzierung ohne `verbs`, „Nehmen“ führt dann `pickUp` aus (Asset-Vertrag: Raum), Ort
 * `items.<n>.verbs.take`, ohne Eintrag in der Datei.
 */
export type ItemSite = Site & { use: ItemUse; implicit?: true };

/** Setzstelle eines Flags. `via: "pickUp"`: `pickUp` in einer Raumdatei setzt `item.<raum>.<gegenstand>.taken` selbst, `"counter"`: `advance` die Flags seines Zählers (FA-E-69), `"scale"`: `putOn` und `takeOff` die der Waage (FA-E-67), `"clock"`: `startClock` die der Sanduhr (FA-E-65), `"board"`: `openBoard` die des Bretts (FA-E-68), `"round"`: `startTask`, `stepRound` und das Entdecken die der Schrittrunde (FA-E-71), `"timing"`: `startTiming` die des Zeitspiels (FA-E-63). */
export type FlagSetSite = Site & { via?: "pickUp" | "counter" | "scale" | "clock" | "board" | "round" | "timing"; implicit?: true };
/** `set`: `setFlag`, `pickUp`, `advance`, Waage und Sanduhr, `cleared`: `clearFlag`, `resetCounter`, Waage und Sanduhr, `read`: Bedingungen (`flag`). */
export type FlagEntry = { set: FlagSetSite[]; cleared: Site[]; read: Site[] };
/** `set`: `addItem`, `pickUp`, Platzierung im Raum, Rezept (`craft`), `takeOff` und `clearScale`. `read`: `hasItem`, `removeItem`, `putOn`, `useItem`, `give`, `combine`, `drop`. */
export type ItemEntry = { set: ItemSite[]; read: ItemSite[] };
/** `startedAt`: Stellen mit `startDialog` und `calm` eines Zeitspiels (FA-E-85). */
export type DialogEntry = DialogTransitions & { file: string; startedAt: Site[] };

/**
 * Schlüssel sind sortiert. `neverSet` sind die Lesestellen, die auch der Validator als `content.flag-never-set` meldet.
 * `pickUpRoomUnknown`: `pickUp` außerhalb einer Raumdatei (Dialog, Zwischensequenz, Kombination). Welches
 * `item.<raum>.<gegenstand>.taken` es setzt, hängt vom Raum zur Laufzeit ab, deshalb steht es unter keinem Flag.
 */
export type ContentGraph = {
  flags: Record<string, FlagEntry>;
  items: Record<string, ItemEntry>;
  dialogs: Record<string, DialogEntry>;
  neverSet: FlagSite[];
  pickUpRoomUnknown: Array<Site & { item: string }>;
};

const ITEM_SETS: ReadonlySet<ItemUse> = new Set(["addItem", "pickUp", "placed", "craft", "takeOff"]);
const ROOM_FILE = /^content\/rooms\/([^/]+)\/room\.json$/;

type Ref = Uses["refs"][number] & { implicit?: true };

const site = (s: Site): Site => ({ file: s.file, where: s.where });
const mark = (r: Ref) => (r.implicit ? { implicit: r.implicit } : {});

/** Platzierungen ohne `verbs`: „Nehmen“ führt `pickUp` aus (interaction/targets.ts), auch ohne Eintrag in der Datei. */
function defaultTakes(content: ContentIndex): Ref[] {
  return [...content.rooms.values()].flatMap((r) => (r.def.items ?? []).flatMap((p, i): Ref[] => (p.verbs
    ? []
    : [{ kind: "item", id: p.item, file: r.file, where: `items.${i}.verbs.take`, use: "pickUp", implicit: true }])));
}
const sorted = <T>(map: Map<string, T>): Record<string, T> =>
  Object.fromEntries([...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

function entry<T>(map: Map<string, T>, key: string, make: () => T): T {
  let value = map.get(key);
  if (value === undefined) map.set(key, (value = make()));
  return value;
}

/** `pickUp` in Raumdateien als Setzstelle des taken-Flags dieses Raums, die übrigen ohne festen Raum. */
function pickUps(refs: Ref[]) {
  const inRoom: Array<{ flag: string } & FlagSetSite> = [];
  const unknown: ContentGraph["pickUpRoomUnknown"] = [];
  for (const r of refs) {
    if (r.kind !== "item" || r.use !== "pickUp") continue;
    const room = ROOM_FILE.exec(r.file)?.[1];
    if (room) inRoom.push({ flag: takenFlag(room, r.id), ...site(r), via: "pickUp", ...mark(r) });
    else unknown.push({ item: r.id, ...site(r) });
  }
  return { inRoom, unknown };
}

function flagEntries(uses: Uses, pickedUp: Array<{ flag: string } & FlagSetSite>): Record<string, FlagEntry> {
  const flags = new Map<string, FlagEntry>();
  const add = (list: Array<{ flag: string } & FlagSetSite>, role: keyof FlagEntry) => {
    for (const { flag, ...s } of list) entry(flags, flag, () => ({ set: [], cleared: [], read: [] }))[role].push(s);
  };
  add(uses.flagsSet, "set");
  add(pickedUp, "set");
  add(uses.flagsCleared, "cleared");
  add(uses.flagsRead, "read");
  return sorted(flags);
}

/** Jeder bekannte Gegenstand steht im Graphen, auch ohne Fundstelle, dazu jeder verwendete ohne `item.json`. */
function itemEntries(content: ContentIndex, refs: Ref[]): Record<string, ItemEntry> {
  const items = new Map<string, ItemEntry>([...content.items.keys()].map((id) => [id, { set: [], read: [] }]));
  for (const r of refs) {
    if (r.kind !== "item" || r.use === undefined) continue;
    const role = ITEM_SETS.has(r.use) ? "set" : "read";
    entry(items, r.id, () => ({ set: [], read: [] }))[role].push({ ...site(r), use: r.use, ...mark(r) });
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
  const refs: Ref[] = [...uses.refs, ...defaultTakes(content)];
  const { inRoom, unknown } = pickUps(refs);
  return {
    flags: flagEntries(uses, inRoom),
    items: itemEntries(content, refs),
    dialogs: dialogEntries(content, uses),
    neverSet: neverSetFlags(uses).map((f) => ({ flag: f.flag, file: f.file, where: f.where })),
    pickUpRoomUnknown: unknown,
  };
}

/** Knoten, die den Dialog ohne eigene Option beenden: keine Optionen, also auch kein Übergang. */
export const implicitEnds = (d: DialogTransitions) => d.nodes.filter((n) => n.end && !d.edges.some((e) => e.from === n.id));

/**
 * Anzahl der Kanten: je Fundstelle eine, je Dialog-Übergang und `startDialog` eine, dazu je Knoten ohne Optionen eine
 * zum Ende. Gegenprobe für das Mermaid-Diagramm.
 */
export function edgeCount(graph: ContentGraph): number {
  const flags = Object.values(graph.flags).reduce((n, f) => n + f.set.length + f.cleared.length + f.read.length, 0);
  const items = Object.values(graph.items).reduce((n, i) => n + i.set.length + i.read.length, 0);
  const dialogs = Object.values(graph.dialogs).reduce((n, d) => n + d.edges.length + d.startedAt.length + implicitEnds(d).length, 0);
  return flags + items + dialogs;
}
