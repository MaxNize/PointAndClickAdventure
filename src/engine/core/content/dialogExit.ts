// Prüfung „Gespräch ohne Ausweg“ (NF-V-01, FA-E-46, Asset-Vertrag: Dialog). `dialog.no-end` sieht nur den Knotengraphen.
// Hier zählen auch `if` und `lockedIf`: Führen in einem Spielstand nur noch Antworten im Kreis, endet das Gespräch nie,
// und Speichern bleibt gesperrt. Gespielt wird wie in dialog/session.ts: Ist an einem Knoten nichts wählbar, endet es.
import type { Condition, Counter, Cutscene, Dialog, Effect, Epilog, Scale, Timing } from "../schema/index.ts";
import { boardPrefix } from "../state/boards.ts";
import { evalCondition, subConditions, type WorldState } from "../state/conditions.ts";
import { counterFlag } from "../state/counters.ts";
import { roundPrefix, taskFlag } from "../state/rounds.ts";
import { afterStart, afterStop, clockFits } from "./clockFacts.ts";
import { afterAdvance, afterReset } from "./counterFacts.ts";
import { isScaleEffect, putFacts, scaleMasks, withTooMuch } from "./scaleFacts.ts";

type Option = NonNullable<Dialog["nodes"][string]["options"]>[number];
type Cutscenes = ReadonlyMap<string, Pick<Cutscene, "steps">>;
type Lists = { cutscenes: Cutscenes; counters: ReadonlyMap<string, { def: Pick<Counter, "stations" | "arrived"> }>; scales: ReadonlyMap<string, { def: Scale }>; clocks: ReadonlyMap<string, unknown>; epilogs: ReadonlyMap<string, { def: Pick<Epilog, "after"> }> };
/**
 * Was das Gespräch außer sich selbst kennt: Zwischensequenzen, Epiloge, Handlungszähler, Waagen und Sanduhren, die es anstößt, und Höchstmengen seiner Gegenstände.
 * Dazu Zeitspiele: Als ruhige Fassung beginnt es auch am Knoten einer Runde (FA-E-85).
 */
export type Around = Lists & { timings?: ReadonlyMap<string, { def: Pick<Timing, "calm" | "rounds"> }>; items: ReadonlyMap<string, { def: { maxCount?: number } }> };

/** So viele Flags und Gegenstände spielt die Prüfung in allen Kombinationen durch (2^n Spielstände). */
export const MAX_FACTS = 10;

const isFree = (o: Option) => o.if === undefined && o.lockedIf === undefined;

/** Knoten, die in jedem Spielstand zu einem Ende führen: über Antworten ohne Bedingung oder weil keine Antwort in einen Kreis führt. */
function alwaysEnds(d: Dialog): Set<string> {
  const safe = new Set<string>();
  for (let before = -1; before < safe.size; ) {
    before = safe.size;
    for (const [id, { options = [] }] of Object.entries(d.nodes)) {
      const out = (o: Option) => o.end === true || safe.has(o.next!);
      if (options.every(out) || options.some((o) => isFree(o) && out(o))) safe.add(id);
    }
  }
  return safe;
}

/** Name und Effekte einer Zwischensequenz oder eines Epilogs, die an der Stelle des Effekts laufen */
const startedBy = (e: Effect, { cutscenes, epilogs }: Lists): [name: string, list?: readonly Effect[]] | undefined =>
  (e.type === "startCutscene" ? [`cutscene ${e.cutscene}`, cutscenes.get(e.cutscene)?.steps] : e.type === "startEpilog" ? [`epilog ${e.epilog}`, epilogs.get(e.epilog)?.def.after] : undefined);

/**
 * Effekte samt Zwischensequenzen und Folgen eines Epilogs an ihrer Stelle, nach `advance` dazu „angekommen“, falls das Flag der letzten Station gilt.
 * Eine Waage bringt `tooMuch` mit, ihr `balanced` läuft erst nach dem Gespräch.
 * `open` bricht ab, was sich gegenseitig startet.
 */
function inline(effects: readonly Effect[], lists: Lists, open: readonly string[] = []): Effect[] {
  const enter = (name: string, list: readonly Effect[] = []) => (open.includes(name) ? [] : inline(list, lists, [...open, name]));
  const expand = (e: Effect): Effect[] => {
    if (e.type === "if") return [{ ...e, then: inline(e.then, lists, open), else: inline(e.else ?? [], lists, open) }];
    const counter = e.type === "advance" ? lists.counters.get(e.counter)?.def : undefined;
    if (e.type === "advance" && counter?.arrived.length) return [e, { type: "if", cond: { flag: counterFlag(e.counter, counter.stations) }, then: enter(`counter ${e.counter}`, counter.arrived) }];
    const started = startedBy(e, lists);
    return started ? enter(...started) : [e];
  };
  return effects.flatMap((e) => (isScaleEffect(e) ? withTooMuch(e, lists.scales, (list, name) => enter(name, list)) : expand(e)));
}

