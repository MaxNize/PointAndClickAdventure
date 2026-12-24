// Haube des Souffleurkastens: eine Muschel aus Holz, die sich nach hinten über das Podest wölbt. Vorn offen zum Saal, innen fast schwarz.
// Lage wie im Asset: x quer, y ab Saalboden, +z zum Saal. Die Rüstwand steht bei z 0,04 bis 0,22.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";

export const SILL = 0.75, FACE = 0.3, HOOD = { half: 0.395, spring: 1.17, crown: 1.488, back: -0.3 }, MOUTH = { half: 0.27, spring: 1.13, crown: 1.352 };
const POWER = 2.3, STAGE = 0.95, RIBS = 11;
type Arch = { half: number; spring: number; crown: number };

/** Bogen von rechts über den Scheitel nach links, von `y0` an mit geraden Seiten. */
export function arch({ half, spring, crown }: Arch, y0: number, n: number, sides = 1): V2[] {
  const over = Array.from({ length: n + 1 }, (_, i): V2 => { const a = (i / n) * Math.PI, c = Math.cos(a); return [half * Math.sign(c) * Math.abs(c) ** (2 / POWER), spring + (crown - spring) * Math.sin(a) ** (2 / POWER)]; });
  const side = (x: number) => Array.from({ length: sides }, (_, i): V2 => [x, y0 + ((spring - y0) * i) / sides]);
  return [...side(half), ...over, ...side(-half).reverse()];
}

/** Fläche zwischen Reihen gleich langer Punktlisten. `out`: Schauseite nach außen. */
function skin(rows: readonly (readonly V3[])[], out: boolean, crease = 50): BufferGeometry {
  const n = rows[0].length, points = rows.flat(2), index: number[] = [];
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i, b = a + n; index.push(...(out ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
  return finish({ points, index }, { crease });
}

export function hood(kit: Kit): { wood: BufferGeometry[]; ribs: BufferGeometry[]; dark: BufferGeometry[]; copper: BufferGeometry[] } {
  const stain = (g: BufferGeometry, tone: number, amount = 0.8) => kit.paint(kit.paintWear(kit.uv(g, "grain", { along: "y", offset: [tone * 5, tone * 9] }), { amount, radius: 0.008 }), { tone });
  // Muschel: Der Bogen läuft nach hinten, wird kleiner und trägt gewölbte Rippen, die am Fuß auslaufen
  const edge = arch(HOOD, SILL, RIBS * 4, 3), deep = 7, rows = Array.from({ length: deep + 1 }, (_, r): V3[] => {
    const t = (r / deep) * (Math.PI / 2), size = Math.max(0.02, Math.cos(t) ** 0.75), z = 0.24 + (HOOD.back - 0.24) * Math.sin(t);
    return edge.map(([x, y], i): V3 => {
      const u = (i - 3) / (edge.length - 7), lobe = u < 0 || u > 1 ? 0 : 0.013 * Math.abs(Math.sin(u * Math.PI * RIBS)) * Math.min(1, Math.sin(u * Math.PI) * 4);
      const k = 1 + lobe / 0.36;
      return [x * size * k, y < STAGE ? y : STAGE + (y - STAGE) * size * k, z];
    });
  });
  const shell = kit.paint(stain(skin(rows, false), 0.06), { dirt: 0.14, where: ([, y]) => Math.max(0, 1 - Math.abs(y - STAGE) / 0.2) });
  // Stirn: Rahmen um die Öffnung, darauf Strahlen wie die Rippen einer Muschel, zwei Kupferlinien
  const face = stain(kit.extrude({ outline: arch({ half: HOOD.half + 0.005, spring: HOOD.spring, crown: HOOD.crown + 0.012 }, SILL, 24), holes: [arch(MOUTH, SILL + 0.001, 18).reverse()] }, { depth: 0.075, bevel: 0.008, segments: 2, rim: 0.01 }), -0.08);
  const wood = [shell, kit.place(face, { at: [0, 0, FACE - 0.075] })], ribs: BufferGeometry[] = [], middle = { half: (HOOD.half + MOUTH.half) / 2, spring: 1.15, crown: 1.42 };
  for (let i = 0; i <= 8; i++) {
    const a = ((14 + i * 19) * Math.PI) / 180, c = Math.cos(a), at: V3 = [middle.half * Math.sign(c) * Math.abs(c) ** (2 / POWER), middle.spring + (middle.crown - middle.spring) * Math.sin(a) ** (2 / POWER), FACE + 0.001];
    const length = 0.068 + 0.012 * Math.sin(a), turn = (Math.atan2((at[1] - 0.98) * 0.92, at[0]) * 180) / Math.PI - 90;
    ribs.push(kit.place(stain(kit.bevelBox(0.017, length, 0.014, { bevel: 0.005, segments: 1, rim: 0 }), 0.3, 1), { at, rotate: [0, 0, turn] }));
  }
  for (const s of [-1, 1]) ribs.push(kit.place(stain(kit.bevelBox(0.017, 0.33, 0.014, { bevel: 0.005, segments: 1, rim: 0 }), 0.3, 1), { at: [s * middle.half, 0.95, FACE + 0.001] }));
  const line = (a: Arch, r: number, z: number) => kit.tube(arch(a, SILL, 20).map(([x, y]): V3 => [x, y, z]), r, { radial: 6 });
  // Innenraum, von innen zu sehen. Hinter dem Pult beginnt bei z 0,03 das Podest, dort liegt sein Boden eine Stufe höher
  const mouth = arch(MOUTH, SILL, 18), step = STAGE + 0.012, deepest = -0.2, inner = (z: number, y0: number) => mouth.map(([x, y]): V3 => [x, Math.max(y, y0), z]);
  const tunnel = skin([inner(FACE - 0.02, SILL), inner(0.029, SILL), inner(0.029, step), inner(deepest, step)], true);
  const wall = finish({ points: [0, step, deepest, ...inner(deepest, step).flat()], index: mouth.slice(1).flatMap((_, i) => [0, i + 1, i + 2]) }, { crease: 30 }), m = MOUTH.half;
  const floor = skin([[SILL - 0.01, 0.029], [step, 0.029], [step, deepest]].map(([y, z]): V3[] => [[m, y, z], [-m, y, z]]), false, 30);
  return { wood, ribs, dark: [tunnel, wall, floor].map((g) => kit.paint(kit.uv(g, "grain", { along: "y" }), { tone: -1, dirt: 0.5 })), copper: [line({ half: MOUTH.half + 0.014, spring: MOUTH.spring, crown: MOUTH.crown + 0.014 }, 0.0065, FACE), line({ half: HOOD.half - 0.012, spring: HOOD.spring, crown: HOOD.crown - 0.008 }, 0.005, FACE)] };
}
