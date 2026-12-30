// Was der Kern in einer Sequenz oder einem Gespräch der Reihe nach tut, und wann, ohne ihn laufen zu lassen (FA-E-41). Die Prüfung
// der Szenen fragt hier, wann eine Marke erreicht ist und wie lange die Szene mindestens dauert. Jeder Zweig ist ein eigener Ablauf.
import type { ContentIndex } from "@engine/core/content/load.ts";
import { laterLists } from "@engine/core/content/laterLists.ts";
import { isScaleEffect, scaleOutcomes, type ScaleEffect } from "@engine/core/content/scaleFacts.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import { speechDurationMs } from "@engine/core/speech/speech.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { boardFlags } from "@engine/core/state/boards.ts";
import { counterFlags } from "@engine/core/state/counters.ts";
import { onFlag, runsFlag, tenthFlags } from "@engine/core/state/clocks.ts";
import { equalFlag } from "@engine/core/state/scales.ts";
import type { Mark, Scene, Trigger } from "../../../world/sceneSchema.ts";
import { mayHold, settled } from "./facts.ts";

export type FlowContent = Pick<ContentIndex, "rooms" | "dialogs" | "cutscenes" | "characters" | "game" | "counters" | "scales" | "clocks" | "boards" | "rounds" | "epilogs" | "timings">;
export type WalkTo = Extract<Effect, { type: "walkTo" }>;
/** Bei `walk` ist `name` die Figur und `to` der Schritt mit ihrem Ziel. */
export type FlowEvent = { t: number; kind: "say" | "set" | "clear" | "add" | "remove" | "run" | "room" | "walk"; name: string; to?: WalkTo };
export type Flow = {
  /** Kürzeste Dauer (s): Was sich in der Szene wegklicken oder überspringen lässt, zählt 0 */ t: number;
  events: readonly FlowEvent[];
  /** Ein Weg, eine Auswahl oder ein Buch: Wie lange es dauert, weiß niemand vorher. */ open: boolean;
  /** Ein Gespräch führt im Kreis, Sätze können sich wiederholen. */ loops: boolean;
  /** `endGame`, danach kommt nichts */ over: boolean;
  /** Ein Gespräch ist offen. Bis es endet, wartet `balanced` einer Waage. */ talks: boolean;
  /** Waagen, bei denen in diesem Gespräch Gleichstand entstand und noch gilt */ waits: readonly string[];
};
/** Mehr Zweige sieht sich die Prüfung nicht an. */
export const MOST = 64;
const INSTANT = { setFlag: "set", clearFlag: "clear", addItem: "add", removeItem: "remove", pickUp: "add" } as const;

/**
 * Was der Spieler abkürzt, ohne dass die Szene endet (input/sequence.ts). `none`: nichts. In der Szene einer Sequenz blendet ein Klick
 * den Satz nur aus, auch in Gesprächen darin, und Gedrückthalten beendet mit der Sequenz auch die Szene. `line`: Im Gespräch beendet ein
 * Klick den Satz. `all`: Im Gespräch überspringt Gedrückthalten eine ganze Sequenz.
 */
type Clicks = "none" | "line" | "all";
type Walk = { content: FlowContent; clicks: Clicks; inside: readonly string[] };
const later = (f: Flow, sec: number): Flow => ({ ...f, t: f.t + sec });
/** Zeit, die nur vergeht, solange niemand die Sequenz überspringt */
const pause = (f: Flow, sec: number, { clicks }: Walk): Flow => later(f, clicks === "all" ? 0 : sec);
const speech = (f: Flow, who: string | undefined, text: string, { clicks, content }: Walk): Flow =>
  later(note(f, "say", speaker(who, content)), clicks === "none" ? speechDurationMs(text, content.game?.text) / 1000 : 0);
const note = (f: Flow, kind: FlowEvent["kind"], name: string): Flow => ({ ...f, events: [...f.events, { t: f.t, kind, name }] });

function run(list: readonly Effect[], from: Flow, walk: Walk): Flow[] {
  return list.reduce<Flow[]>((flows, e) => flows.flatMap((f) => (f.over ? [f] : step(e, f, walk))).slice(0, MOST), [from]);
}

