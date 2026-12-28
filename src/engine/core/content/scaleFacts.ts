// Was ein Effekt an der Waage (FA-E-67) bewirken kann, ohne den ganzen Spielstand zu kennen. Das fragen die Prüfung „Gespräch ohne
// Ausweg“ (dialogExit.ts) und die Prüfung der Szenen in 3D. Offen bleibt oft, was sonst noch auf der Waage liegt: Dann zählt
// jede Summe, die zu dem passt, was bekannt ist.
import type { Condition, Effect, Scale } from "../schema/index.ts";
import { equalFlag, onScaleFlag, overFlag, scaleFlags, statusOf, type ScaleStatus } from "../state/scales.ts";

export type ScaleEffect = Extract<Effect, { type: "putOn" | "takeOff" | "clearScale" }>;
type Scales = ReadonlyMap<string, { def: Scale }>;
/** Bekanntes über den Spielstand, `undefined` heißt offen */
export type KnownState = { flag(name: string): boolean | undefined; item(id: string): boolean | undefined };
/** Ein Wechsel: Flag gesetzt oder gelöscht, Gegenstand erhalten oder abgegeben */
export type Change = { kind: "flag" | "item"; name: string; on: boolean };
/** Ein möglicher Ausgang. `runs`: Liste der Waage, die danach läuft, weil der Stand gewechselt hat */
export type ScaleOutcome = { changes: Change[]; runs?: "balanced" | "tooMuch" };

export const isScaleEffect = (e: Effect): e is ScaleEffect => e.type === "putOn" || e.type === "takeOff" || e.type === "clearScale";

/** Effektlisten der Waage mit ihrem Namen, die dieser Effekt auslösen kann */
export function scaleLists(e: ScaleEffect, scales: Scales): (readonly [name: "balanced" | "tooMuch", list: readonly Effect[]])[] {
  const def = scales.get(e.scale)?.def;
  if (!def || e.type === "clearScale") return [];
  return e.type === "putOn" ? [["balanced", def.balanced], ["tooMuch", def.tooMuch]] : [["balanced", def.balanced]];
}

/** Alle Summen, die sich aus diesen Werten legen lassen. Was über `cap` liegt, zählt als `cap`. */
export function possibleSums(values: readonly number[], cap: number): Set<number> {
  const sums = new Set([0]);
  for (const value of values) for (const sum of [...sums]) sums.add(Math.min(sum + value, cap));
  return sums;
}

/** Gewichte ohne `item`, die zu dem passen, was über die Waage bekannt ist. `extra`: Wert von `item`, falls es schon darauf liegt */
function weightsBeside({ id, target, values }: Scale, { flag }: KnownState, item?: string, extra = 0): number[] {
  const beside = Object.entries(values).filter(([other]) => other !== item);
  const sure = beside.reduce((sum, [other, value]) => (flag(onScaleFlag(id, other)) ? sum + value : sum), 0);
  const open = beside.filter(([other]) => flag(onScaleFlag(id, other)) === undefined).map(([, value]) => value);
  const fits = (weight: number) => {
    const status = statusOf(target, weight + extra), equal = flag(equalFlag(id)), over = flag(overFlag(id));
    return (equal ?? status === "equal") === (status === "equal") && (over ?? status === "over") === (status === "over");
  };
  return [...possibleSums(open, target + 1)].map((sum) => sum + sure).filter(fits);
}

/** Kann es diesen Spielstand geben? Gleichstand bei leerer Waage etwa nicht. */
export const scaleFits = (def: Scale, known: KnownState): boolean => weightsBeside(def, known).length > 0;

const statusChanges = (id: string, status: ScaleStatus): Change[] => [
  { kind: "flag", name: equalFlag(id), on: status === "equal" }, { kind: "flag", name: overFlag(id), on: status === "over" },
];

function cleared({ id, values }: Scale, known: KnownState): Change[] {
  const back = Object.keys(values).filter((item) => known.flag(onScaleFlag(id, item)));
  return [...back.map((name): Change => ({ kind: "item", name, on: true })), ...scaleFlags({ id, values }).map((name): Change => ({ kind: "flag", name, on: false }))];
}

/** Geschieht bei diesem Stand nichts? Was offen ist, gilt als passend: Der Autor bietet den Schritt dort an, wo er geht. */
function isIdle({ type, item }: Exclude<ScaleEffect, { type: "clearScale" }>, { id }: Scale, known: KnownState): boolean {
  const on = known.flag(onScaleFlag(id, item));
  return type === "putOn" ? on === true || known.item(item) === false : on === false;
}

