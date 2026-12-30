// Eine Standfackel: Dreifuß, schlanker Schaft, Korb aus Bügeln, darin Holzscheite. Ursprung: Fuß am Boden, Höhen in Metern.
// Alles, was glüht, kommt getrennt zurück. Ohne Glut bleiben schwarze Scheite, Kohle und Asche im Korb.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { cast } from "../siegelpresse/parts.ts";

/** Korb: Boden, Rand und Radius am Rand. `fire`: hier beginnt die Flamme, zwischen den Scheiten. */
export const BASKET = { low: 1.46, fire: 1.7, rim: 1.76, radius: 0.165 } as const;
/** Drei helle Zungen zwischen den Scheiten: Abstand von der Mitte. Vor dem glühenden Riss sähe man das wehende Feuer allein nicht. */
export const TONGUES: Readonly<Record<string, V3>> = { links: [-0.08, 1.76, -0.03], mitte: [0.005, 1.75, -0.02], rechts: [0.085, 1.765, -0.04] };
/** `iron` nimmt Licht an, `dark` (Korb, Scheite, Kohle, Asche) und `hot` sind fertig gemalt */
export type Torch = { iron: BufferGeometry[]; dark: BufferGeometry[]; hot: BufferGeometry[] };
/** Farben der Glut von innen nach außen. `leuchten-glut` stünde hier im Licht der eigenen Lampe und würde rosa. */
const EMBER = ["#ffc04a", "#f59a2c", "#dc6414", "#a8380c"] as const;
type Roll = () => number;

const around = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
const turn = (i: number, many: number, from = 0) => from + (i / many) * 2 * Math.PI;

function stand(kit: Kit): BufferGeometry[] {
  const knot = (y: number, r: number): V2[] => [[0.0135, y - 0.03], [r, y - 0.012], [r, y + 0.012], [0.0135, y + 0.03]];
  const shaft = kit.lathe([[0, 0.2], [0.008, 0.21], [0.0155, 0.26], ...knot(0.4, 0.027), ...knot(0.93, 0.021), [0.0125, 1.33], ...knot(1.39, 0.024), [0.03, BASKET.low], [0, BASKET.low]], { segments: 10, bevel: 0, crease: 40 });
  // Ein Fuß zeigt nach vorn, von der Kamera aus steht die Fackel gerade.
  const legs = [0, 1, 2].map((i) => { const a = turn(i, 3, Math.PI / 2); return kit.tube([around(a, 0.012, 0.4), around(a, 0.055, 0.415), around(a, 0.125, 0.31), around(a, 0.16, 0.13), around(a, 0.195, 0.014), around(a, 0.225, 0.011)], 0.0105, { bend: 0.05, radial: 6 }); });
  const brace = kit.tube(Array.from({ length: 18 }, (_, i) => around(turn(i, 18), 0.134, 0.27)), 0.006, { closed: true, radial: 5 });
  return [shaft, ...legs, brace];
}
function basket(kit: Kit): BufferGeometry[] {
  const { low, rim, radius: r } = BASKET, hoop = (y: number, at: number, high: number) => kit.lathe([[at - 0.006, y], [at, y], [at + 0.003, y + high], [at - 0.003, y + high]], { segments: 22, bevel: 0, crease: 30 });
  const straps = Array.from({ length: 8 }, (_, i) => { const a = turn(i, 8, 0.2); return kit.tube([around(a, 0.025, low - 0.004), around(a, 0.085, low + 0.012), around(a, 0.122, low + 0.1), around(a, 0.146, low + 0.2), around(a, r + 0.003, rim), around(a, r + 0.016, rim + 0.028)], 0.0068, { bend: 0.03, radial: 4 }); });
  const plate = kit.lathe([[0, low - 0.004], [0.08, low + 0.002], [0.086, low + 0.012], [0, low + 0.01]], { segments: 16, bevel: 0, crease: 40 });
  return [...straps, plate, hoop(rim - 0.018, r, 0.024), hoop(low + 0.13, 0.133, 0.016)];
}
/** Scheite, fast senkrecht im Korb. `hot` ist die Glut auf ihrer unteren Hälfte, einen Hauch dicker als das Holz. */
function billets(kit: Kit, roll: Roll): { char: BufferGeometry[]; hot: BufferGeometry[] } {
  const char: BufferGeometry[] = [], hot: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = turn(i, 6, 0.5 * roll()), foot = around(a + 2.4, 0.035, BASKET.low + 0.03), tip = around(a, 0.075 + 0.05 * roll(), BASKET.rim + 0.035 + 0.075 * roll()), up = tip.map((v, k) => v - foot[k]!) as unknown as V3, long = Math.hypot(...up), r = 0.022 + 0.008 * roll(), seed = i * 7.3;
    const rough = (g: BufferGeometry, ragged: number) => kit.place(kit.deform(g, (p) => { const k = 1 + 0.5 * (kit.noise(p.x * 40 + seed, p.y * 14, p.z * 40) - 0.5); p.x *= k; p.z *= k; p.y += ragged * (kit.noise(p.x * 60, seed, p.z * 60) - 0.5); }), { at: foot, up });
    char.push(rough(kit.lathe([[0, 0], [r, 0.004], [r * 1.05, long * 0.3], [r, long * 0.55], [r * 0.9, long * 0.8], [r * 0.6, long * 0.97], [0, long]], { segments: 7, bevel: 0, crease: 25 }), 0));
    hot.push(rough(kit.lathe([[r * 0.98, long * 0.22], [r * 1.12, long * 0.3], [r * 1.09, long * 0.48], [r * 0.94, long * 0.64]], { segments: 7, bevel: 0, crease: 25 }), 0.09));
  }
  return { char, hot };
}
function coals(kit: Kit, roll: Roll): { char: BufferGeometry[]; hot: BufferGeometry[] } {
  const lump = (s: number) => kit.lathe([[0, -s], [s, -s * 0.35], [s * 0.85, s * 0.5], [0, s * 0.8]], { segments: 5, bevel: 0, crease: 10 });
  const places = Array.from({ length: 16 }, (_, i) => { const y = 0.03 + 0.15 * (i / 16), r = (0.055 + 0.42 * y) * Math.sqrt(roll()); return { s: 0.02 + 0.012 * roll(), at: around(i * 2.4, r, BASKET.low + y), rotate: [roll() * 60, roll() * 90, roll() * 60] as V3 }; });
  return { char: places.map(({ s, ...p }) => kit.place(lump(s * 0.86), p)), hot: places.map(({ s, ...p }) => kit.place(lump(s), p)) };
}

