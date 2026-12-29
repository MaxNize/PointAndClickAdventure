// Stand einer Sanduhr (FA-E-65, Asset-Vertrag: Sanduhr). Gespeichert sind nur Flags, die der Kern setzt: `clock.<uhr>.on`, solange sie
// weder angehalten noch abgelaufen ist, `runs`, solange Sand rinnt, und je vergangenem Zehntel eins von `1` bis `10`. Sie sammeln sich
// an. So bleibt das Format des Spielstands gleich, und Bedingungen lesen den Stand wie jedes andere Flag. Der genaue Rest ist flüchtig.
import type { ClockDef } from "../schema/index.ts";

/** Ein Lauf auf die Millisekunde. `total` gilt bis zum nächsten Start, auch wenn sich `seconds` ändert. `rung`: „abgelaufen“ ist eingereiht. */
export type ClockRun = { left: number; readonly total: number; rung?: true };

export const TENTHS = 10;
export const onFlag = (clock: string): string => `clock.${clock}.on`;
export const runsFlag = (clock: string): string => `clock.${clock}.runs`;
export const tenthFlag = (clock: string, n: number): string => `clock.${clock}.${n}`;
/** Je Zehntel ein Flag, in ihrer Reihenfolge. Das letzte heißt „abgelaufen“. */
export const tenthFlags = (clock: string): string[] => Array.from({ length: TENTHS }, (_, i) => tenthFlag(clock, i + 1));

type FlagSet = { has(flag: string): boolean };
/** Höchstes gesetztes Zehntel, 0 vor dem ersten */
const tenthOf = (clock: string, flags: FlagSet): number => tenthFlags(clock).reduce((last, flag, i) => (flags.has(flag) ? i + 1 : last), 0);

/** Lauf der Uhr. Ohne genauen Rest (nach dem Laden) zählen die Zehntel, ein angebrochenes gilt dann als unverbraucht. */
export function runOf({ id, seconds }: Pick<ClockDef, "id" | "seconds">, { flags, clocks }: { flags: FlagSet; clocks?: ReadonlyMap<string, ClockRun> | undefined }): ClockRun {
  const total = seconds * 1000;
  return clocks?.get(id) ?? { left: (total * (TENTHS - tenthOf(id, flags))) / TENTHS, total };
}
