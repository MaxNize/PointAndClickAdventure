// Hochfahren des Maschinenraums: Der Countdown zeigt, was gleich aufwacht (Zahnräder, Kessel, Schacht), danach zeigt
// dieselbe Reihe, wie es läuft. Beim „Eins …“ steht der Schacht schon vorn im Bild: Die Klappe springt im selben Schritt
// auf, in dem der Kern die Maschine anwirft. Was sich bewegt, steht in world3d/maschinenraum, Text und Dauer im Kern.
import { calmMotion } from "../../app/motion.ts";
import type { WorldContext } from "../../world/context.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { Claim, Desk, Shot } from "./desk.ts";
import { lookOf, type Key, type V3 } from "./track.ts";

export const ROOM = "maschinenraum", SWITCH = "hotspot-schalter", RUNS = "maschinenraum.laeuft";
const [A, B, C] = ["maschinenraum.hebel-a", "maschinenraum.hebel-b", "maschinenraum.hebel-c"];
/** Orte, raumlokale Meter (Maße in assets-src/<asset>/layout.ts, Plätze in base.json) */
export const PARTS = {
  bigGear: [3.45, 2.16, 0.43], smallGear: [3.88, 2.94, 0.43], fire: [1.62, 0.5, 1.5], beacon: [2.12, 2.34, 1.09], whistle: [1.57, 2.6, 1.34],
  shaft: [7.5, 0.64, 0.06], flap: [7.5, 0.4, 0.3], knife: [6.65, 1.2, 0.56],
} satisfies Record<string, V3>;

/** Ein Bild je Satz des Countdowns. Das letzte läuft über den Start hinaus weiter. */
export const COUNTDOWN: readonly (readonly Key[])[] = [
  // „Richtige Stellung!“: über Kolbens Schulter auf Lio am Schalter, dahinter die stille Maschine
  [{ t: 0, position: [8.7, 1.66, 4.35], target: [5.95, 1.42, 1.87], fov: 31 }, { t: 9, position: [8.38, 1.6, 4.05], target: [5.8, 1.42, 1.6], fov: 29 }],
  // „Drei …“
  [{ t: 0, position: [4.25, 1.2, 2.45], target: [3.55, 2.32, 0.45], fov: 38 }, { t: 3, position: [4.08, 1.3, 2.15], target: [3.55, 2.36, 0.45], fov: 37 }],
  // „Zwei …“
  [{ t: 0, position: [2.75, 0.8, 3.7], target: [1.72, 0.95, 1.5], fov: 34 }, { t: 3, position: [2.6, 0.78, 3.35], target: [1.7, 0.9, 1.5], fov: 34 }],
  // „Eins …“ und der Start: rechts der Schacht, in der Mitte Lio am Schalter, links dahinter der Kessel
  [{ t: 0, position: [9.05, 1.12, 2.55], target: [6.5, 1.17, 0.86], fov: 42 }, { t: 5, position: [8.75, 1.04, 2.4], target: [6.45, 1.05, 0.82], fov: 42 }],
];
/** Ab hier nach dem Start löst die laufende Maschine das Bild mit dem Schacht ab (s). */
export const FIRST_CUT = 1.9;
/** Nach dem Start: Zahnräder, Feuer, hinauf zu Dampf und Warnlampe, zuletzt das Siegel im Schacht */
export const RUNNING: readonly (readonly Key[])[] = [
  [{ t: FIRST_CUT, position: [4.3, 1.22, 2.4], target: [3.55, 2.3, 0.45], fov: 38 }, { t: 4.2, position: [3.7, 1.42, 2.0], target: [3.6, 2.42, 0.45], fov: 37 }],
  [
    { t: 3.7, position: [2.55, 0.72, 3.15], target: [1.7, 0.6, 1.5], fov: 34 },
    { t: 4.6, position: [2.62, 0.86, 3.25], target: [1.72, 0.85, 1.5], fov: 34 },
    { t: 5.6, position: [2.95, 1.6, 2.95], target: [1.95, 2.15, 1.15], fov: 36 },
    { t: 6.4, position: [2.92, 1.95, 2.5], target: [2.14, 2.42, 1.1], fov: 34 },
    { t: 7.4, position: [2.9, 2.0, 2.42], target: [2.16, 2.44, 1.1], fov: 34 },
  ],
  [{ t: 7, position: [8.3, 1.02, 1.75], target: [7.5, 0.72, 0], fov: 32 }, { t: 10, position: [7.95, 0.92, 1.35], target: [7.5, 0.68, 0], fov: 32 }],
];
/** Rückfahrt zu Lio (s) */
const BACK_SEC = 1.6;
/** Die Klappe schlägt an (s nach dem Start, wie im Klang `schachtklappe`). */
const BANG_SEC = 0.34;

