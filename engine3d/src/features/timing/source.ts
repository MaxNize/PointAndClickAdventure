// Einzige Stelle, an der das Bild den Kern nach einem Zeitspiel fragt (FA-E-63, FA-E-64). Sie liest `state.timing`, `content.timings` und
// `timingJudged`. Meldet der Kern noch nichts davon, gibt es keine Zeitspiele, und im Raum ändert sich nichts.
import type { Timing } from "@engine/core/schema/timing.ts";

/** Das offene Zeitspiel. Alles sind Getter, das Bild liest sie jedes Bild neu. */
export type OpenTiming = {
  readonly timing: string; readonly kind: "beat" | "call";
  /** ab 0 */ readonly round: number;
  /** Welche Liste läuft, sonst wird gespielt */ readonly phase: "before" | "play" | "solved" | "boiled";
  /** Eins mehr bei jedem Beginn und Neubeginn einer Runde */ readonly run: number;
  /** ms seit diesem Beginn, steht außerhalb von „play“ */ readonly at: number;
  readonly faults: number; readonly easy: boolean;
  /** `pass`: Durchgänge als Kommazahl */ readonly beat?: { readonly pass: number; readonly beats: readonly { at: number; counts: boolean }[] };
  readonly call?: { readonly act: string; readonly wrong: boolean; readonly shownAt: number };
};
/** `solved`: Runde geschafft. `beat`: der wievielte Schlag der Runde, ab 0, die zum Zuhören zählen mit */
export type Judged = { timing: string; round: number; verdict: "hit" | "miss" | "boiled" | "solved"; beat?: number };
export type TimingSource = {
  readonly open: OpenTiming | undefined;
  spec(timing: string): Timing | undefined;
  onJudged(listener: (e: Judged) => void): () => void;
};

/** Eintrag eines Zeitspiels im Inhalt, geformt wie jede Art aus `JSON_KINDS` */
export type TimingEntry = { def: Timing; file: string };
/** Was der Kern dafür haben muss. Fehlt es, bleibt es bei `undefined`. */
type Core = {
  readonly state: { readonly timing?: OpenTiming | undefined };
  readonly content: { readonly timings?: ReadonlyMap<string, TimingEntry> };
  readonly events: { on(type: "timingJudged", listener: (e: Judged) => void): () => void };
};
export function timingSource(runtime: object): TimingSource {
  const core = runtime as Core;
  return {
    get open() { return core.state.timing; },
    spec: (timing) => core.content.timings?.get(timing)?.def,
    onJudged: (listener) => core.events.on("timingJudged", listener),
  };
}
