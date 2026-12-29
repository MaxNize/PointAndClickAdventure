// Was die schlichte Ansicht eines Zeitspiels zeigt (FA-E-63, FA-E-64), ohne Browser. Regeln stehen im Kern.
import type { Timing } from "../../core/schema/index.ts";
import type { OpenTiming } from "../../core/timing/types.ts";

/** So lange (ms) füllt sich der Ring vor einem Schlag, und so lange bleibt er danach voll. Er füllt sich immer gleich schnell, das macht den Schlag lesbar. */
const FILL_MS = 1000, FULL_MS = 120;

/** Füllung des Rings, 1 genau auf dem Schlag. Liegen Schläge enger als `FILL_MS`, beginnt er nach dem vorigen von vorn. */
export function ringOf({ at, beat }: Pick<OpenTiming, "at" | "beat">): number {
  const beats = beat?.beats ?? [], next = beats.findIndex((b) => b.at > at), last = beats[next < 0 ? beats.length - 1 : next - 1];
  if (last && at - last.at < FULL_MS) return 1;
  const goal = beats[next];
  return goal ? Math.max(0, 1 - (goal.at - at) / Math.min(FILL_MS, goal.at - (last ? last.at + FULL_MS : -Infinity))) : 0;
}
/** Kommt als nächstes noch ein Schlag zum Zuhören? */
const listens = ({ at, beat }: OpenTiming) => beat?.beats.find((b) => b.at > at)?.counts === false;

/** Der Satz dazu, auch für Vorleser. Außerhalb von `play` erzählt die Runde selbst. */
export function wordsOf(def: Timing, timing: OpenTiming): string {
  if (timing.phase !== "play" || def.kind === "heat") return "";
  if (def.kind === "beat") return listens(timing) ? "Erst zuhören: Voll ist der Ring genau auf dem Schlag." : "Jetzt mitmachen: Klick oder Leertaste, sobald der Ring voll ist.";
  return timing.call?.wrong ? def.rounds[timing.round]?.seen ?? "Da stimmt etwas nicht." : "Noch stimmt alles.";
}