const STEPS: { [T in Effect["type"]]?: (e: Extract<Effect, { type: T }>, f: Flow, walk: Walk) => Flow[] } = {
  say: (e, f, walk) => [speech(f, e.speaker, e.text, walk)],
  wait: (e, f, walk) => [pause(f, e.ms / 1000, walk)],
  playAnimation: (e, f, walk) => [pause(f, walk.content.characters.get(e.character ?? walk.content.game?.player ?? "")?.animations?.[e.animation]?.duration ?? 0, walk)],
  walkTo: (e, f, { content }) => [{ ...f, open: true, events: [...f.events, { t: f.t, kind: "walk", name: speaker(e.character, content), to: e }] }],
  // Wer liest, bestimmt selbst, wann es weitergeht (FA-E-78).
  openBook: (_e, f) => [{ ...f, open: true }],
  // Ein Brett gehört nicht in eine Szene (`board.in-scene`). Kommt es über einen Raumwechsel doch vor, weiß niemand, wie lange es offen bleibt.
  openBoard: (_e, f) => [{ ...f, open: true }],
  // Ebenso ein Zeitspiel (`timing.in-scene`).
  startTiming: (_e, f) => [{ ...f, open: true }],
  resetBoard: (e, f, { content }) => { const def = content.boards.get(e.board)?.def; return [(def ? boardFlags(def) : []).reduce((flow, flag) => note(flow, "clear", flag), f)]; },
  // Wo die Schrittrunde steht, weiß niemand: Ihre Figuren gehen verschieden lang, jede Folge kann kommen oder ausbleiben (FA-E-71).
  stepRound: (e, f, walk) => { const after = { ...f, open: true }; return [after, ...laterLists(e, walk.content).flatMap(({ name, list, when }) => (when === "now" ? enter(name, after, walk, (next) => run(list, after, next)) : []))]; },
  // Ein Epilog wartet auf den Spieler wie ein Buch, danach laufen seine Folgen (FA-E-79).
  startEpilog: (e, f, walk) => { const after = { ...f, open: true }; return enter(`epilog ${e.epilog}`, after, walk, (next) => run(walk.content.epilogs.get(e.epilog)?.def.after ?? [], after, next)); },
  endGame: (_e, f) => [{ ...f, over: true }],
  // Ein Zweig, dem der Ablauf selbst schon widerspricht, kommt nicht vor.
  if: (e, f, walk) => [...(mayHold(e.cond, f.events) ? run(e.then, f, walk) : []), ...(mayHold(e.cond, f.events, false) ? run(e.else ?? [], f, walk) : [])],
  changeRoom: (e, f, walk) => enter(`room ${e.room}`, { ...note(f, "room", e.room), talks: false }, walk, (next) => run(walk.content.rooms.get(e.room)?.def.onEnter ?? [], { ...note(f, "room", e.room), talks: false }, next)),
  startCutscene: (e, f, walk) => enter(`cutscene ${e.cutscene}`, f, walk, (next) => run(walk.content.cutscenes.get(e.cutscene)?.steps ?? [], note(f, "run", e.cutscene), { ...next, clicks: walk.clicks === "none" ? "none" : "all" })),
  startDialog: (e, f, walk) => enter(`dialog ${e.dialog}`, f, walk, (next) => node(e.dialog, walk.content.dialogs.get(e.dialog)?.start, { ...note(f, "run", e.dialog), talks: true }, next, []))
    .flatMap((after) => (f.talks ? [after] : hangUp({ ...after, talks: false }, walk))),
  advance: (e, f, walk) => countOn(e.counter, f, walk),
  // Während einer Szene steht jede Sanduhr, „abgelaufen“ kommt also nie darin vor (FA-E-65).
  startClock: (e, f) => [settled(f.events).get(`flag ${onFlag(e.clock)}`) ? f : note(tenthFlags(e.clock).reduce((flow, flag) => note(flow, "clear", flag), f), "set", onFlag(e.clock))],
  stopClock: (e, f) => [[runsFlag(e.clock), onFlag(e.clock)].reduce((flow, flag) => note(flow, "clear", flag), f)],
  resetCounter: (e, f, { content }) => [stationsOf(e.counter, content).reduce((flow, flag) => note(flow, "clear", flag), f)],
};

