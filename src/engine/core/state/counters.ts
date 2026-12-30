// Stand eines Handlungszählers (FA-E-69, Asset-Vertrag: Handlungszähler). Er steckt in Flags `counter.<zähler>.<n>`, eins je
// erreichter Station. Sie sammeln sich an: `counter.x.3` heißt „mindestens drei zählende Handlungen“. So bleibt das Format des
// Spielstands gleich, und Bedingungen lesen den Stand wie jedes andere Flag.
import type { Counter } from "../schema/index.ts";
import type { WorldState } from "./conditions.ts";

/** Diese Flags setzt nur der Kern. `scale.` gehört zur Waage (FA-E-67), `clock.` zur Sanduhr (FA-E-65), `board.` zum Brett (FA-E-68), `round.` zur Schrittrunde (FA-E-71), `timing.` zum Zeitspiel (FA-E-63). */
export const RESERVED_FLAG = /^(?:counter|scale|clock|board|round|timing)\./;

export const counterFlag = (counter: string, station: number): string => `counter.${counter}.${station}`;

/** Ein Flag je Station, in ihrer Reihenfolge */
export const counterFlags = ({ id, stations }: Pick<Counter, "id" | "stations">): string[] =>
  Array.from({ length: stations }, (_, i) => counterFlag(id, i + 1));

/** Letzte erreichte Station, 0 vor der ersten Handlung */
export const stationOf = (counter: Pick<Counter, "id" | "stations">, { flags }: WorldState): number =>
  counterFlags(counter).reduce((last, flag, i) => (flags.has(flag) ? i + 1 : last), 0);
