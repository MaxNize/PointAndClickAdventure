// Der Abschied als Daten: Ansichten, Wege und Zeiten, ohne Szene. Meter im Raum, Zeiten (s) ab Beginn der Zwischensequenz.
// Beschreibung: docs/eroeffnung.md, „Abschied“.
import type { V3 } from "../../features/director/track.ts";
import { WIDE, type Curve } from "../opening/ride.ts";
import { viewOf, type Drift } from "./glide.ts";

const drift = (from: readonly [V3, V3, number, number?], to: readonly [V3, V3, number, number?], sec: number): Drift => ({ from: viewOf(...from), to: viewOf(...to), sec });

/** Ansicht je Gespräch und Zwischensequenz. Dazwischen gleitet die Kamera, sie schneidet nie. */
export const SHOTS: Readonly<Record<string, Drift>> = {
  // Das Incendium steht genau zwischen den beiden.
  "cura-abschied": drift([[3.35, 1.2, 6.6], [2.58, 1.2, 2.2], 25, 0.25], [[3.25, 1.2, 6], [2.58, 1.22, 2.2], 25, 0.25], 24),
  // Über den Köpfen bleibt immer Platz für eine Sprechblase (`ROOM_ABOVE`).
  "box-geben": drift([[2.98, 1.2, 5.45], [2.66, 1.29, 2.2], 23, 0.4], [[2.92, 1.2, 5.3], [2.66, 1.3, 2.2], 23, 0.5], 5),
  "cura-box": drift([[2.92, 1.2, 5.3], [2.66, 1.3, 2.2], 23, 0.5], [[2.86, 1.2, 5.05], [2.66, 1.32, 2.2], 22.8, 0.6], 12),
  "cura-antwort": drift([[3.12, 1.3, 5.05], [2.58, 1.33, 2.15], 24, 0.45], [[3.06, 1.31, 4.85], [2.55, 1.35, 2.15], 24, 0.5], 12),
  "gutta-kommt": drift([[3.3, 1.18, 6.9], [4, 1.3, 1.2], 31, 0.1], [[3.4, 1.18, 6.7], [4, 1.3, 1.2], 31, 0.1], 6),
  "gutta-abholung": drift([[3.5, 1.2, 6.5], [3.82, 1.28, 2.1], 30, 0.15], [[3.56, 1.22, 6], [3.8, 1.3, 2.1], 30, 0.15], 20),
  // Die Kamera bleibt bei der Mutter und weicht langsam zurück. Die Turmspitze bleibt auch unter dem Balken im Bild.
  "erster-schnitt": drift([[4.95, 1.4, 6.6], [5.6, 2.24, -6], 33.5, 0.12], [[4.9, 1.42, 7.2], [5.52, 2.46, -6], 33.5, 0.12], 15),
};
/** Anteil der Bildhöhe über jedem Kopf, solange jemand spricht: drei Zeilen Sprechblase samt Rand */
export const ROOM_ABOVE = 0.17;
/** Rückfahrt zur Standardansicht (s) */
export const BACK = 3.4;

/** Weg entlang einer Linie mit festem Tempo, gelaufen wird nur in `go` */
export type Track = { points: readonly (readonly [x: number, z: number])[]; speed: number; go: readonly (readonly [from: number, to: number])[] };
export type Step = { x: number; z: number; yaw: number; moving: boolean };
export const lengthOf = ({ points }: Pick<Track, "points">) => points.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - points[i]![0], z - points[i]![1]), 0);
/** Ort nach `far` Metern, danach steht die Figur am Ende */
export function along(track: Pick<Track, "points">, far: number): Omit<Step, "moving"> {
  const { points } = track;
  let left = Math.max(0, far);
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!], long = Math.hypot(b[0] - a[0], b[1] - a[1]), k = left / long, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    if (k <= 1 || i === points.length - 1) return { x: a[0] + (b[0] - a[0]) * Math.min(1, k), z: a[1] + (b[1] - a[1]) * Math.min(1, k), yaw };
    left -= long;
  }
  return { x: points[0]![0], z: points[0]![1], yaw: 0 };
}
export function stepAt(track: Track, t: number): Step {
  const far = track.speed * track.go.reduce((sum, [from, to]) => sum + Math.max(0, Math.min(t, to) - from), 0);
  return { ...along(track, far), moving: track.go.some(([from, to]) => t >= from && t < to) && far < lengthOf(track) - 1e-3 };
}

