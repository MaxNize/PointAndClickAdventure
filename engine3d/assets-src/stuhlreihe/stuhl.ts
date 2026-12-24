// Ein Klappstuhl des Saals: gebogener Rahmen, gewölbte Lehne, Streben. Vorn ist −Z (zur Bühne), der Saal sieht die Rückseite.
// Ursprung: Bodenmitte des Stuhls. Wie abgegriffen er ist, sagt `use`: In der Mitte der Reihe wollten immer alle sitzen.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";

export const COUNT = 10, PITCH = 0.5, HALF = 0.2, CREST = 0.856, SPRING = 0.735, SEAT = { y: 0.445, z: 0.085, depth: 0.32, width: 0.345 };
export const seatX = (i: number): number => (i - (COUNT - 1) / 2) * PITCH;
/** 0 bis 1. Platz 5 bis 7 sind durchgesessen, am Rand saß selten jemand, auf Platz 1 der Platzanweiser. */
export const USE = [0.62, 0.22, 0.4, 0.66, 0.95, 1, 0.88, 0.6, 0.34, 0.15] as const;

/** Lage der Lehne in der Tiefe: nach oben zum Saal geneigt, in der Mitte nach hinten gewölbt. */
export const backZ = (x: number, y: number): number => 0.105 + (y - 0.45) * 0.235 + 0.02 * (1 - (x / HALF) ** 2);
const N = 2.5;
export const crest = (x: number, inset = 0): number => SPRING + (CREST - SPRING - inset) * Math.max(0, 1 - Math.abs(x / (HALF - inset)) ** N) ** (1 / N);

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const near = (a: number, b: number, r: number) => Math.max(0, 1 - Math.abs(a - b) / r);

/** Umriss der Lehne von unten links über den Bogen nach unten rechts, `inset` weiter innen. */
function outline(inset: number, y0: number, n: number): V2[] {
  const arch = Array.from({ length: n + 1 }, (_, i): V2 => { const a = Math.PI * (1 - i / n), c = Math.cos(a), x = (HALF - inset) * Math.sign(c) * Math.abs(c) ** (2 / N); return [x, SPRING + (CREST - SPRING - inset) * Math.sin(a) ** (2 / N)]; });
  return [[-(HALF - inset), y0], ...arch, [HALF - inset, y0]];
}

