// Kamerafahrt der Eröffnung als reine Daten, dazu die Rechnung, die daraus ein Bild macht. Meter im Vorplatz, y nach oben.
// Eine kürzere Fassung ist nur ein weiterer Eintrag vom Typ `Cut`. Beschreibung: docs/eroeffnung.md.
import { MathUtils } from "three";
import { through, type V3 } from "../../features/director/track.ts";

/** `with`: wie weit der Punkt mit dem Gefährt fährt, 0 fest im Raum, 1 ganz, dann vom Boden unter seiner Mitte aus gemessen. `fov`: senkrecht in Grad. `sharp`: Abstand der Schärfe (m), Vorgabe ist `target`. */
export type Stop = { t: number; position: V3; target: V3; fov: number; with: 0 | 1; blur: number; sharp?: number };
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

export const FULL: Cut = {
  marks: { verses: [2, 4.2, 6.4, 8.6], source: 10.4, quoteOut: 12.7, ride: 12.5, ember: 15, sign: [41.4, 45.2], halt: 43, alight: 47, end: 54 },
  open: [[0, 0], [12.6, 0], [16.6, 1]],
  letterbox: [[0, WIDE], [12.6, WIDE], [17, 0], [40.2, 0]],
  exposure: [[0, 0], [2.6, 1]],
  path: [
    { t: 0, position: [-48, -1.2, 200], target: [-77, 8.6, 0], fov: 10, with: 0, blur: 0.9 },
    { t: 12.5, position: [-47.4, -1.22, 197], target: [-76.4, 8.45, 0], fov: 10, with: 0, blur: 0.9 },
    { t: 16.6, position: [-43.5, -1.8, 152], target: [-65, 8.4, 0], fov: 11.5, with: 0, blur: 0.8 },
    { t: 19.6, position: [-41, -1.95, 74], target: [-52.6, 5.2, 0], fov: 15.5, with: 0, blur: 0.6 },
    { t: 22.3, position: [-41.5, -1.6, 29], target: [-44.4, 2.7, 0], fov: 25, with: 0, blur: 0.4 },
    { t: 24.4, position: [-7.6, -0.55, 15.5], target: [-0.8, 1.7, 0.4], fov: 30, with: 1, blur: 0.25 },
    { t: 26, position: [-6.5, 0.5, 7.5], target: [0, 1.3, 0.5], fov: 34, with: 1, blur: 0.12 },
    { t: 28.4, position: [-4.4, 0.42, 1.95], target: [0.4, 1.05, 0.1], fov: 46, with: 1, blur: 0.2 },
    { t: 30.2, position: [-0.9, 0.42, 2.05], target: [6.8, 1.9, -11.3], fov: 42, with: 1, blur: 0.12 },
    { t: 32, position: [0.95, 0.6, 2.3], target: [8.5, 2.5, -10.8], fov: 38, with: 1, blur: 0.12 },
    { t: 34.6, position: [4.5, 1.55, 4.1], target: [0.3, 1.55, 0], fov: 42, with: 1, blur: 0.3 },
    { t: 37.4, position: [1.5, 2.0, 4.6], target: [0.1, 1.95, 0], fov: 28, with: 1, blur: 0.7 },
    { t: 39.4, position: [0.82, 1.99, 3.05], target: [0.1, 1.99, 0], fov: 25, with: 1, blur: 0.9 },
    { t: 43.4, position: [1.8, 0.9, 18.8], target: [3.7, 3.1, 0], fov: 22, with: 1, blur: 0.1, sharp: 19 },
    { t: 45, position: [1.5, 0.95, 17.8], target: [3.4, 2.9, 0], fov: 22, with: 1, blur: 0.1, sharp: 18 },
    { t: 47.2, position: [-1.3, 1.45, 4.4], target: [0.1, 1.45, 0], fov: 34, with: 1, blur: 0.2, sharp: 4 },
    { t: 49.4, position: [0.9, 1.35, 5.1], target: [3.0, 1.5, 0], fov: 34, with: 1, blur: 0.25, sharp: 5 },
    { t: 53.4, position: [3.9, 1.05, 9], target: [3.9, 1.84, 0], fov: 32, with: 0, blur: 0, sharp: 6.8 },
    { t: 54, position: [3.9, 1.05, 9], target: [3.9, 1.84, 0], fov: 32, with: 0, blur: 0, sharp: 6.8 },
  ],
  stills: [[9.5, 9], [30.2, 3], [39.4, 4], [44, 4]],
};
export const CUTS = { lang: FULL } satisfies Record<string, Cut>;

export function valueAt(curve: Curve, t: number): number {
  const next = curve.findIndex(([at]) => at > t);
  if (next === 0) return curve[0]![1];
  if (next < 0) return curve.at(-1)![1];
  const [a, b] = [curve[next - 1]!, curve[next]!];
  return MathUtils.lerp(a[1], b[1], MathUtils.smoothstep(t, a[0], b[0]));
}

export type RideLook = { position: V3; target: V3; fov: number; blur: number; sharp: number };
const length = (s: Stop) => s.sharp ?? Math.hypot(...s.position.map((p, i) => p - s.target[i]!));

/** Bild zur Zeit `t`, `cart`: Ort des Gefährts (x, z) in diesem Augenblick. Bildwinkel und Schärfe laufen im Verhältnis, sonst rast der Zoom am langen Ende. */
export function lookAt({ path }: Cut, t: number, [cartX, cartZ]: readonly [number, number]): RideLook {
  const line = (pick: (s: Stop) => V3) => through(path.map((s) => ({ t: s.t, v: pick(s) })), t);
  const [rawShare, blur, zoom] = line((s) => [s.with, s.blur, Math.log(Math.tan((s.fov * MathUtils.DEG2RAD) / 2))]), [far] = line((s) => [Math.log(length(s)), 0, 0]);
  const share = MathUtils.clamp(rawShare, 0, 1), moved = ([x, y, z]: V3): V3 => [x + cartX * share, y, z + cartZ * share];
  return { position: moved(line((s) => s.position)), target: moved(line((s) => s.target)), fov: 2 * Math.atan(Math.exp(zoom)) * MathUtils.RAD2DEG, blur: Math.max(0, blur), sharp: Math.exp(far) };
}

/** Weg des Gefährts ohne Laufwerk, für das Gras am Weg und für Prüfungen: gleiches Tempo, Halt bei x −0,9 */
export const CART = { x: -0.9, z: 1.2, speed: 2.2, brake: 1.4 } as const;
export const cartAt = ({ marks }: Cut, t: number): [number, number] => {
  const left = Math.max(0, marks.halt - t), braking = 2 * CART.brake;
  return [CART.x - (left < braking ? (CART.speed * left ** 2) / (2 * braking) : CART.speed * (left - CART.brake)), CART.z];
};
