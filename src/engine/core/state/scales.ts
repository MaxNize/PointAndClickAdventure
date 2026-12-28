// Stand einer Waage (FA-E-67, Asset-Vertrag: Waage). Er steckt in Flags, die nur der Kern setzt: `scale.<waage>.on.<gegenstand>`
// für alles, was darauf liegt, dazu `equal` bei Gleichstand und `over` bei zu viel. So bleibt das Format des Spielstands gleich,
// und Bedingungen lesen den Stand wie jedes andere Flag.
import type { Scale } from "../schema/index.ts";

export type ScaleStatus = "under" | "equal" | "over";
type Scales = ReadonlyMap<string, { def: Scale }>;
type FlagSet = { has(flag: string): boolean };

const onPrefix = (scale: string) => `scale.${scale}.on.`;
export const onScaleFlag = (scale: string, item: string): string => `${onPrefix(scale)}${item}`;
export const equalFlag = (scale: string): string => `scale.${scale}.equal`;
export const overFlag = (scale: string): string => `scale.${scale}.over`;

/** Alle Flags der Waage */
export const scaleFlags = ({ id, values }: Pick<Scale, "id" | "values">): string[] =>
  [...Object.keys(values).map((item) => onScaleFlag(id, item)), equalFlag(id), overFlag(id)];

/** Was auf der Waage liegt, auch wenn `values` es nicht mehr kennt (alter Spielstand) */
export const itemsOn = (scale: string, flags: Iterable<string>): string[] =>
  [...flags].filter((f) => f.startsWith(onPrefix(scale))).map((f) => f.slice(onPrefix(scale).length));

/** Summe der aufgelegten Werte */
export const weightOn = ({ id, values }: Pick<Scale, "id" | "values">, flags: FlagSet): number =>
  Object.entries(values).reduce((sum, [item, value]) => (flags.has(onScaleFlag(id, item)) ? sum + value : sum), 0);

export const statusOf = (target: number, weight: number): ScaleStatus =>
  weight === target ? "equal" : weight > target ? "over" : "under";

/**
 * Flags eines Spielstands mit neu berechnetem Gleichstand: Die Werte können sich geändert haben, seit er gespeichert wurde.
 * Effekte laufen dabei nicht.
 */
export function reweighed(scales: Scales, saved: readonly string[]): Set<string> {
  const flags = new Set(saved);
  for (const { def } of scales.values()) {
    const status = statusOf(def.target, weightOn(def, flags));
    for (const [flag, on] of [[equalFlag(def.id), status === "equal"], [overFlag(def.id), status === "over"]] as const)
      if (on) flags.add(flag);
      else flags.delete(flag);
  }
  return flags;
}
