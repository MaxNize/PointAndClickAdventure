// Sammelt, worauf Inhalte verweisen und welche Flags sie lesen oder setzen (Asset-Vertrag: Aktionen).
import type { Condition, Effect } from "../schema/index.ts";
import { subConditions } from "../state/conditions.ts";

export type RefKind = "room" | "character" | "item" | "dialog" | "cutscene" | "prop" | "counter" | "scale" | "book" | "clock" | "board" | "round" | "epilog" | "timing";

/**
 * Wie ein Verweis einen Gegenstand verwendet (Inhaltsgraph, FA-DEV-12). Setzend: `addItem`, `pickUp`, die
 * Platzierung in `room.items` (`placed`) und das Ergebnis eines Rezepts (`craft`). Lesend: alle anderen, `drop` ist eine Zutat beim Brauen (FA-E-66).
 */
export type ItemUse = "addItem" | "pickUp" | "placed" | "removeItem" | "hasItem" | "useItem" | "give" | "combine" | "craft" | "putOn" | "takeOff" | "drop";

/** Fundstelle eines Flags: Datei und Ort darin. `via: "counter"`: Ein Handlungszähler setzt oder löscht es dort selbst (FA-E-69), `"scale"`: eine Waage (FA-E-67), `"clock"`: eine Sanduhr (FA-E-65), `"board"`: ein Brett (FA-E-68), `"round"`: eine Schrittrunde (FA-E-71), `"timing"`: ein Zeitspiel (FA-E-63). */
export type FlagSite = { flag: string; file: string; where: string; via?: "counter" | "scale" | "clock" | "board" | "round" | "timing" };

export type Uses = {
  refs: Array<{ kind: RefKind; id: string; file: string; where: string; use?: ItemUse }>;
  spawns: Array<{ room: string; spawn: string; file: string; where: string }>;
  /** `playAnimation`: `character` fehlt, wenn der Effekt auf die Spielfigur wirkt. */
  animations: Array<{ character?: string; animation: string; file: string; where: string }>;
  flagsRead: FlagSite[];
  /** Stellen mit `advance` und `resetCounter` */
  counts: Array<{ type: "advance" | "resetCounter"; counter: string; file: string; where: string }>;
  /** Stellen mit `putOn`, `takeOff` und `clearScale` (ohne `item`) */
  weighed: Array<{ type: "putOn" | "takeOff" | "clearScale"; scale: string; item?: string; file: string; where: string }>;
  /** Stellen mit `startClock` und `stopClock` */
  timed: Array<{ type: "startClock" | "stopClock"; clock: string; file: string; where: string }>;
  /** Stellen mit `openBoard` und `resetBoard` */
  boards: Array<{ type: "openBoard" | "resetBoard"; board: string; file: string; where: string }>;
  /** Stellen mit `startTask`, `stepRound` und `resetRound` */
  rounds: Array<{ type: RoundEffect["type"]; round: string; task?: string; file: string; where: string }>;
  /** Stellen mit `startTiming` */
  timings: Array<{ timing: string; file: string; where: string }>;
  /** `setFlag`, dazu `advance` je Station des Zählers, die Effekte der Waage, `startClock`, `openBoard`, `startTask`, `stepRound` und `startTiming`. Nur diese Stellen zählen für `content.flag-never-set`. */
  flagsSet: FlagSite[];
  /** `clearFlag`, dazu `resetCounter` je Station des Zählers, die Effekte der Waage, der Sanduhr, des Bretts, der Schrittrunde und des Zeitspiels */
  flagsCleared: FlagSite[];
};

export const emptyUses = (): Uses => ({ refs: [], spawns: [], animations: [], counts: [], weighed: [], timed: [], boards: [], rounds: [], timings: [], flagsRead: [], flagsSet: [], flagsCleared: [] });

/** Ort in einer Datei, an dem gerade gesammelt wird, z. B. `hotspots.hotspot-kiste.verbs.look`. */
export type At = { uses: Uses; file: string; where: string };

export const at = (a: At, where: string): At => ({ ...a, where: a.where ? `${a.where}.${where}` : where });
export const ref = (a: At, kind: RefKind, id: string | undefined, use?: ItemUse) => {
  if (id !== undefined) a.uses.refs.push({ kind, id, file: a.file, where: a.where, ...(use && { use }) });
};
const flagSite = (flag: string, a: At): FlagSite => ({ flag, file: a.file, where: a.where });

export function walkCondition(cond: Condition | undefined, a: At): void {
  if (cond === undefined) return;
  if ("flag" in cond) a.uses.flagsRead.push(flagSite(cond.flag, a));
  else if ("hasItem" in cond) ref(a, "item", cond.hasItem, "hasItem");
  else for (const c of subConditions(cond)) walkCondition(c, a);
}

