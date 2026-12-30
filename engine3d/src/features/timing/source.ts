// Einzige Stelle, an der das Bild den Kern nach einem Zeitspiel fragt (FA-E-63, FA-E-64, FA-E-66). Sie liest `state.timing`, `content.timings` und
// `timingJudged`. Meldet der Kern noch nichts davon, gibt es keine Zeitspiele, und im Raum ändert sich nichts.
import type { Timing } from "@engine/core/schema/timing.ts";
import type { OpenTiming, TimingJudged as Judged } from "@engine/core/timing/types.ts";

export type { OpenHeat, OpenTiming, TimingJudged as Judged } from "@engine/core/timing/types.ts";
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
