// Ablauf der Auffaltung: wann sich was bewegt und wo die Kamera steht. Reine Rechnung über der Zeit in Sekunden, raumlokale
// Meter der Rotunde. Die Geometrie dazu steht in paper.ts, der Einstieg in index.ts.
import { MathUtils } from "three";
import { through, type V3 } from "../track.ts";

export type { V3 };
export type Look = { position: V3; target: V3; fov: number };

/** Meter je Einheit der Zeichnung. Gewählt, damit der Bogen beim Biegen seine Länge behält: halbe Breite gleich Viertelkreis. */
export const SCALE = 0.0092;
/** Hier trifft in der Zeichnung die Wand auf den Boden. */
export const FLOOR_LINE = 742;
export const FOV = 40;
/** Aus diesem Punkt füllt der ebene Bogen genau das Bild (1920 × 1080 Einheiten). */
export const EYE: V3 = [6, (FLOOR_LINE - 540) * SCALE, (540 * SCALE) / Math.tan((FOV / 2) * MathUtils.DEG2RAD)];

/** Ende der Auffaltung (s) */
export const END = 10.4;

const span = (t: number, from: number, to: number) => MathUtils.clamp((t - from) / (to - from), 0, 1);
export const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
/** Schnellt am Ende etwas über und setzt sich, wie Karton, der einrastet */
export const snap = (x: number) => (x >= 1 ? 1 : 1 - Math.exp(-6.2 * x) * Math.cos(9.5 * x) * (1 - x));

export type Pose = {
  /** Boden klappt nach vorn, 0 hängt senkrecht, 1 liegt */
  fold: number;
  /** Wand biegt sich zum Rund */
  bend: number;
  /** Der Bogen wächst über das Blatt hinaus: Rückseite des Runds und vorderer Boden */
  spread: number;
  /** Kuppelblatt Nr. `k` (0 über dem Tor, bis ±8): Länge und Neigung */
  grow(k: number): number;
  close(k: number): number;
  columns: number;
  railings: number;
  chandelier: number;
  /** Höhe des Kronleuchters über seinem Platz (m) */
  hoist: number;
  basin: number;
  putto: number;
  /** Das Wasser wechselt unsichtbar vom Blatt in das Becken … */
  water: number;
  /** … und springt dort auf. */
  splash: number;
  /** Papierfiguren klappen an den Füßen auf … */
  people: number;
  /** … und werden zum Schluss zu echten, 0 bis 1 von den Füßen zum Scheitel. */
  alive: number;
  /** Weg der Welle, die Papier in Stein verwandelt (m ab Brunnen) */
  wave: number;
};

/** Hier blickt die Kamera hinauf in die Kuppel, das Wasser ist nicht im Bild. */
const WATER_GONE = 5;
/** Ab diesem Stand der Welle füllt das Papier das ganze Bild, dahinter darf die Rotunde durchscheinen. */
export const OPENS = -3;
/** Ab hier (s) liegt hinter den Figuren kein Papier mehr, sie werden echt. */
export const ALIVE = 9.15;
const ALIVE_SEC = 0.8;
/** Weiter als das reicht die Welle in der Rotunde nicht (m) */
export const REACH = 14.5;

export function poseAt(t: number): Pose {
  const late = (k: number) => Math.abs(k) * 0.085;
  return {
    fold: ease(span(t, 1.1, 2.9)),
    bend: ease(span(t, 1.3, 3.9)),
    spread: ease(span(t, 1.9, 4.0)),
    grow: (k) => ease(span(t, 2.0 + late(k), 3.7 + late(k))),
    close: (k) => ease(span(t, 3.2 + late(k), 4.7 + late(k))),
    columns: snap(span(t, 0.85, 2.5)),
    railings: ease(span(t, 0.8, 2.2)),
    chandelier: ease(span(t, 1.2, 2.6)),
    hoist: 2.6 * ease(span(t, 2.4, 3.8)) * (1 - ease(span(t, 4.6, 6.2))),
    basin: snap(span(t, 5.35, 6.5)),
    putto: snap(span(t, 5.6, 6.9)),
    water: t < WATER_GONE ? 0 : 1,
    splash: t < WATER_GONE ? 1 : snap(span(t, 6.45, 7.5)),
    people: snap(span(t, 5.5, 6.9)),
    alive: span(t, ALIVE, ALIVE + ALIVE_SEC),
    wave: -4 + (REACH + 4) * span(t, 6.9, 10.3),
  };
}

type Key = { t: number; position: V3; target: V3 };
/** Vom Blatt weg nach links oben, hinein unter die wachsende Kuppel, hinunter zum Brunnen. Zuletzt die Standardansicht. */
const KEYS: readonly Key[] = [
  { t: 0.75, position: EYE, target: [6, EYE[1], 0] },
  { t: 2.7, position: [0.9, 4.9, 19.2], target: [6.3, 2.5, 1.2] },
  { t: 4.2, position: [4.6, 2.3, 12.4], target: [6, 5.4, 1.6] },
  { t: 5.2, position: [6.3, 1.5, 10.2], target: [6, 7.1, 2.6] },
  { t: 6.4, position: [7.3, 1.7, 10.3], target: [6, 1.3, 4.8] },
];
/** Ab hier steht die Kamera auf der Standardansicht. */
export const LANDED = 9.3;

/** `home`: Standardansicht, mit der das Spiel beginnt */
export function lookAt(t: number, home: Look): Look {
  const keys = [...KEYS, { t: LANDED, position: home.position, target: home.target }], x = ease(span(t, KEYS.at(-1)!.t, LANDED));
  return {
    position: through(keys.map((k) => ({ t: k.t, v: k.position })), t), target: through(keys.map((k) => ({ t: k.t, v: k.target })), t),
    fov: MathUtils.lerp(FOV, home.fov, x),
  };
}
