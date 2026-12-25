// Klang des letzten Blicks und der Ankunft im Zimmer. Alles baut auf den ersten Schnitt hin: Der Wind wird breiter, unter dem Kapitelnamen
// wächst ein Ton, die Glocke der Akademie schlägt, und mitten hinein bricht alles ab. Danach ist das Zimmer fast still.
import { MathUtils } from "three/webgpu";
import { soundBoard } from "../../features/sound/board.ts";
import type { Spot } from "../../features/sound/mixer.ts";
import { ARRIVAL, PARTING } from "../farewell/score.ts";
import { BELL, BELL_AT } from "./ride.ts";
import { dueIn, towards, type Timed } from "./timed.ts";

/** Der zweite Schlag klingt beim Schnitt noch. Das macht den Schnitt hörbar. */
export const PARTING_CUES: readonly Timed<"szene-glocke" | "szene-schrift">[] = [
  { at: PARTING.name - 0.5, do: "szene-glocke" }, { at: PARTING.name, do: "szene-schrift" }, { at: PARTING.cut - 1.1, do: "szene-glocke" },
];
export const ARRIVAL_CUES: readonly Timed<string>[] = [
  { at: 0.05, do: "szene-flur" }, { at: ARRIVAL.open[1]![0], do: "szene-tuer-auf" }, { at: ARRIVAL.open[4]![0] - 0.06, do: "szene-tuer-zu" },
];
/** Wind und Gras zur Zeit `t` des letzten Blicks */
export const partingAir = (t: number) => 1 + 0.7 * MathUtils.smoothstep(t, PARTING.name - 2, PARTING.cut);

export function createPartingSound() {
  let stop: (() => void) | undefined, now = 0;
  return {
    update(t: number, dt: number, eye: Spot) {
      stop ??= soundBoard.lead({ atCamera: true, level: (key) => (key === "wind" || key === "gras" ? partingAir(now) : undefined) });
      now = t;
      for (const key of dueIn(PARTING_CUES, t - dt, t)) soundBoard.play({ key, ...(key === "szene-glocke" ? towards(eye, BELL, BELL_AT) : {}) });
    },
    leave() { stop?.(); stop = undefined; },
  };
}
export const arrivalSound = (t: number, dt: number, door: Spot) => { for (const key of dueIn(ARRIVAL_CUES, t - dt, t)) soundBoard.play({ key, at: door }); };
