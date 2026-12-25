// Kasten der Box: vier Bretter, an den Ecken von Hand gezinkt und bündig verputzt, nach unten etwas breiter. Jede Zinke sitzt ein
// wenig anders. Man sieht sie am dunkleren Stirnholz und an der Fuge, nicht als Klotz.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { finewood, flicker, rows, sheet, type Where } from "./wood.ts";

/** Kasten oben gemessen, `flare` macht ihn unten breiter. `seam`: Höhe seiner Oberkante, darüber beginnt der Spalt */
export const BODY = { w: 0.2126, d: 0.1526, seam: 0.0888, thick: 0.009, flare: 0.03 } as const;
const { w: W, d: D, seam: H, thick: T } = BODY;

/** So viel breiter ist der Kasten in der Höhe `y` */
const widen = (y: number): number => 1 + BODY.flare * (1 - y / H);
export const flared = (v: number, y: number): number => v * widen(y);
/** Stellt die Wände schräg. Von Hand gehobelt ist die Oberkante nie ganz gerade, der Spalt deshalb mal enger, mal weiter. */
const shape = (kit: Kit, g: BufferGeometry): BufferGeometry => kit.deform(g, (p) => { const k = widen(p.y); p.x *= k; p.z *= k; if (p.y > H - 0.0007) p.y -= 0.0021 * (flicker(kit, p.x, p.z) - 0.45); });

type Pin = { y: number; wide: number; narrow: number };
/** Zinken einer Ecke: Mitte, halbe Höhe an der Kante und am Grund */
const pins = (random: () => number): Pin[] => [0.0165, 0.0445, 0.0725].map((y) => ({ y: y + (random() - 0.5) * 0.004, wide: 0.0068 + (random() - 0.5) * 0.0014, narrow: 0.0046 + (random() - 0.5) * 0.001 }));
/** Abstand zum Rand der Zinken, innen positiv. `far`: Abstand zur Ecke */
const inPin = (list: readonly Pin[], far: number, y: number): number => Math.max(...list.map((p) => Math.min(T - far, p.wide + ((p.narrow - p.wide) * far) / T - Math.abs(y - p.y))));

/** Schein aus dem Spalt läuft am Holz hinab */
const shine = (kit: Kit): Where => ([x, y, z]) => 0.95 * flicker(kit, x, z) * Math.max(0, 1 - (H - y) / 0.011) ** 2;

/** Sichtseite eines Bretts, `out` vor der Mitte, um `turn` Grad gedreht. `corners`: Zinken an beiden Enden */
function face(kit: Kit, long: number, out: number, turn: number, seed: number, corners?: readonly [readonly Pin[], readonly Pin[]]): BufferGeometry {
  const half = long / 2 - 0.0004, ends = corners ? rows(half - T - 0.0012, half, 0.0006) : [half], inner = rows(-ends[0]!, ends[0]!, 0.006), xs = [...ends.slice(1).map((v) => -v).reverse(), ...inner, ...ends.slice(1)];
  const flat = kit.uv(kit.place(sheet(xs, rows(-H + 0.0004, -0.0003), (x, z) => [x, 0, z]), { rotate: [90, 0, 0] }), "grain", { along: "x" }), side = turn % 180 !== 0, glow = shine(kit);
  const g = shape(kit, kit.place(flat, { rotate: [0, turn, 0], at: side ? [turn > 0 ? out : -out, 0, 0] : [0, 0, turn ? -out : out] }));
  const cut = (p: V3): number => {
    const along = (side ? p[2] : p[0]) / widen(p[1]), far = half - Math.abs(along);
    if (!corners || far > T + 0.002) return 0;
    const e = inPin(corners[along < 0 ? 0 : 1], far, p[1]);
    return e > 0.0005 ? 0.5 + 0.25 * kit.noise(p[0] * 900, p[1] * 900, seed) : Math.max(0, 1 - Math.abs(e) / 0.0007);
  };
  return finewood(kit, g, { tone: 0.12, wear: 0.5, seed, cut, shine: glow });
}

export function body(kit: Kit): BufferGeometry {
  const random = kit.rng("zinken"), wood: BufferGeometry[] = [], low = H - 0.0017;
  const plain = (w: number, h: number, d: number, at: V3, tone: number, bevel = 0.0007) => wood.push(finewood(kit, shape(kit, kit.place(kit.board(w, h, d, { bevel, segments: 1, rim: 0 }), { at })), { tone, seed: 7 }));
  for (const [i, s] of [1, -1].entries()) {
    wood.push(face(kit, W, D / 2 + 0.0001, s > 0 ? 0 : 180, 11 + i, [pins(random), pins(random)]), face(kit, D, W / 2 + 0.0001, s * 90, 21 + i));
    plain(W - 0.0008, low, T, [0, low / 2, s * (D / 2 - T / 2 - 0.0004)], -0.15);
    plain(T, low, D - 0.0008, [s * (W / 2 - T / 2 - 0.0004), low / 2, 0], -0.15);
  }
  plain(W - 2 * T, 0.007, D - 2 * T, [0, 0.0055, 0], -0.2, 0);
  // Kloben hinter dem Überwurf
  plain(0.016, 0.015, 0.0045, [0, H - 0.012, D / 2 + 0.0018], -0.1, 0.001);
  return kit.merge(wood);
}
