// Kamerafahrt der Eröffnung als reine Daten, dazu die Rechnung, die daraus ein Bild macht. Meter im Vorplatz, y nach oben.
// Eine kürzere Fassung ist nur ein weiterer Eintrag vom Typ `Cut`. Beschreibung: docs/eroeffnung.md.
import { MathUtils } from "three";
import type { V3 } from "../../features/director/track.ts";
import { spline } from "./spline.ts";

/** Stützpunkt. `with`: 1 misst den Ort vom Boden unter der Mitte des Gefährts zur Zeit `t`, 0 im Raum. `yaw`: Blick nach rechts, `pitch`: nach oben, `fov`: senkrecht, alles in Grad. `sharp`: Abstand der Schärfe (m). */
export type Stop = { t: number; position: V3; yaw: number; pitch: number; fov: number; with: 0 | 1; blur: number; sharp: number };
/** Wert über die Zeit, dazwischen weich */
export type Curve = readonly (readonly [t: number, value: number])[];
/** Zeiten (s) ab dem Klick auf „Beginnen“ */
export type Marks = {
  /** Verse des Zitats, danach das Werk */ verses: readonly number[]; source: number; quoteOut: number;
  /** Ein Klick im Zitat springt hierher */ ride: number;
  /** Die Risse des Incendium beginnen zu glimmen */ ember: number;
  sign: readonly [from: number, to: number];
  /** Das Gefährt steht */ halt: number;
  /** Cura und Vita wechseln aus dem Gefährt auf den Platz, solange der Panzer sie verdeckt */ alight: number;
  /** Ab hier spielt der Spieler */ end: number;
};
export type Cut = {
  marks: Marks; path: readonly Stop[];
  /** 0: Nacht unter dem Zitat, 1: der volle Abend */ open: Curve;
  /** Balken: 0 keine, 1,44 ergibt 2,6 : 1 */ letterbox: Curve; exposure: Curve;
  /** Bilder für „Bewegung verringern“: Zeitpunkt der Fahrt und Dauer (s). Danach folgt das Bild, in dem man spielt */ stills: readonly (readonly [at: number, sec: number])[];
};

/** 2,6 : 1 im Bild von 16 : 9, `--letterbox` 1 sind 11 % je Balken */
export const WIDE = 1.44;
/** Höhe der Lichtlinie im Bild und ihre Enden, gleich im Titel, unter dem Zitat und am Ende des Prologs */
export const LINE = { y: 0.745, from: 0.2, to: 0.8 };

/** Neigung der Standardansicht aus base.json */
const PLAY_PITCH = MathUtils.radToDeg(Math.atan2(1.84 - 1.05, 9));

/** Lange Anfahrt: eine Gerade nach vorn, ein einziger Bogen im Tempo, der Blick schwenkt nur nach rechts. `shift`: ganze Gerade seitlich versetzt (m) */
function approach(from: number, to: number, shift = 0): Stop[] {
  const near = MathUtils.lerp, parts = [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84];
  return parts.map((k) => {
    const way = MathUtils.smootherstep(k, 0, 1.04), log = (a: number, b: number) => Math.exp(near(Math.log(a), Math.log(b), k));
    const z = near(197, 9.4, way), x = near(-47.4, -43.4, way) + shift;
    return { t: near(from, to, k), position: [x, -1.22 - 0.62 * MathUtils.smoothstep(way, 0.05, 0.65) + 1.87 * MathUtils.smoothstep(way, 0.8, 1), z], yaw: -8.4 + 39 * k ** 3.6, pitch: near(2.8, 7, MathUtils.smoothstep(k, 0.1, 0.9)), fov: log(10, 31), with: 0, blur: near(0.9, 0.2, k), sharp: Math.max(9, z) };
  });
}
/** Vom Gefährt weg in die Totale der Ankunft, dicht an seinem gesenkten Panzer entlang, die Fenster über dem Bild, und um den Bug herum in die Standardansicht. `wide`, `close`, `end`: Zeiten der drei Bilder */
const arrival = (wide: number, close: number, end: number): Stop[] => [
  { t: wide, position: [1.6, 1, 15.2], yaw: 5.6, pitch: 7, fov: 25.5, with: 1, blur: 0.1, sharp: 15 },
  { t: close, position: [-0.7, 0.95, 3.3], yaw: 9, pitch: -9, fov: 34, with: 1, blur: 0.2, sharp: 2.6 },
  { t: end, position: [3.9, 1.05, 9], yaw: 0, pitch: PLAY_PITCH, fov: 32, with: 0, blur: 0, sharp: 6.8 },
];
export const FULL: Cut = {
  marks: { verses: [2, 4.2, 6.4, 8.6], source: 10.4, quoteOut: 12.7, ride: 12.5, ember: 15, sign: [42, 45.8], halt: 43, alight: 48.4, end: 54 },
  open: [[0, 0], [12.6, 0], [16.6, 1]],
  letterbox: [[0, WIDE], [12.6, WIDE], [17, 0], [40.2, 0]],
  exposure: [[0, 0], [2.6, 1]],
  path: [
    { t: 0, position: [-48, -1.2, 200], yaw: -8.4, pitch: 2.8, fov: 10, with: 0, blur: 0.9, sharp: 200 },
    { t: 6.5, position: [-47.7, -1.21, 198.4], yaw: -8.4, pitch: 2.8, fov: 10, with: 0, blur: 0.9, sharp: 200 },
    ...approach(12.5, 26.5),
    { t: 27, position: [-5.9, 0.44, 6.2], yaw: 36, pitch: 6.5, fov: 36, with: 1, blur: 0.15, sharp: 7 },
    { t: 30, position: [-1.1, 0.42, 2.2], yaw: 34, pitch: 6, fov: 43, with: 1, blur: 0.12, sharp: 12 },
    { t: 32.6, position: [1.3, 0.8, 3.1], yaw: 16, pitch: 6, fov: 39, with: 1, blur: 0.15, sharp: 8 },
    { t: 35.8, position: [2, 1.85, 5], yaw: -14, pitch: 1.5, fov: 31, with: 1, blur: 0.5, sharp: 5 },
    { t: 39, position: [0.9, 1.99, 3.3], yaw: -14, pitch: 0, fov: 25, with: 1, blur: 0.9, sharp: 3.3 },
    ...arrival(43.8, 48.6, 54),
  ],
  stills: [[9.5, 9], [30, 3], [39, 4], [44, 4]],
};
/** 38 s: kürzeres Zitat, ohne den Halt am Fenster */
export const SHORT: Cut = {
  marks: { verses: [1, 2.3, 3.6, 4.9], source: 6, quoteOut: 8, ride: 7.8, ember: 9.5, sign: [27, 30.4], halt: 27.4, alight: 32.6, end: 38 },
  open: [[0, 0], [7.9, 0], [11.4, 1]],
  letterbox: [[0, WIDE], [7.9, WIDE], [11.8, 0]],
  exposure: [[0, 0], [1.6, 1]],
  path: [
    { t: 0, position: [-24.2, -1.2, 199], yaw: -8.4, pitch: 2.8, fov: 10, with: 0, blur: 0.9, sharp: 200 },
    { t: 4, position: [-23.9, -1.21, 198], yaw: -8.4, pitch: 2.8, fov: 10, with: 0, blur: 0.9, sharp: 200 },
    ...approach(7.8, 19.6, 23.8),
    { t: 20.1, position: [-5.4, 0.44, 5.8], yaw: 36, pitch: 6.5, fov: 36, with: 1, blur: 0.15, sharp: 7 },
    { t: 23.2, position: [-0.8, 0.42, 2.25], yaw: 32, pitch: 6, fov: 43, with: 1, blur: 0.12, sharp: 12 },
    ...arrival(28.4, 32.8, 38),
  ],
  stills: [[6.8, 7], [23, 3], [29, 4]],
};
export const CUTS = { lang: FULL, kurz: SHORT } satisfies Record<string, Cut>;