type ScaleEffect = Extract<Effect, { type: "putOn" | "takeOff" | "clearScale" }>;
type RoundEffect = Extract<Effect, { type: "startTask" | "stepRound" | "resetRound" }>;
type Visitor<T extends Effect["type"]> = (e: Extract<Effect, { type: T }>, a: At) => void;
const character = (e: { character?: string | undefined }, a: At) => ref(a, "character", e.character);
const item = (use: ItemUse) => (e: { item: string }, a: At) => ref(a, "item", e.item, use);

const count = (e: { type: "advance" | "resetCounter"; counter: string }, a: At) => {
  ref(a, "counter", e.counter);
  a.uses.counts.push({ type: e.type, counter: e.counter, file: a.file, where: a.where });
};

const weigh = (e: ScaleEffect, a: At) => {
  ref(a, "scale", e.scale);
  const item = e.type === "clearScale" ? {} : { item: e.item };
  if (e.type !== "clearScale") ref(a, "item", e.item, e.type);
  a.uses.weighed.push({ type: e.type, scale: e.scale, ...item, file: a.file, where: a.where });
};

const time = (e: { type: "startClock" | "stopClock"; clock: string }, a: At) => {
  ref(a, "clock", e.clock);
  a.uses.timed.push({ type: e.type, clock: e.clock, file: a.file, where: a.where });
};

const lay = (e: { type: "openBoard" | "resetBoard"; board: string }, a: At) => {
  ref(a, "board", e.board);
  a.uses.boards.push({ type: e.type, board: e.board, file: a.file, where: a.where });
};

const step = (e: RoundEffect, a: At) => {
  ref(a, "round", e.round);
  a.uses.rounds.push({ type: e.type, round: e.round, ...(e.type === "startTask" && { task: e.task }), file: a.file, where: a.where });
};

const VISIT: { [T in Effect["type"]]?: Visitor<T> } = {
  say: (e, a) => ref(a, "character", e.speaker),
  setFlag: (e, a) => void a.uses.flagsSet.push(flagSite(e.flag, a)),
  clearFlag: (e, a) => void a.uses.flagsCleared.push(flagSite(e.flag, a)),
  addItem: item("addItem"),
  removeItem: item("removeItem"),
  pickUp: item("pickUp"),
  walkTo: character,
  face: character,
  playAnimation: (e, a) => {
    character(e, a);
    a.uses.animations.push({ ...(e.character !== undefined && { character: e.character }), animation: e.animation, file: a.file, where: a.where });
  },
  changeRoom: (e, a) => {
    ref(a, "room", e.room);
    a.uses.spawns.push({ room: e.room, spawn: e.spawn, file: a.file, where: a.where });
  },
  startDialog: (e, a) => ref(a, "dialog", e.dialog),
  startCutscene: (e, a) => ref(a, "cutscene", e.cutscene),
  advance: count,
  resetCounter: count,
  putOn: weigh,
  takeOff: weigh,
  clearScale: weigh,
  openBook: (e, a) => ref(a, "book", e.book),
  startClock: time,
  stopClock: time,
  openBoard: lay,
  resetBoard: lay,
  startTask: step,
  stepRound: step,
  resetRound: step,
  startEpilog: (e, a) => ref(a, "epilog", e.epilog),
  startTiming: (e, a) => {
    ref(a, "timing", e.timing);
    a.uses.timings.push({ timing: e.timing, file: a.file, where: a.where });
  },
  if: (e, a) => {
    walkCondition(e.cond, at(a, "cond"));
    walkEffects(e.then, at(a, "then"));
    walkEffects(e.else, at(a, "else"));
  },
};

export function walkEffects(effects: readonly Effect[] | undefined, a: At): void {
  effects?.forEach((e, i) => (VISIT[e.type] as Visitor<typeof e.type> | undefined)?.(e as never, at(a, String(i))));
}

/**
 * Verben, `useItem`, `give` bzw. `combine` (Schlüssel sind Gegenstands-IDs, `use` sagt, welches davon) eines
 * Interaktionsziels.
 */
export function walkTarget(
  t: { visibleIf?: Condition; verbs?: Record<string, Effect[] | undefined> }, a: At,
  items?: Record<string, Effect[]>, use: ItemUse = "useItem",
) {
  walkCondition(t.visibleIf, at(a, "visibleIf"));
  for (const [verb, list] of Object.entries(t.verbs ?? {})) walkEffects(list, at(a, `verbs.${verb}`));
  for (const [id, list] of Object.entries(items ?? {})) {
    ref(at(a, id), "item", id, use);
    walkEffects(list, at(a, id));
  }
}