const stationsOf = (counter: string, { counters }: FlowContent) => { const def = counters.get(counter)?.def; return def ? counterFlags(def) : []; };

/** `player` steht in der Szene für die Spielfigur, gleich wie der Inhalt sie nennt. */
export const speaker = (id: string | undefined, { game }: FlowContent) => (id === undefined || id === game?.player ? "player" : id);

function step(e: Effect, f: Flow, walk: Walk): Flow[] {
  if (isScaleEffect(e)) return weigh(e, f, walk);
  if (e.type in INSTANT) return [note(f, INSTANT[e.type as keyof typeof INSTANT], "flag" in e ? e.flag : (e as { item: string }).item)];
  return (STEPS[e.type] as ((e: Effect, f: Flow, walk: Walk) => Flow[]) | undefined)?.(e, f, walk) ?? [f];
}

/** Ruft sich etwas selbst auf, endet die Suche dort. */
const enter = (name: string, f: Flow, walk: Walk, visit: (next: Walk) => Flow[]): Flow[] =>
  (walk.inside.includes(name) ? [{ ...f, open: true, loops: true }] : visit({ ...walk, inside: [...walk.inside, name] }));

/**
 * Ein Handlungszähler rückt eine Station weiter. Wo er vor der Szene steht, weiß niemand: Jede Station ist ein eigener Ablauf, zuerst
 * die letzte mit „angekommen“, zuletzt der, in dem er schon dort steht. Danach zählt er in diesem Ablauf fest weiter.
 */
function countOn(counter: string, f: Flow, walk: Walk): Flow[] {
  const def = walk.content.counters.get(counter)?.def, flags = stationsOf(counter, walk.content);
  const last = f.events.findLast(({ kind, name }) => (kind === "set" || kind === "clear") && flags.includes(name));
  const from = last === undefined ? [...flags.keys()].reverse().concat(flags.length) : [last.kind === "set" ? flags.indexOf(last.name) + 1 : 0];
  return from.flatMap((i) => {
    if (i >= flags.length) return [f];
    // Wie lange seine Figur geht, weiß auch niemand.
    const on = note({ ...f, open: f.open || def?.figure !== undefined }, "set", flags[i]!);
    return i === flags.length - 1 ? enter(`counter ${counter}`, on, walk, (next) => run(def?.arrived ?? [], on, next)) : [on];
  });
}

/** Eine Waage. Was vor der Szene darauf liegt, weiß niemand: Jeder mögliche Stand danach ist ein eigener Ablauf. */
function weigh(e: ScaleEffect, f: Flow, walk: Walk): Flow[] {
  const { scales } = walk.content, known = settled(f.events), def = scales.get(e.scale)?.def;
  return scaleOutcomes(e, scales, { flag: (name) => known.get(`flag ${name}`), item: (id) => known.get(`item ${id}`) }).flatMap(({ changes, runs }) => {
    // Ist der Gleichstand vorbei, wartet auch nichts mehr auf ihn.
    const off = changes.some((c) => c.name === equalFlag(e.scale) && !c.on), before = off ? { ...f, waits: f.waits.filter((id) => id !== e.scale) } : f;
    const on = changes.reduce((flow, { kind, name, on: set }) => note(flow, kind === "flag" ? (set ? "set" : "clear") : (set ? "add" : "remove"), name), before);
    if (runs === "balanced" && f.talks) return [{ ...on, waits: [...on.waits, e.scale] }];
    return runs && def ? enter(`scale ${e.scale} ${runs}`, on, walk, (next) => run(def[runs], on, next)) : [on];
  });
}