const RUNS: { [S in ScaleStatus]?: "balanced" | "tooMuch" } = { equal: "balanced", over: "tooMuch" };

/** Jeder mögliche Ausgang einmal, zuerst die mit einer Effektliste. Ohne Wechsel in `changes` geschieht nichts. */
export function scaleOutcomes(e: ScaleEffect, scales: Scales, known: KnownState): ScaleOutcome[] {
  const def = scales.get(e.scale)?.def;
  if (!def) return [{ changes: [] }];
  if (e.type === "clearScale") return [{ changes: cleared(def, known) }];
  const value = def.values[e.item];
  if (value === undefined || isIdle(e, def, known)) return [{ changes: [] }];
  const puts = e.type === "putOn", weights = weightsBeside(def, known, e.item, puts ? 0 : value);
  const moved: Change[] = [{ kind: "flag", name: onScaleFlag(def.id, e.item), on: puts }, { kind: "item", name: e.item, on: !puts }];
  const outcomes = new Map(weights.map((weight): [string, ScaleOutcome] => {
    const [empty, full] = [statusOf(def.target, weight), statusOf(def.target, weight + value)], [from, to] = puts ? [empty, full] : [full, empty];
    const runs = from === to ? undefined : RUNS[to];
    return [`${to} ${runs}`, { changes: [...moved, ...statusChanges(def.id, to)], ...(runs && { runs }) }];
  }));
  // Widerspricht sich, was bekannt ist, bleibt der Stand, wie er ist.
  if (outcomes.size === 0) return [{ changes: [] }];
  return [...outcomes.values()].sort((a, b) => Number(b.runs !== undefined) - Number(a.runs !== undefined));
}

const effectOf = ({ kind, name, on }: Change): Effect =>
  kind === "flag" ? { type: on ? "setFlag" : "clearFlag", flag: name } : { type: on ? "addItem" : "removeItem", item: name };

/** Dasselbe für Spielstände als Bitmasken über `facts` (dialogExit.ts). `change` kennt die einfachen Effekte. */
export function scaleMasks(facts: readonly string[], scales: Scales, change: (e: Effect, mask: number) => number[]) {
  const stateOf = (mask: number): KnownState => {
    const read = (fact: string) => (facts.includes(fact) ? (mask & (1 << facts.indexOf(fact))) !== 0 : undefined);
    return { flag: (name) => read(`flag:${name}`), item: (id) => read(`item:${id}`) };
  };
  const named = [...scales.values()].filter(({ def }) => scaleFlags(def).some((flag) => facts.includes(`flag:${flag}`)));
  return {
    after: (e: ScaleEffect, mask: number): number[] =>
      scaleOutcomes(e, scales, stateOf(mask)).flatMap(({ changes }) => changes.reduce((masks, c) => masks.flatMap((m) => change(effectOf(c), m)), [mask])),
    fits: (mask: number): boolean => named.every(({ def }) => scaleFits(def, stateOf(mask))),
  };
}

/**
 * Der Effekt in einem offenen Gespräch, mit `tooMuch` an seiner Stelle, geschrieben als `if`: Es läuft nur, wenn zu viel neu ist.
 * `balanced` fehlt, es wartet auf das Ende des Gesprächs. `inline` setzt die Liste ein, eine leere ergibt den Effekt allein.
 */
export function withTooMuch(e: ScaleEffect, scales: Scales, inline: (list: readonly Effect[], name: string) => Effect[]): Effect[] {
  const tooMuch = scaleLists(e, scales).flatMap(([name, list]) => (name === "tooMuch" ? inline(list, `scale ${e.scale} ${name}`) : []));
  if (tooMuch.length === 0) return [e];
  const over: Condition = { flag: overFlag(e.scale) };
  return [{ type: "if", cond: over, then: [e], else: [e, { type: "if", cond: over, then: tooMuch }] }];
}

/**
 * Wovon abhängt, ob ein `putOn` hier etwas bewirkt: Hat der Spieler das Ding, oder liegt es schon auf der Waage? Nur für Waagen, deren
 * Flags in `facts` vorkommen, und geschrieben wie dort.
 */
export const putFacts = (effects: readonly Effect[], facts: ReadonlySet<string>): string[] => effects.flatMap((e) => {
  if (e.type === "if") return putFacts([...e.then, ...(e.else ?? [])], facts);
  return e.type === "putOn" && [...facts].some((f) => f.startsWith(`flag:scale.${e.scale}.`)) ? [`item:${e.item}`, `flag:${onScaleFlag(e.scale, e.item)}`] : [];
});