/** Zittern des Bildes beim Aufschlag der Klappe und mit der anlaufenden Maschine (m) */
export function tremor(t: number): number {
  if (t < BANG_SEC) return 0;
  const since = t - BANG_SEC;
  return 0.014 * Math.exp(-since * 7) * Math.cos(since * 70) + 0.0012 * Math.min(1, since / 3) * Math.sin(t * 47) * Math.sin(t * 5.3);
}

/** Blick: `beat` Satz des Countdowns, `t` Sekunden seit seinem Beginn, `run` Sekunden seit dem Start */
export function startupLook(beat: number, t: number, run: number | undefined) {
  if (run !== undefined && run >= FIRST_CUT) return lookOf(RUNNING, run);
  return lookOf([COUNTDOWN[run === undefined ? Math.min(beat, COUNTDOWN.length - 1) : COUNTDOWN.length - 1]!], t);
}

export function createStartup({ host, stage, events }: WorldContext, desk: Desk) {
  const { state, events: core } = host.runtime;
  let claim: Claim | undefined, beat = 0, t = 0, run: number | undefined, line: typeof state.speech;
  const offs = [
    events.on("interactionStarted", ({ target, verb }) => {
      if (stage.active.id !== ROOM || target !== SWITCH || verb !== "use" || !state.speech) return;
      const on = (flag: string) => state.flags.has(flag);
      // Alles andere ist „Klack. Nichts.“ oder „Sie läuft doch schon!“. Bei „Bewegung verringern“ zeigt die Standardansicht
      // Kessel, Zahnräder und Schacht zugleich, sie bleibt stehen.
      if (!on(A!) || !on(B!) || on(C!) || on(RUNS) || calmMotion()) return;
      [beat, t, run, line] = [0, 0, undefined, state.speech];
      claim?.release(0);
      claim = desk.claim("hochfahren", 20);
      const { frame } = stage.active, world = ([x, y, z]: V3) => frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
      claim.cut((): Shot => {
        const { position, target, fov, blur } = startupLook(beat, t, run), at = world(target);
        if (run !== undefined) at.y += tremor(run);
        return { position: world(position), target: at, fov, blur, focus: at };
      });
    }),
    core.on("flagChanged", ({ flag, on }) => {
      if (!claim || flag !== RUNS || !on) return;
      if (beat < COUNTDOWN.length - 1) [beat, t] = [COUNTDOWN.length - 1, 0];
      run = 0;
    }),
  ];
  return {
    update(dt: number) {
      if (!claim) return;
      t += dt;
      if (run === undefined) {
        // Jeder neue Satz ist ein Schnitt, in den Pausen dazwischen bleibt das Bild.
        if (state.speech && state.speech !== line) [beat, t, line] = [beat + 1, 0, state.speech];
        return;
      }
      run += dt;
      if (state.speech) return;
      claim.release(BACK_SEC);
      claim = undefined;
    },
    /** Eine Türfahrt hat das Pult geräumt. */
    reset() { claim = undefined; },
    dispose() { for (const off of offs) off(); },
  };
}