/** Richtung vom Platz zur Akademie */
const AWAY = [0.33, -0.944] as const, off = ([x, z]: readonly [number, number], far: number) => [x + AWAY[0] * far, z + AWAY[1] * far] as const;
const WAITS = [5.05, 2.1] as const;
/** Gutta kommt den Weg herunter: während der Box von fern, bleibt in höflichem Abstand (`near`), zuletzt tritt er dazu. `far`: Meter bis zu seinem Platz */
export const COMES = { points: [off(WAITS, 17), WAITS], speed: 1.35, near: 4.4 } as const;

/** Letzter Blick: Vita und Gutta gehen, Cura tritt vor die Sonne und winkt */
export const PARTING = {
  vita: { points: [[4, 2.2], off([4.35, 1.6], 0), off([4.35, 1.6], 30)], speed: 1.35, go: [[0.7, 4.7], [8.6, 30]] },
  gutta: { points: [WAITS, off(WAITS, 30)], speed: 1.3, go: [[0.3, 5], [8.2, 30]] },
  cura: { points: [[2.25, 2.2], [3.5, 3], [4.3, 3.15]], speed: 1.05, go: [[1.2, 30]] },
  /** Beide winken, die Mutter ein zweites Mal, als Vita schon weitergeht */ vitaWaves: [[5.5, 8.3]], curaWaves: [[5.7, 8.5], [8.9, 11.7]],
  /** Kapitelname blendet auf. Er bleibt bis zum Schnitt. */ name: 10.4, cut: 15.4,
  letterbox: [[0, 0], [8.8, 0], [13, WIDE]] as Curve,
} as const satisfies { vita: Track; gutta: Track; cura: Track; [key: string]: unknown };

/** Zimmer. Der Spalt der Tür liegt im ersten Bild genau auf der Linie des Kapitelnamens (LINE in ride.ts). */
export const ARRIVAL = {
  door: 0.72,
  gap: viewOf([0.72, 0.23, 2.6], [0.72, 0.23, 0], 20.5, 0),
  /** Beginn der Fahrt zurück in den Raum und ihre Dauer */ back: 3.1, backSec: 6.6,
  /** Zwei Schatten treten vor den Spalt */ shadows: [0.7, 1.5],
  open: [[0, 0], [1.9, 0], [4, 1], [10.1, 1], [11.1, 0]] as Curve,
  /** Licht des Zimmers: Dunkel, die Augen gewöhnen sich */ exposure: [[0, 0.02], [2.2, 0.02], [6.8, 1]] as Curve,
  letterbox: [[0, WIDE], [2, WIDE], [5.6, 0]] as Curve,
  vita: { points: [[0.72, -1.1], [0.78, 0.3], [1.35, 1.35], [2.35, 1.75]], speed: 1.2, go: [[3.3, 30]] },
  guttaIn: { points: [[0.72, -2.2], [0.75, -0.1], [1.05, 0.5]], speed: 1.2, go: [[3.7, 30]] },
  guttaOut: { points: [[1.05, 0.5], [0.75, -0.1], [0.72, -1.7]], speed: 1.3, go: [[9, 30]] },
  /** Ab hier folgt die Kamera wieder dem Spiel */ end: 11.2,
} as const satisfies { vita: Track; guttaIn: Track; guttaOut: Track; [key: string]: unknown };