/** Gitter über der Fläche der Lehne. `lift` ist der Abstand von der Mittelfläche, + zum Saal. */
function panel(inset: number, y0: number, nx: number, ny: number, lift: (u: number, v: number) => number, flip: boolean): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const u = (i / nx) * 2 - 1, x = Math.sign(u) * Math.abs(u) ** 0.8 * (HALF - inset), v = j / ny, y = y0 + v * (crest(x, inset) - y0); points.push(x, y, backZ(x, y) + lift(u, v)); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; index.push(...(flip ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
  return finish({ points, index }, { crease: 60 });
}

export type ChairParts = { wood: BufferGeometry[]; cloth: BufferGeometry[]; brass: BufferGeometry[] };

export function chair(kit: Kit, i: number): ChairParts {
  const use = USE[i], random = kit.rng(`stuhl-${i}`), shade = i === 3 ? 0.75 : (random() - 0.5) * 0.24, grain: V2 = [i * 1.31, i * 0.47];
  const wood: BufferGeometry[] = [], brass: BufferGeometry[] = [];
  // Hände greifen beim Durchgehen immer an den Scheitel, Schuhe treffen die Streben
  const worn = (g: BufferGeometry, tone = shade) => own(kit.paint(kit.paint(kit.paintWear(g, { amount: 0.5, radius: 0.006 }), { tone }), { wear: 0.35 + 0.65 * use, where: ([x, y]) => near(y, CREST, 0.07) * near(x, 0, 0.19) + near(y, 0.13, 0.03) * 0.8 * near(x, 0, 0.16) }));
  const bow = [...outline(0, 0.5, 12)].map(([x, y]): V3 => [x, y, backZ(x, y)]), leg = (s: number): V3[] => [[s * HALF, 0, 0.215], [s * HALF, 0.2, 0.158], [s * HALF, 0.38, 0.116]];
  wood.push(worn(kit.uv(kit.tube([...leg(-1), ...bow, ...leg(1).reverse()], 0.0135, { radial: 7 }), "grain", { along: "y", offset: grain })));
  // Vordere Beine: laufen unter dem Sitz nach hinten und sind dort am Rahmen verschraubt
  for (const s of [-1, 1]) wood.push(worn(kit.uv(kit.tube([[s * (HALF - 0.012), 0, -0.2], [s * (HALF - 0.012), 0.36, -0.13], [s * (HALF - 0.012), 0.405, -0.095], [s * (HALF - 0.006), 0.425, 0.115]], 0.0115, { radial: 6 }), "grain", { along: "y", offset: grain })));
  const bar = (w: number, h: number, at: V3, tone = shade) => wood.push(worn(kit.place(kit.uv(kit.bevelBox(w, h, 0.014, { bevel: 0.003, segments: 1, rim: 0 }), "grain", { along: "x", offset: [at[1] * 5 + i, i] }), { at }), tone));
  bar(0.4, 0.024, [0, 0.133, 0.178], i === 7 ? 0.9 : shade); bar(0.375, 0.022, [0, 0.2, -0.162]); bar(0.4, 0.034, [0, 0.505, 0.122]);
  // Lehne: Schale aus Sperrholz, innen Polster, außen eine eingelegte Leiste wie im Original
  const flat = (lift: number, flip: boolean) => own(kit.paint(kit.paint(kit.uv(panel(0.008, 0.51, 10, flip ? 2 : 6, () => lift, flip), "grain", { along: "y", offset: grain }), { tone: shade - 0.12, dirt: 0.12 }), { wear: 0.5 * use, where: ([x, y]) => near(y, 0.8, 0.09) * near(x, 0, 0.17) }));
  wood.push(flat(0.006, false), flat(-0.006, true));
  const line = [...outline(0.036, 0.555, 10), [0.1, 0.555] as V2, [0, 0.555] as V2, [-0.1, 0.555] as V2].map(([x, y]): V3 => [x, y, backZ(x, y) + 0.007]);
  wood.push(own(kit.paint(kit.uv(kit.tube([...line, line[0]], 0.0042, { radial: 5 }), "grain", { along: "y", offset: grain }), { tone: shade + 0.3, wear: 0.75 })));
  // Schrauben am Scharnier, Nummer in Messing. Auf Platz 9 fehlt sie, übrig ist ein heller Fleck
  for (const s of [-1, 1]) brass.push(kit.place(kit.head({ radius: 0.009, style: "round" }), { at: [s * (HALF + 0.013), 0.43, 0.108], up: [s, 0, 0] }));
  if (i !== 8) {
    const at: V3 = [0, 0.79, backZ(0, 0.79) + 0.006], tilt: V3 = [13.2, 0, 0];
    brass.push(kit.place(kit.lathe([[0, 0], [0.026, 0], [0.026, 0.0022], [0.0225, 0.0034], [0.022, 0.0022], [0, 0.0022]], { segments: 14, bevel: 0 }), { at, up: [0, -0.23, 0.97] }), kit.paint(kit.place(kit.text7(String(i + 1), { height: 0.024, depth: 0.003, weight: 0.16, bevel: 0 }), { at: [0, at[1] - 0.0117, at[2] - 0.0012], rotate: tilt }), { wear: 1 }));
  }
  const pad = own(kit.paint(kit.paint(panel(0.03, 0.55, 8, 6, (u, v) => -0.008 - 0.02 * (1 - Math.abs(u) ** 4) * (1 - Math.abs(2 * v - 1) ** 5) * (1 - 0.3 * use * Math.exp(-((u / 0.5) ** 2))), true), { tone: 0.55 - 0.2 * use + random() * 0.15 }), { wear: 0.36 * use, where: ([x, y]) => near(x, 0, 0.17) * near(y, 0.72, 0.16) }));
  // Rückseite des Polsters zwischen Stoff und Lehne, nur für die Rechnung der Verdeckung
  return { wood, cloth: [pad, own(kit.paint(panel(0.034, 0.555, 4, 1, () => -0.0065, false), { tone: 0 }))], brass };
}