/** Das Gespräch ist zu Ende. Jetzt läuft `balanced` der Waagen, die darin ins Gleichgewicht kamen, wenn sie es noch sind. */
function hangUp(f: Flow, walk: Walk): Flow[] {
  const [scale] = f.waits, def = scale === undefined ? undefined : walk.content.scales.get(scale)?.def;
  if (f.over || !def) return [f];
  const rest = { ...f, waits: f.waits.slice(1) };
  return enter(`scale ${def.id} balanced`, rest, walk, (next) => run(def.balanced, rest, next)).flatMap((after) => hangUp(after, walk));
}

function node(dialog: string, id: string | undefined, f: Flow, walk: Walk, seen: readonly string[]): Flow[] {
  const def = id === undefined ? undefined : walk.content.dialogs.get(dialog)?.nodes[id];
  if (!def) return [f];
  if (seen.includes(id!)) return [{ ...f, open: true, loops: true }];
  const said = def.lines.reduce((flow, { speaker: who, text }) => speech(flow, who, text, walk), f);
  return run(def.effects ?? [], said, walk).flatMap((after) => {
    const offered = after.over ? [] : (def.options ?? []).filter((o) => (o.if === undefined || mayHold(o.if, after.events)) && (o.lockedIf === undefined || mayHold(o.lockedIf, after.events, false)));
    return offered.length === 0 ? [after] : offered.flatMap((o) => run(o.effects ?? [], { ...after, open: true }, walk).flatMap((chosen) => (chosen.over ? [chosen] : node(dialog, o.next, chosen, walk, [...seen, id!]))));
  }).slice(0, MOST);
}

/** Alle Abläufe der Sequenz oder des Gesprächs `id`. `before`: was beim Start schon feststeht */
export function flowsOf(content: FlowContent, on: Scene["on"], id: string, before: readonly FlowEvent[] = []): Flow[] {
  const start: Flow = { t: 0, events: before, open: false, loops: false, over: false, talks: on === "dialog", waits: [] }, walk: Walk = { content, clicks: on === "cutscene" ? "none" : "line", inside: [`${on} ${id}`] };
  return on === "cutscene" ? run(content.cutscenes.get(id)?.steps ?? [], start, walk) : node(id, content.dialogs.get(id)?.start, start, walk, []);
}

function triggered(when: Trigger, { events }: Flow): number | undefined {
  if ("says" in when) return events.filter((e) => e.kind === "say" && e.name === when.says)[(when.nth ?? 1) - 1]?.t;
  if ("runs" in when) return events.find((e) => e.kind === "run" && e.name === when.runs)?.t;
  const flags = new Set<string>(), inventory = new Map<string, number>(), holds = () => evalCondition(when, { flags, inventory });
  if (holds()) return 0;
  return events.find(({ kind, name }) => {
    if (kind === "set") flags.add(name);
    if (kind === "clear") flags.delete(name);
    if (kind === "add") inventory.set(name, 1);
    if (kind === "remove") inventory.delete(name);
    return holds();
  })?.t;
}

/** Sekunden ab Beginn der Szene, zu denen eine Marke erreicht ist. `at` sagt, wann ein Auslöser kommt. Ohne Marke ist es der Beginn. */
export function timeOf(marks: Readonly<Record<string, Mark>>, name: string | undefined, at: (when: Trigger, mark: string) => number | undefined): number | undefined {
  if (name === undefined) return 0;
  const mark = marks[name];
  if (mark === undefined || typeof mark === "number") return mark;
  const from = "mark" in mark ? timeOf(marks, mark.mark, at) : at(mark.when, name);
  return from === undefined ? undefined : from + (mark.after ?? 0);
}
/** Dasselbe in einem Ablauf. `undefined`: Dort kommt die Marke nicht vor. */
export const markTime = ({ marks = {} }: Pick<Scene, "marks">, name: string | undefined, flow: Flow) => timeOf(marks, name, (when) => triggered(when, flow));
/** Beginn jeder Einstellung. `time` liefert die Zeit einer Marke. */
export function shotStarts({ shots }: Pick<Scene, "shots">, time: (mark: string | undefined) => number | undefined): (number | undefined)[] {
  let last: number | undefined = 0;
  return shots.map(({ mark, after = 0 }) => { const from: number | undefined = mark === undefined ? last : time(mark); return (last = from === undefined ? undefined : from + after); });
}
