// Blechhaut: jede Platte ein eigenes, leicht verbeultes Blech mit gebrochener Kante. Die Lagen liegen abwechselnd 8 mm
// höher und tiefer (überlappt genietet), erst das gibt im Streiflicht Stöße statt gemalter Linien.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V3 } from "../kit/solid.ts";

export type Rect = [x0: number, x1: number, y0: number, y1: number];
/** `spans`: Stücke der Lage in X, Vorgabe die ganze Breite. `lengths`: kürzestes und längstes Blech. */
export type Course = { y0: number; y1: number; spans?: [number, number][]; lengths?: [number, number] };
export type Skin = {
  width: number; courses: Course[]; seed: string; holes?: Rect[];
  /** Abstand der Punkte quer und hoch, Höhe der Beulen in Metern */
  step?: [number, number]; buckle?: number; lap?: number;
  /** Umgebogener Blechrand. 0 für die Vorderwand: Schräg von oben sähe man ihn von außen als feine Linie quer durchs Bild. */ fold?: number;
  /** Nietabstand, 0 = keine. `ends`: auch an der ersten und letzten Kante, `rows`: Reihe über jedem waagerechten Stoß */
  pitch?: number;
  dress: (plate: BufferGeometry, at: Rect, random: () => number) => BufferGeometry;
};

const BREAK = 0.004, THICK = 0.008;
const lines = (from: number, to: number, step: number, extra: number[]): number[] => {
  const n = Math.max(1, Math.round((to - from) / step)), all = [from, from + BREAK, ...Array.from({ length: n - 1 }, (_, i) => from + ((i + 1) * (to - from)) / n), to - BREAK, to];
  return [...new Set([...all, ...extra.filter((v) => v > from + 0.02 && v < to - 0.02)])].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1]! > 0.002);
};

/** Ein Blech in XY, Vorderseite +Z, ohne Rückseite. */
function sheet(kit: Kit, [x0, x1, y0, y1]: Rect, z: number, { step = [0.16, 0.34], buckle = 0.007, holes = [], fold = THICK }: Skin): BufferGeometry {
  const xs = lines(x0, x1, step[0], holes.flatMap((h) => [h[0], h[1]])), ys = lines(y0, y1, step[1], holes.flatMap((h) => [h[2], h[3]])), points: number[] = [], index: number[] = [], n = xs.length;
  for (const y of ys) for (const x of xs) {
    const rim = Math.min(x - x0, x1 - x, y - y0, y1 - y), soft = Math.min(1, rim / 0.2);
    points.push(x, y, rim < 1e-6 ? z - fold : z + buckle * soft * (kit.noise(x * 1.7 + x0, y * 1.9, z * 90 + y0) * 2 - 1));
  }
  const open = (x: number, y: number) => holes.some((h) => x > h[0] && x < h[1] && y > h[2] && y < h[3]);
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    if (open((xs[i]! + xs[i + 1]!) / 2, (ys[j]! + ys[j + 1]!) / 2)) continue;
    const k = j * n + i;
    index.push(k, k + 1, k + n + 1, k, k + n + 1, k + n);
  }
  return finish({ points, index });
}

/** Verlegt Bleche in versetzten Lagen. Alles in XY, Vorderseite +Z, tiefste Fläche bei z = 0. */
export function layPlates(kit: Kit, s: Skin): { plates: BufferGeometry[]; rivets: V3[] } {
  const random = kit.rng(`bleche-${s.seed}`), plates: BufferGeometry[] = [], rivets: V3[] = [], { pitch = 0.12, lap = 0.008 } = s;
  const hole = (x: number, y: number) => (s.holes ?? []).some((h) => x > h[0] - 0.05 && x < h[1] + 0.05 && y > h[2] - 0.05 && y < h[3] + 0.05);
  const put = (x: number, y: number, z: number) => { if (pitch && !hole(x, y)) rivets.push([x, y, z]); };
  s.courses.forEach(({ y0, y1, spans = [[0, s.width]], lengths = [1.45, 2.25] }, row) => {
    const z = THICK + (row % 2 ? lap : 0);
    for (const [from, to] of spans) {
      const cuts = [from];
      // Erstes Blech verschieden lang, damit die Stöße der Lagen nicht übereinander stehen
      for (let x = from + lengths[0] * (0.45 + ((row * 0.37 + random() * 0.2) % 0.55)); x < to - lengths[0] * 0.45; x += lengths[0] + random() * (lengths[1] - lengths[0])) cuts.push(x);
      cuts.push(to);
      cuts.slice(1).forEach((x1, i) => {
        const x0 = cuts[i]!, at: Rect = [x0 + 0.0015, x1 - 0.0015, y0, y1];
        plates.push(s.dress(sheet(kit, at, z, s), at, random));
        const across = Math.max(1, Math.round((x1 - x0 - 0.09) / pitch)), up = Math.max(1, Math.round((y1 - y0 - 0.1) / pitch));
        for (let k = 0; k <= across; k++) put(x0 + 0.045 + (k * (x1 - x0 - 0.09)) / across, y0 + 0.045, z);
        for (let k = 1; k <= up; k++) for (const x of [x0 + 0.045, x1 - 0.045]) put(x, y0 + 0.045 + (k * (y1 - y0 - 0.1)) / up, z);
      });
    }
  });
  return { plates, rivets };
}

/** Nietkopf aus 18 Dreiecken, `flat` aus 6: Bei 5 Bildpunkten Breite reicht die runde Normale. */
export function rivet(r: number, flat = false): BufferGeometry {
  const ring = (k: number, h: number) => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r * k, Math.sin((i * Math.PI) / 3) * r * k, h]).flat();
  const next = (i: number) => (i + 1) % 6, six = Array.from({ length: 6 }, (_, i) => i);
  if (flat) return finish({ points: [...ring(1, -0.001), 0, 0, r * 0.45], index: six.flatMap((i) => [6, i, next(i)]) }, { crease: 80 });
  return finish({ points: [...ring(1, -0.001), ...ring(0.72, r * 0.44), 0, 0, r * 0.62], index: six.flatMap((i) => [i, next(i), next(i) + 6, i, next(i) + 6, i + 6, 12, i + 6, next(i) + 6]) }, { crease: 80 });
}
