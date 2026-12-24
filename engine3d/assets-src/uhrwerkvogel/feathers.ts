// Federn aus Blech und die Flügel daraus.
import { Matrix4, Vector3, type BufferGeometry, type Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { finish, type Soup } from "../kit/solid.ts";
import { ARM } from "./layout.ts";

const RAD = Math.PI / 180;
/** Breite entlang der Feder: am Kiel schmal, dann voll, vorn gerundet. */
const LONG: V2[] = [[0, 0.3], [0.2, 0.86], [0.62, 1], [0.9, 0.7], [1, 0.08]], SHORT: V2[] = [[0, 0.55], [0.55, 1], [0.88, 0.66], [1, 0.08]];

/** Blechfeder: Wurzel im Ursprung, liegt nach −X, Oberseite +Y. Entlang der Mitte gefalzt, die Spitze hängt um `droop`. */
export function feather(length: number, width: number, { droop = 0.06, fold = 0.16, thick = 0.0011, short = false } = {}): BufferGeometry {
  const rows = short ? SHORT : LONG, soup: Soup = { points: [], index: [] }, n = rows.length;
  for (const low of [0, thick]) for (const [t, w] of rows) for (const side of [-1, 0, 1]) soup.points.push(-t * length, (side ? 0 : w * width * fold) - t * t * length * droop - low, side * w * width * 0.5);
  const quad = (a: number, b: number, c: number, d: number) => soup.index.push(a, b, c, a, c, d), q = n * 3;
  for (let i = 0; i < n - 1; i++) {
    const a = i * 3, b = a + 3;
    for (const s of [0, 1]) { quad(a + s, a + s + 1, b + s + 1, b + s); quad(q + a + s, q + b + s, q + b + s + 1, q + a + s + 1); }
    quad(a, b, q + b, q + a); quad(a + 2, q + a + 2, q + b + 2, b + 2);
  }
  const e = (n - 1) * 3;
  for (const s of [0, 1]) { quad(s, q + s, q + s + 1, s + 1); quad(e + s, e + s + 1, q + e + s + 1, q + e + s); }
  return finish(soup, { crease: 14 });
}

/** Legt eine Feder an: Wurzel, Richtung zur Spitze, Oberseite. */
export function lay(at: V3, to: V3, up: V3): Matrix4 {
  const x = new Vector3(...to).normalize().negate(), y = new Vector3(...up), z = x.clone().cross(y).normalize();
  y.copy(z).cross(x);
  return new Matrix4().makeBasis(x, y, z).setPosition(...at);
}

/** Kanten blank geschliffen, Fläche mit eigenem Ton: So liest man jede Feder einzeln. */
export function sheetMetal(kit: Kit, g: BufferGeometry, tone: number, wear = 0.55): BufferGeometry {
  kit.paint(g, { tone });
  kit.paint(g, { wear, where: ([x, , z]) => 0.35 + kit.noise(x * 60, z * 60, tone * 9) });
  g.userData.painted = true;
  return g;
}

export type Wing = { arm: Object3D[]; hand: Object3D[] };
/** Flügel ausgebreitet und eben: Schulter im Ursprung, Spannweite entlang `side` × Z, Vorderkante nach +X, Oberseite +Y. */
export function wing(kit: Kit, side: -1 | 1): Wing {
  const random = kit.rng("schwinge"), jitter = () => random() * 2 - 1;
  const blade = (length: number, width: number, at: V3, deg: number, roll = 0) => {
    const a = deg * RAD, g = feather(length, width);
    return sheetMetal(kit, kit.place(g, lay([at[0], at[1], at[2] * side], [-Math.cos(a), 0, Math.sin(a) * side], [0, 1, roll * side])), jitter() * 0.5);
  };
  // Armschwingen fast gerade nach hinten, Handschwingen als Fächer bis zur Flügelspitze
  const secondaries = Array.from({ length: 5 }, (_, i) => blade(0.098 - i * 0.002, 0.029, [-0.004, 0.0006 * i, 0.012 + i * 0.019], 2 + i * 2.5, 0.08));
  const primaries = Array.from({ length: 7 }, (_, i) => blade(0.104 + 0.044 * Math.sin((i / 6) * 2.1), 0.027 - i * 0.0011, [-0.003 - i * 0.0006, 0.0008 * i, 0.004 + i * 0.0105], 13 + i * 11.2, 0.1));
  const covers = (n: number, from: number, step: number, base: number, fan: number) => Array.from({ length: n }, (_, i) => { const a = (base + i * fan) * RAD, g = feather(0.05 - i * 0.001, 0.026, { short: true, fold: 0.2 }); return sheetMetal(kit, kit.place(g, lay([0.002, 0.0062, (from + i * step) * side], [-Math.cos(a), -0.05, Math.sin(a) * side], [0, 1, 0])), jitter() * 0.35, 0.7); });
  const bone = (from: V3, to: V3, r: number) => kit.tube([[from[0], from[1], from[2] * side], [to[0], to[1], to[2] * side]], r, { radial: 9, taper: (t) => 1 - 0.3 * t });
  const pin = (at: V3, r: number, h: number) => kit.place(kit.lathe([[0, -h], [r, -h], [r, h * 0.7], [r * 0.6, h], [0, h]], { segments: 12, bevel: 0, crease: 40 }), { at: [at[0], at[1], at[2] * side] });
  const studs = kit.rivets([0.028, 0.051, 0.074].map((z): V3 => [0.0035, 0.0105, z * side]), { radius: 0.0024, up: [0, 1, 0], segments: 5 });
  return {
    arm: [
      kit.mesh(kit.merge(secondaries), "nietenstahl"), kit.mesh(kit.merge(covers(5, 0.012, 0.0185, 4, 2)), "kupfer"),
      kit.mesh(kit.merge(bone([0.005, 0.005, 0], [0.005, 0.0045, ARM], 0.0056), studs), "messing"),
      // Scharnier an der Schulter: Hülse längs der Schlagachse
      kit.mesh(kit.place(kit.lathe([[0, -0.017], [0.0085, -0.017], [0.0085, -0.006], [0.0072, -0.005], [0.0072, 0.005], [0.0085, 0.006], [0.0085, 0.017], [0, 0.017]], { segments: 12, bevel: 0, crease: 40 }), { at: [0.005, 0.003, 0], rotate: [0, 0, 90] }), "messing"),
    ],
    hand: [
      kit.mesh(kit.merge(primaries), "nietenstahl"), kit.mesh(kit.merge(covers(4, 0.006, 0.014, 18, 13)), "kupfer"),
      kit.mesh(kit.merge(bone([0.005, 0.0055, 0], [0.0025, 0.006, 0.072], 0.0045), pin([0.005, 0.0045, 0], 0.0078, 0.0068)), "messing"),
    ],
  };
}