export function torch(kit: Kit, seed: string): Torch {
  const roll = kit.rng(seed), wood = billets(kit, roll), coal = coals(kit, roll);
  // Eine Handbreit vor der gebackenen Lampe leuchtete selbst schwarzes Holz hell auf. Korb und Kohle bleiben deshalb gemaltes Schwarz.
  const black = (g: BufferGeometry, base: string, light: string, where: (p: V3, n: V3) => number) => kit.paintColor(kit.paintColor(g, base), light, { where });
  const cage = basket(kit).map((g) => black(g, "#171011", "#4a2a18", ([x, y, z], n) => Math.max(0, n[1]) * 0.7 * kit.noise(x * 30, y * 30, z * 30)));
  const char = [...wood.char, ...coal.char].map((g) => black(g, "#0f0b0b", "#3a302c", ([x, y, z]) => Math.max(0, kit.noise(x * 50, y * 22, z * 50) - 0.6) * 2));
  const ash = black(kit.lathe([[0, BASKET.low + 0.011], [0.082, BASKET.low + 0.013], [0.06, BASKET.low + 0.034], [0, BASKET.low + 0.046]], { segments: 12, bevel: 0, crease: 40 }), "#2c2624", "#5a4f48", ([x, y, z]) => kit.noise(x * 60, y * 60, z * 60));
  const hot = [...wood.hot.map((g, i) => kit.paintColor(g, EMBER[1 + (i % 2)]!)), ...coal.hot.map((g, i) => kit.paintColor(g, EMBER[(i * 7) % 4]!))];
  return { iron: stand(kit).map((g) => cast(kit, g, { wear: 0.4, axis: 1, tone: -0.35 })), dark: [...cage, ...char, ash], hot };
}