/** Was die Bedingungen lesen, je Eintrag ein Bit des Spielstands: `flag:<name>` oder `item:<id>`. */
function readFacts(conditions: readonly Condition[], facts = new Set<string>()): Set<string> {
  for (const c of conditions) {
    if ("flag" in c) facts.add(`flag:${c.flag}`);
    if ("hasItem" in c) facts.add(`item:${c.hasItem}`);
    readFacts(subConditions(c), facts);
  }
  return facts;
}

const effectConditions = (effects: readonly Effect[]): Condition[] =>
  effects.flatMap((e) => (e.type === "if" ? [e.cond, ...effectConditions(e.then), ...effectConditions(e.else ?? [])] : []));

/** Spielstände als Bitmasken über `facts`. */
function worlds(facts: readonly string[], { items, scales, clocks }: Pick<Around, "items" | "scales" | "clocks">) {
  const known = new Map<number, WorldState>();
  const world = (mask: number): WorldState => {
    const names = (kind: string) => facts.filter((f, i) => mask & (1 << i) && f.startsWith(kind)).map((f) => f.slice(kind.length));
    const w = known.get(mask) ?? { flags: new Set(names("flag:")), inventory: new Map(names("item:").map((id) => [id, 1])) };
    known.set(mask, w);
    return w;
  };
  const holds = (c: Condition, mask: number) => evalCondition(c, world(mask));
  const bits = (match: (fact: string) => boolean) => facts.reduce((sum, f, i) => (match(f) ? sum | (1 << i) : sum), 0);

  /** Spielstände nach einem einfachen Effekt. Wer hier fehlt, ändert nichts, was die Prüfung sieht. */
  const AFTER: { [T in Effect["type"]]?: (e: Extract<Effect, { type: T }>, mask: number) => number[] } = {
    setFlag: (e, mask) => [mask | bits((f) => f === `flag:${e.flag}`)],
    clearFlag: (e, mask) => [mask & ~bits((f) => f === `flag:${e.flag}`)],
    addItem: (e, mask) => [mask | bits((f) => f === `item:${e.item}`)],
    pickUp: (e, mask) => [mask | bits((f) => f === `item:${e.item}` || (f.startsWith("flag:item.") && f.endsWith(`.${e.item}.taken`)))],
    // Danach kann noch ein weiteres Stück im Inventar liegen, außer es gibt höchstens eines.
    removeItem: (e, mask) => [...new Set([...(items.get(e.item)?.def.maxCount === 1 ? [] : [mask]), mask & ~bits((f) => f === `item:${e.item}`)])],
    advance: (e, mask) => afterAdvance(facts, e.counter, mask),
    resetCounter: (e, mask) => [afterReset(facts, e.counter, mask)],
    startClock: (e, mask) => [afterStart(facts, e.clock, mask)],
    stopClock: (e, mask) => [afterStop(facts, e.clock, mask)],
    // `openBoard` und `startTiming` fehlen: In einem Gespräch öffnet kein Brett und kein Zeitspiel (`board.in-scene`, `timing.in-scene`).
    resetBoard: (e, mask) => [mask & ~bits((f) => f.startsWith(`flag:${boardPrefix(e.board)}`))],
    // Eine erledigte Aufgabe öffnet nicht wieder. `stepRound` fehlt: Was ein Schritt ergibt, hängt davon ab, wo die Figuren stehen.
    startTask: (e, mask) => [mask & bits((f) => f === `flag:${roundPrefix(e.round)}done.${e.task}`) ? mask : mask | bits((f) => f === `flag:${taskFlag(e.round, e.task)}`)],
    resetRound: (e, mask) => [mask & ~bits((f) => f.startsWith(`flag:${roundPrefix(e.round)}`))],
  };
  const change = (e: Effect, mask: number): number[] => (AFTER[e.type] as ((e: Effect, mask: number) => number[]) | undefined)?.(e, mask) ?? [mask];
  const weighed = scaleMasks(facts, scales, change);

  /** Spielstände nach den Effekten. `undefined`: Der Dialog ist zu (Raumwechsel oder Spielende). */
  function run(effects: readonly Effect[], mask: number): Array<number | undefined> {
    const [e, ...rest] = effects;
    if (!e) return [mask];
    if (e.type === "changeRoom" || e.type === "endGame") return [undefined];
    if (e.type === "if") return run([...(holds(e.cond, mask) ? e.then : (e.else ?? [])), ...rest], mask);
    return (isScaleEffect(e) ? weighed.after(e, mask) : change(e, mask)).flatMap((m) => run(rest, m));
  }
  /** Spielstand in Worten, für die Meldung */
  const describe = (mask: number) => facts.map((f, i) => `${mask & (1 << i) ? "mit" : "ohne"} ${f.startsWith("flag:") ? "Flag" : "Gegenstand"} „${f.slice(5)}“`).join(", ");
  return { holds, run, describe, fits: (mask: number) => weighed.fits(mask) && clockFits(facts, clocks.keys(), mask) };
}

