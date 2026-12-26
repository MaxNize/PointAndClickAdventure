// Reparatur der Siegelpresse: Die Kamera folgt der Kraft vom eingesetzten Zahnrad über Abtrieb, Welle und Spindel bis zum
// Stempel, der gerade prägt. Was sich bewegt, steht in world3d/werkstatt/presse.json, Text und Dauer bestimmt der Kern.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { calmMotion } from "../../app/motion.ts";
import type { WorldContext } from "../../world/context.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { Claim, Desk, Shot } from "./desk.ts";
import { lookOf, type Key, type V3 } from "./track.ts";

export const ROOM = "werkstatt", FLAG = "werkstatt.presse-repariert";
/** Dritter Schlag der Presse nach dem Einsetzen (s): Da ist die Kamera am Stempel. */
export const PRINT_SEC = 4.85;
/** Orte an der Presse, raumlokale Meter (assets-src/siegelpresse/layout.ts, Presse bei 7,0/0,6) */
export const PRESS = { gear: [7.49, 1.64, 0.77], output: [7.34, 1.81, 0.77], bevel: [7.0, 1.83, 0.66], die: [7.0, 0.88, 0.62] } satisfies Record<string, V3>;

export const TAKES: readonly (readonly Key[])[] = [[
  { t: 0, position: [7.12, 1.74, 1.86], target: [7.52, 1.62, 0.8], fov: 30, blur: 1.2 },
  { t: 1.2, position: [7.14, 1.74, 1.72], target: PRESS.gear, fov: 30, blur: 1.2 },
  { t: 2.1, position: [7.13, 1.86, 1.62], target: PRESS.output, fov: 30, blur: 1.2 },
  { t: 3.0, position: [7.06, 1.92, 1.62], target: PRESS.bevel, fov: 30, blur: 1.2 },
  { t: 3.7, position: [7.1, 1.6, 1.74], target: [7.0, 1.38, 0.64], fov: 31, blur: 1.2 },
  { t: 4.5, position: [7.18, 1.12, 1.78], target: PRESS.die, fov: 32, blur: 1.2 },
  { t: 5.3, position: [7.24, 1.06, 1.84], target: PRESS.die, fov: 32, blur: 1.2 },
  { t: 6.9, position: [6.85, 0.92, 3.4], target: [6.98, 1.12, 0.6], fov: 36 },
  { t: 12, position: [6.7, 1.0, 3.7], target: [6.98, 1.14, 0.6], fov: 36 },
]];
/** Bei „Bewegung verringern“: ein stehendes Bild, in dem Getriebe und Stempel zu sehen sind */
export const CALM: readonly (readonly Key[])[] = [[{ t: 0, position: [6.8, 1.45, 3.8], target: [7.0, 1.22, 0.6], fov: 36 }]];
/** Rückfahrt zu Lio (s) */
const BACK_SEC = 1.6;
/** Bis dahin wartet der Kern (`wait` in room.json), danach spricht jemand. */
const WAIT_SEC = 1.3;

export function createRepair({ host, stage }: WorldContext, desk: Desk) {
  const { state, events } = host.runtime;
  let claim: Claim | undefined, t = 0, calm = false;
  const off = events.on("flagChanged", ({ flag, on }) => {
    if (flag !== FLAG || !on || stage.active.id !== ROOM) return;
    calm = calmMotion();
    t = 0;
    claim?.release(0);
    claim = desk.claim("reparatur", 20);
    const { frame } = stage.active, world = ([x, y, z]: V3) => frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
    claim.cut((): Shot => { const { position, target, fov, blur } = lookOf(calm ? CALM : TAKES, t), at = world(target); return { position: world(position), target: at, fov, blur, focus: at }; });
  });
  return {
    update(dt: number) {
      if (!claim) return;
      t += dt;
      // Spricht Lio oder ist alles gesagt, geht es zurück zu ihm. Wer weiterklickt, kommt früher an.
      if (t < WAIT_SEC || (state.speech && state.speech.actor !== PLAYER)) return;
      claim.release(calm ? 0 : BACK_SEC);
      claim = undefined;
    },
    /** Eine Türfahrt hat das Pult geräumt. */
    reset() { claim = undefined; },
    dispose: off,
  };
}