export function valueAt(curve: Curve, t: number): number {
  const next = curve.findIndex(([at]) => at > t);
  if (next === 0) return curve[0]![1];
  if (next < 0) return curve.at(-1)![1];
  const [a, b] = [curve[next - 1]!, curve[next]!];
  return MathUtils.lerp(a[1], b[1], MathUtils.smoothstep(t, a[0], b[0]));
}

/** Weg des Gefährts als Rechnung, gleich dem Laufwerk (world/walk/route.ts): festes Tempo, dann bremst es `slow` Sekunden lang. `settle`: Der Körper steht, die letzten Füße setzen noch auf. */
export const CART = { x: -0.9, z: 1.2, speed: 2.2, slow: 2.75, settle: 0.6 } as const;
export const cartAt = ({ marks }: Pick<Cut, "marks">, t: number): [number, number] => {
  const left = Math.max(0, marks.halt - CART.settle - t), u = left / CART.slow;
  return [CART.x - CART.speed * (u < 1 ? CART.slow * (u ** 3 - u ** 4 / 2) : left - CART.slow / 2), CART.z];
};

export type RideLook = { position: V3; target: V3; fov: number; blur: number; sharp: number };
const lines = new WeakMap<Cut, (t: number) => number[]>();

/**
 * Bild zur Zeit `t`. Alle Stützpunkte werden zuerst in den Raum gerechnet, dann läuft eine einzige Kurve mit stetiger Beschleunigung
 * hindurch, auch durch Blickwinkel, Bildwinkel und Schärfe. So gibt es zwischen „fest im Raum“ und „fährt mit“ keinen Knick.
 */
export function lookAt(cut: Cut, t: number): RideLook {
  let line = lines.get(cut);
  if (!line) lines.set(cut, (line = spline(cut.path.map((s) => {
    const [x, z] = s.with ? cartAt(cut, s.t) : [0, 0], [px, y, pz] = s.position;
    return { t: s.t, v: [px + x, y, pz + z, s.yaw, s.pitch, Math.log(Math.tan((s.fov * MathUtils.DEG2RAD) / 2)), s.blur, Math.log(s.sharp)] };
  }))));
  const [x, y, z, yaw, pitch, zoom, blur, far] = line(t) as [number, number, number, number, number, number, number, number], a = yaw * MathUtils.DEG2RAD, b = pitch * MathUtils.DEG2RAD, sharp = Math.exp(far);
  return { position: [x, y, z], target: [x + sharp * Math.sin(a) * Math.cos(b), y + sharp * Math.sin(b), z - sharp * Math.cos(a) * Math.cos(b)], fov: 2 * Math.atan(Math.exp(zoom)) * MathUtils.RAD2DEG, blur: Math.max(0, blur), sharp };
}