/** Knoten, an denen es beginnen kann: am Start und als ruhige Fassung an jeder Runde */
const startsOf = (d: Dialog, timings: Around["timings"]): string[] =>
  [d.start, ...[...(timings?.values() ?? [])].flatMap(({ def }) => (def.calm === d.id ? def.rounds.map((r) => r.calm) : []))];

/**
 * Knoten, an denen das Gespräch in mindestens einem Spielstand nie mehr endet, mit einem solchen Spielstand in Worten.
 * Am Start, auch am Knoten einer Runde, gilt jede Kombination der gelesenen Flags und Gegenstände als möglich,
 * außer eine Waage oder Sanduhr könnte so nicht stehen. Zu `putOn` gehört, ob das Ding da ist. Danach zählen die Effekte des Gesprächs
 * und seiner Zwischensequenzen. Genannt sind nur Knoten mit einer bedingten Antwort, dort lässt es sich beheben: Einen
 * gibt es immer, weil der Knotengraph sonst gar kein Ende hätte (`dialog.no-end`).
 * Bei mehr als `MAX_FACTS` zählt jeder erreichte Knoten ohne Weg aus freien Antworten, dann ohne Spielstand.
 */
export function trappedNodes(d: Dialog, reachable: ReadonlySet<string>, { items, timings, ...lists }: Around): Map<string, string | undefined> {
  const safe = alwaysEnds(d);
  const risky = new Set([...reachable].filter((id) => !safe.has(id)));
  if (risky.size === 0) return new Map();
  const conditional = (id: string) => d.nodes[id]!.options?.some((o) => !isFree(o)) === true;

  const nodes = new Map([...reachable].map((id) => {
    const { effects = [], options = [] } = d.nodes[id]!;
    return [id, { effects: inline(effects, lists), options: options.map((o) => ({ ...o, effects: inline(o.effects ?? [], lists) })) }];
  }));
  const conditions = [...nodes.values()].flatMap((n) => [
    ...effectConditions(n.effects),
    ...n.options.flatMap((o) => [...[o.if, o.lockedIf].filter((c) => c !== undefined), ...effectConditions(o.effects)]),
  ]);
  const read = readFacts(conditions), effectsAt = [...nodes.values()].flatMap((n) => [...n.effects, ...n.options.flatMap((o) => o.effects)]);
  const facts = [...new Set([...read, ...putFacts(effectsAt, read)])];
  if (facts.length > MAX_FACTS) return new Map([...risky].filter(conditional).map((id) => [id, undefined]));

  const { holds, run, describe, fits } = worlds(facts, { items, scales: lists.scales, clocks: lists.clocks });
  const END = "";
  const enter = (id: string, mask: number): string[] => {
    const node = nodes.get(id);
    return node ? run(node.effects, mask).map((m) => (m === undefined ? END : `${m} ${id}`)) : [END];
  };
  /** Auswahl an einem Knoten in einem Spielstand → was auf jede wählbare Antwort folgt. */
  const follow = (state: string): string[] => {
    const cut = state.indexOf(" ");
    const mask = Number(state.slice(0, cut));
    const open = nodes.get(state.slice(cut + 1))!.options.filter((o) => (!o.if || holds(o.if, mask)) && !(o.lockedIf && holds(o.lockedIf, mask)));
    if (open.length === 0) return [END];
    return open.flatMap((o) => run(o.effects, mask).flatMap((m) => (m === undefined || o.next === undefined ? [END] : enter(o.next, m))));
  };

  const starts = startsOf(d, timings);
  const before = new Map<string, string[]>([[END, []]]);
  const todo = Array.from({ length: 1 << facts.length }, (_, mask) => mask).filter(fits).flatMap((mask) => starts.flatMap((id) => enter(id, mask)));
  const seen = new Set([END]);
  for (let state = todo.pop(); state !== undefined; state = todo.pop()) {
    if (seen.has(state)) continue;
    seen.add(state);
    for (const next of follow(state)) {
      const from = before.get(next);
      if (from) from.push(state);
      else before.set(next, [state]);
      todo.push(next);
    }
  }
  const ending = new Set<string>();
  for (const back = [END]; back.length > 0; ) {
    const state = back.pop()!;
    if (ending.has(state)) continue;
    ending.add(state);
    back.push(...(before.get(state) ?? []));
  }
  const stuck = [...seen].filter((s) => !ending.has(s)).map((s): [string, string] => [s.slice(s.indexOf(" ") + 1), describe(Number(s.slice(0, s.indexOf(" "))))]);
  return new Map(stuck.filter(([id]) => conditional(id)));
}
