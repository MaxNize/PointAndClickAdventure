// Attrappe des Kerns für die Tests der Zeitspiele: ein offenes Spiel, das der Test selbst weiterstellt.
import type { Timing } from "@engine/core/schema/timing.ts";
import { passMs, planBeats, type BeatRound } from "@engine/core/timing/beat.ts";
import { timingSource, type Judged, type OpenTiming, type TimingEntry, type TimingSource } from "./source.ts";

type Fake = Omit<TimingSource, "open"> & { open: OpenTiming | undefined; judge(e: Judged): void };
/** Sie steckt hinter der echten `timingSource`, mit Einträgen in der Form des Kerns (`{ def, file }`). */
export function fakeSource(specs: Readonly<Record<string, Partial<Timing>>> = {}): Fake {
  const listeners = new Set<(e: Judged) => void>(), state: { timing: OpenTiming | undefined } = { timing: undefined };
  const timings = new Map(Object.entries(specs).map(([id, def]): [string, TimingEntry] => [id, { def: def as Timing, file: `timings/${id}.json` }]));
  const source = timingSource({ state, content: { timings }, events: { on(_: string, listener: (e: Judged) => void) { listeners.add(listener); return () => void listeners.delete(listener); } } });
  return {
    get open() { return source.open; }, set open(now) { state.timing = now; },
    spec: source.spec, onJudged: source.onJudged,
    judge(e) { for (const listener of listeners) listener(e); },
  };
}
const FRESH = { timing: "takt", kind: "beat", round: 0, phase: "play", run: 1, at: 0, faults: 0, easy: false } as const;
/** Offenes Taktspiel zu dieser Runde. `pass` und `beats` rechnet es wie der Kern. */
export function openBeat(round: BeatRound, now: Partial<OpenTiming> = {}): OpenTiming {
  const open = { ...FRESH, ...now };
  return { ...open, beat: { pass: open.at / passMs(round, 1), beats: planBeats(round, 1).beats } };
}
export const openCall = (now: Partial<OpenTiming> = {}): OpenTiming => ({ ...FRESH, timing: "ruf", kind: "call", call: { act: "schief", wrong: false, shownAt: 3150 }, ...now });
