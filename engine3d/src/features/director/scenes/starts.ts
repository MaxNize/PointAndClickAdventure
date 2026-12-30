// Was beim Start einer Szene nicht gelten kann (FA-E-41, FA-E-52): In einem Spiel aus Schichten (docs/vertrag/schicht.md) bleiben die
// Szenen der Kapitel darunter stehen. Hängt jede ihrer Startstellen daran, dass ein späteres Kapitel noch nicht begonnen hat, ist dessen
// Flag in der Szene sicher nicht gesetzt. Im Zweifel kann es gesetzt sein, dann meldet scene.end-jump wie ohne Schichten.
import type { ContentIndex } from "@engine/core/content/load.ts";
import { laterLists } from "@engine/core/content/laterLists.ts";
import type { Condition, DialogNode, Effect } from "@engine/core/schema/index.ts";
import type { Scene } from "../../../world/sceneSchema.ts";
import { mayHold } from "./facts.ts";
import type { FlowEvent } from "./flow.ts";

/** Zahl der begonnenen Kapitel. Das Flag eines Kapitels setzt alle darunter voraus (`layer.invalid`), andere Mischungen gibt es nicht. */
type Stand = number;
type Start = { list: readonly Effect[]; guards: readonly Condition[] };

/** Effektlisten, die von selbst oder mit einem Klick beginnen, je mit den Bedingungen der Ziele und Figuren darum */
function startsIn(value: unknown, guards: readonly Condition[] = []): Start[] {
  if (value === null || typeof value !== "object") return [];
  if (Array.isArray(value) && value.length > 0 && value.every((e) => typeof (e as { type?: unknown } | null)?.type === "string")) return [{ list: value as Effect[], guards }];
  const { visibleIf } = value as { visibleIf?: Condition }, all = visibleIf ? [...guards, visibleIf] : guards;
  return Object.values(value).flatMap((v) => startsIn(v, all));
}
/** Räume und Gegenstände, dazu alles, was für sich läuft: Hier weiß niemand, in welchem Kapitel es auslöst. Epiloge laufen nur dort, wo `startEpilog` steht. */
function allStarts({ rooms, items, counters, scales, clocks, boards, rounds, timings }: ContentIndex): Start[] {
  const calm = [...timings.values()].flatMap(({ def }): Effect[] => (def.kind !== "heat" ? [{ type: "startDialog", dialog: def.calm }] : []));
  return [...[rooms, items, counters, scales, clocks, boards, rounds, timings].flatMap((files) => [...files.values()].flatMap(({ def }) => startsIn(def))), { list: calm, guards: [] }];
}

/** Zu jeder Sequenz und jedem Gespräch, die irgendwo beginnen: In welchen Ständen geht das? Schlüssel ist `<on> <id>`. */
function standsOf(content: ContentIndex, sinces: readonly string[]): Map<string, Set<Stand>> {
  const reached = new Map<string, Set<Stand>>(), after = new Map<string, Set<Stand>>(), all = Array.from({ length: sinces.length + 1 }, (_, n) => n);
  const events = all.map((n) => sinces.map((name, i): FlowEvent => ({ t: 0, kind: i < n ? "set" : "clear", name })));
  const may = (when: Condition | undefined, at: Stand, want = true) => when === undefined ? want : mayHold(when, events[at]!, want);
  let grew = true, done = new Set<string>();
  /** Stände nach `name`, wenn es in `at` beginnt. Ruft es sich selbst auf, zählt, was der vorige Durchgang ergab. */
  function enter(name: string, at: Stand, visit: () => readonly Stand[]): readonly Stand[] {
    const key = `${name} ${at}`, out = after.get(key) ?? new Set();
    if (done.has(key)) return [...out];
    done.add(key); after.set(key, out);
    for (const to of visit()) if (!out.has(to)) { out.add(to); grew = true; }
    return [...out];
  }
  const start = (name: string, at: Stand, visit: () => readonly Stand[]) => { reached.set(name, (reached.get(name) ?? new Set()).add(at)); return enter(name, at, visit); };
  const run = (list: readonly Effect[], from: Stand): readonly Stand[] => list.reduce<readonly Stand[]>((ats, e) => [...new Set(ats.flatMap((at) => step(e, at)))], [from]);
  /** Zahl der Kapitel unter dem mit diesem Flag, `undefined`: ein anderes Flag */
  const below = (name: string) => { const i = sinces.indexOf(name); return i < 0 ? undefined : i; };
  const steps: { [T in Effect["type"]]?: (e: Extract<Effect, { type: T }>, at: Stand) => readonly Stand[] } = {
    if: (e, at) => [...(may(e.cond, at) ? run(e.then, at) : []), ...(may(e.cond, at, false) ? run(e.else ?? [], at) : [])],
    startCutscene: (e, at) => start(`cutscene ${e.cutscene}`, at, () => run(content.cutscenes.get(e.cutscene)?.steps ?? [], at)),
    startDialog: (e, at) => start(`dialog ${e.dialog}`, at, () => talk(e.dialog, content.dialogs.get(e.dialog)?.start, at)),
    changeRoom: (e, at) => enter(`room ${e.room}`, at, () => run(content.rooms.get(e.room)?.def.onEnter ?? [], at)),
    setFlag: (e, at) => [Math.max(at, (below(e.flag) ?? -1) + 1)],
    clearFlag: (e, at) => [Math.min(at, below(e.flag) ?? at)],
  };
  const step = (e: Effect, at: Stand): readonly Stand[] => (steps[e.type] as ((e: Effect, at: Stand) => readonly Stand[]) | undefined)?.(e, at) ?? [at, ...laterLists(e, content).flatMap(({ name, list }) => enter(name, at, () => run(list, at)))];
  function talk(dialog: string, id: string | undefined, from: Stand): readonly Stand[] {
    const def: DialogNode | undefined = id === undefined ? undefined : content.dialogs.get(dialog)?.nodes[id];
    if (!def) return [from];
    return enter(`dialog ${dialog} ${id}`, from, () => run(def.effects ?? [], from).flatMap((at) => [at, ...(def.options ?? []).filter((o) => may(o.if, at) && (o.lockedIf === undefined || may(o.lockedIf, at, false))).flatMap((o) => run(o.effects ?? [], at).flatMap((to) => talk(dialog, o.next, to)))]));
  }
  const starts = allStarts(content);
  while (grew) {
    grew = false; done = new Set();
    for (const { list, guards } of starts) for (const at of all) if (guards.every((when) => may(when, at))) run(list, at);
  }
  return reached;
}

/**
 * Je Szene die Flags aus `sinces` (die unterste Schicht zuerst), die bei ihrem Start nicht gelten können, als Ereignisse vor ihrem Ablauf.
 * Findet sich keine Startstelle, bleibt alles offen.
 */
export function closedAtStart(content: ContentIndex, sinces: readonly string[] = []): (on: Scene["on"], id: string) => readonly FlowEvent[] {
  const stands = sinces.length ? standsOf(content, sinces) : new Map<string, Set<Stand>>();
  return (on, id) => { const most = Math.max(...(stands.get(`${on} ${id}`) ?? [sinces.length])); return sinces.slice(most).map((name) => ({ t: 0, kind: "clear", name })); };
}
