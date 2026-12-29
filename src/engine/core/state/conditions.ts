// Spielzustand, soweit ihn die Darstellung braucht, und Auswertung von Bedingungen (Asset-Vertrag: Aktionen).
import type { Condition } from "../schema/index.ts";
import type { ClockRun } from "./clocks.ts";

export type WorldState = {
  flags: ReadonlySet<string>;
  inventory: ReadonlyMap<string, number>;
  /** Genauer Rest der Sanduhren (FA-E-65), nur für `readGauge`. Ohne ihn zählen die Zehntel in den Flags. */
  clocks?: ReadonlyMap<string, ClockRun>;
};

export const initialState = (): WorldState => ({ flags: new Set(), inventory: new Map() });

export function evalCondition(cond: Condition, state: WorldState): boolean {
  if ("flag" in cond) return state.flags.has(cond.flag);
  if ("hasItem" in cond) return (state.inventory.get(cond.hasItem) ?? 0) > 0;
  if ("not" in cond) return !evalCondition(cond.not, state);
  if ("all" in cond) return cond.all.every((c) => evalCondition(c, state));
  if ("any" in cond) return cond.any.some((c) => evalCondition(c, state));
  return cond.atLeast.of.filter((c) => evalCondition(c, state)).length >= cond.atLeast.count;
}

/**
 * Teilbedingungen von `not`, `all`, `any` und `atLeast`, leer bei `flag` und `hasItem`. Wer nur wissen will, welche Flags
 * und Gegenstände eine Bedingung liest, steigt hierüber ab und kennt so jede Art der Verschachtelung.
 */
export function subConditions(cond: Condition): readonly Condition[] {
  if ("not" in cond) return [cond.not];
  if ("all" in cond) return cond.all;
  if ("any" in cond) return cond.any;
  return "atLeast" in cond ? cond.atLeast.of : [];
}

/** Ohne Bedingung ist etwas immer sichtbar. */
export const isVisible = (visibleIf: Condition | undefined, state: WorldState) =>
  visibleIf === undefined || evalCondition(visibleIf, state);
