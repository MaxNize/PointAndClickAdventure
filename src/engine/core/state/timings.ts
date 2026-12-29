// Stand eines Zeitspiels (FA-E-63, FA-E-64). Er steckt in Flags, die nur der Kern setzt: `timing.<spiel>.round.<n>` je geschaffter
// Runde, `boiled.<n>` für „mindestens n-mal übergekocht“ und `solved`. So bleibt das Format des Spielstands gleich, und Bedingungen
// lesen den Stand wie jedes andere Flag. Was gerade läuft, steht nur in `GameState.timing`.
import type { Timing } from "../schema/index.ts";

type Flags = ReadonlySet<string>;

const prefix = (timing: string) => `timing.${timing}.`;
/** Runde `n` geschafft, ab 1 */
export const timingRoundFlag = (timing: string, n: number): string => `${prefix(timing)}round.${n}`;
export const timingBoiledFlag = (timing: string, n: number): string => `${prefix(timing)}boiled.${n}`;
export const timingSolvedFlag = (timing: string): string => `${prefix(timing)}solved`;

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
export const timingRoundFlags = ({ id, rounds }: Timing): string[] => upTo(rounds.length).map((n) => timingRoundFlag(id, n));
/** Nach `easy.after` zählt kein Überkochen mehr weiter. */
const boiledFlags = ({ id, easy }: Timing) => upTo(easy.after).map((n) => timingBoiledFlag(id, n));
/** Alle Flags des Spiels */
export const timingFlags = (def: Timing): string[] => [...timingRoundFlags(def), ...boiledFlags(def), timingSolvedFlag(def.id)];

/** Wie oft es schon übergekocht ist, höchstens `easy.after` */
export const boiledCount = (def: Timing, flags: Flags): number =>
  boiledFlags(def).reduce((last, flag, i) => (flags.has(flag) ? i + 1 : last), 0);
/** Erste offene Runde, ab 0. Sind alle geschafft, die Zahl der Runden */
export function firstOpenRound(def: Timing, flags: Flags): number {
  const open = timingRoundFlags(def).findIndex((flag) => !flags.has(flag));
  return open < 0 ? def.rounds.length : open;
}
