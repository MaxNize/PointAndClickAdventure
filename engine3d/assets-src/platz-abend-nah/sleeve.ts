// Ärmel der Nahaufnahme: ein Mantelärmel und ein Blusenärmel mit Rüsche, Maße nach den Figuren. Beide sind am Handgelenk offen, der Stoff ist
// dort eine dünne Schale. Zum Ellbogen hin läuft der Arm weiter, bis er sicher aus dem Bild ist.
import { type BufferGeometry, Vector3 } from "three";
import { finish } from "../kit/solid.ts";

type Noise = (x: number, y: number, z: number) => number;
export type Arm = { /** Handgelenk */ at: Vector3; /** Richtung zum Ellbogen */ way: Vector3; /** Handrücken: Von dort zählt der Winkel */ up: Vector3; long: number };
/** Halbmesser an der Stelle `t` (Meter ab Handgelenk) und am Winkel `a`, ohne Falten */
export type Cut = { open: number; hollow: number; thick: number; /** Punkte rundum und der Länge nach */ around: number; rows: number; radius(t: number, a: number): number; fold: { deep: number; often: number; seed: number }; rim(a: number): number };

const smooth = (a: number, b: number, t: number) => { const c = Math.min(1, Math.max(0, (t - a) / (b - a))); return c * c * (3 - 2 * c); };
/** Verlauf über Stützstellen, weich dazwischen */
const along = (keys: readonly (readonly [number, number])[]) => (t: number): number => {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1]![0]) i++;
  const [a, b] = [keys[i]!, keys[i + 1]!];
  return a[1] + (b[1] - a[1]) * smooth(a[0], b[0], t);
};
/** Falte: runder Rücken, engeres Tal */
const ridge = (u: number) => { const t = Math.abs(u - Math.round(u)) * 2; return 1 - t * t * (1.6 - 0.6 * t); };

const COAT = along([[0, 0.035], [0.03, 0.0345], [0.1, 0.041], [0.2, 0.05], [0.34, 0.058], [0.58, 0.066]]), BLOUSE = along([[0, 0.031], [0.022, 0.0186], [0.032, 0.0186], [0.055, 0.0245], [0.12, 0.029], [0.2, 0.034], [0.34, 0.04], [0.58, 0.05]]);
export const coat: Cut = { open: 0.012, hollow: 0.05, thick: 0.0026, around: 44, rows: 38, radius: (t) => COAT(t - 0.012), fold: { deep: 0.0062, often: 26, seed: 3 }, rim: (a) => 0.002 * Math.sin(a + 1) };
/** Die Rüsche legt sich in neun Wellen, das Bündchen dahinter liegt eng an. */
export const blouse: Cut = {
  open: 0.017, hollow: 0.02, thick: 0.0012, around: 68, rows: 27, radius: (t, a) => { const u = t - 0.017, wave = smooth(0.022, 0, u); return BLOUSE(u) + wave * 0.0042 * Math.sin(9 * a + 0.8 * Math.sin(2 * a)); },
  fold: { deep: 0.0044, often: 38, seed: 11 }, rim: (a) => 0.0022 * Math.sin(9 * a + 1.3),
};

/** Netz des Ärmels: außen vom Saum bis hinter den Ellbogen, innen vom Saum ein Stück hinein und dort um das Handgelenk geschlossen. Am Saum liegen die Reihen dicht. */
export function sleeve({ at, way, up, long }: Arm, cut: Cut, reach: number, noise: Noise): BufferGeometry {
  const x = way.clone().normalize(), y = up.clone().addScaledVector(x, -up.dot(x)).normalize(), z = new Vector3().crossVectors(x, y), { deep, often, seed } = cut.fold, points: number[] = [], index: number[] = [], n = cut.around, p = new Vector3();
  const place = (t: number, r: number, a: number) => p.copy(at).addScaledVector(x, t).addScaledVector(y, Math.cos(a) * r - 0.9 * Math.max(0, t - long + 0.05) ** 2).addScaledVector(z, Math.sin(a) * r);
  /** Falten laufen schräg um den Arm, hinter dem Bündchen und am Ellbogen enger und tiefer */
  const outer = (t: number, a: number): number => {
    const r = cut.radius(t, a), lie = smooth(0.026, 0.06, t - cut.open); if (!lie) return r;
    place(t, r, a);
    const wild = noise(p.x * 24 + seed, p.y * 24, p.z * 24) - 0.5, crowd = 0.6 + 0.4 * Math.cos((t - 0.07) * 27), u = t * often + 0.6 * Math.sin(a + 1.1) + 0.3 * Math.sin(2 * a + seed) + 1.7 * wild;
    return r + lie * (deep * crowd * (ridge(u) - 0.5) + 0.004 * wild);
  };
  const row = (j: number): void => {
    const shut = j < -4, inside = j < 0, k = Math.min(1, Math.abs(j) / (inside ? 4 : cut.rows));
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, from = cut.open + cut.rim(a) * (inside ? 1 - k : (1 - k) ** 4), t = from + (inside ? cut.hollow * k + 0.0008 : (reach - cut.open) * k ** 1.5); place(t, shut ? 0.009 : outer(t, a) - (inside ? cut.thick : 0), a); points.push(p.x, p.y, p.z); }
  };
  for (let j = -5; j <= cut.rows; j++) row(j);
  for (let j = 0; j < cut.rows + 5; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); index.push(a, b, b + n, a, b + n, a + n); }
  return finish({ points, index }, { crease: 80 });
}
