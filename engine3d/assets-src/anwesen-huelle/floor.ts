// Boden des Salons: Eiche im Fischgrät, darauf ein großer dunkler Teppich unter Tafel und Stühlen. Unter dem Teppich liegt nur der Grund.
import type { BufferGeometry } from "three";
import { finish, type V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { slab } from "../lehrsaal-huelle/slab.ts";
import { CARPET, FRONT, ROOM } from "./measures.ts";

const LONG = 0.66, WIDE = 0.11, TURN = Math.PI / 4;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);
const { x: [X0, X1], z: [Z0, Z1], y: HIGH } = CARPET;
const covered = (x: number, z: number) => x > X0 + 0.4 && x < X1 - 0.4 && z > Z0 + 0.4 && z < Z1 - 0.4;

/** Der helle Saum der Farbwelt ist gelbgrün. Auf dem flach gesehenen Boden legte er sich als Olivton über das Holz: Mehr Verdeckung nimmt ihn zurück. */
const matt = (g: BufferGeometry): BufferGeometry => { const { array } = g.attributes.color!; for (let i = 0; i < array.length; i += 4) array[i] = array[i]! * 0.45; return g; };

/** Stäbe im Fischgrät. Ein Paar (`k`) rückt je eine Breite schräg weiter, eine Bahn (`m`) zwei Längen zur Seite. */
export function herringbone(kit: Kit): BufferGeometry[] {
  const random = kit.rng("fischgraet-salon"), out: BufferGeometry[] = [], cos = Math.cos(TURN), sin = Math.sin(TURN);
  const lay = (u: number, v: number, across: boolean) => {
    const x = ROOM.w / 2 + u * cos - v * sin, z = u * sin + v * cos;
    if (x < -0.2 || x > ROOM.w + 0.2 || z < -0.1 || z > FRONT + 0.2 || covered(x, z)) return;
    const [dx, dz] = across ? [cos, sin] : [-sin, cos], turn = (Math.atan2(-dx, -dz) * 180) / Math.PI, r = random();
    const g = kit.uv(slab(kit, WIDE - 0.0015, LONG - 0.0015, 0.02, { bevel: 0.0022, ends: false, sides: false }), "grain", { along: "y", offset: [r * 7, r * 3] });
    const worn = near(z - 5.6, 1.1) * near(x - 4.5, 5), edge = Math.max(near(x, 0.7), near(ROOM.w - x, 0.7), near(z, 0.6));
    out.push(matt(own(kit.paint(kit.place(g, { at: [x, -0.01 + random() * 0.0006, z], rotate: [-90, 0, turn] }), { tone: 0.05 + (across ? 0.12 : -0.08) + (random() - 0.5) * 0.5 - edge * 0.4, wear: 0.1 + worn * 0.25, dirt: edge * 0.25 }))));
  };
  const reach = Math.ceil((ROOM.w + FRONT) / WIDE), lanes = Math.ceil((ROOM.w + FRONT) / LONG);
  for (let k = -reach; k <= reach; k++) for (let m = -lanes; m <= lanes; m++) {
    const u = k * WIDE + m * 2 * LONG, v = k * WIDE;
    lay(u + LONG / 2, v + WIDE / 2, true); lay(u - WIDE / 2, v + LONG / 2, false);
  }
  return out;
}
const flat = (points: V2[], y = HIGH): BufferGeometry => finish({ points: points.flatMap(([x, z]) => [x, y, z]), index: points.slice(2).flatMap((_, i) => [0, i + 2, i + 1]) });
const corners = (inset: number): V2[] => [[X0 + inset, Z0 + inset], [X1 - inset, Z0 + inset], [X1 - inset, Z1 - inset], [X0 + inset, Z1 - inset]];
/** Streifen rundum zwischen zwei Einzügen */
const band = (a: number, b: number): BufferGeometry[] => { const out = corners(a), inner = corners(b); return out.map((p, i) => flat([p, out[(i + 1) % 4]!, inner[(i + 1) % 4]!, inner[i]!])); };
/** Kante bis zum Boden */
const skirt = (): BufferGeometry[] => corners(0).map((p, i, all) => { const q = all[(i + 1) % 4]!; return finish({ points: [p[0], HIGH, p[1], q[0], HIGH, q[1], q[0], 0, q[1], p[0], 0, p[1]], index: [0, 1, 2, 0, 2, 3] }); });

/** Teppich: dunkle Bordüre zwischen zwei hellen Linien, innen Rauten in Reih und Glied */
export function carpet(kit: Kit): BufferGeometry[] {
  const at = 0.6, across = 14, deep = 5, w = (X1 - X0 - 2 * at) / across, d = (Z1 - Z0 - 2 * at) / deep, dark: BufferGeometry[] = [], light: BufferGeometry[] = [];
  for (let i = 0; i < across; i++) for (let k = 0; k < deep; k++) {
    const x = X0 + at + i * w, z = Z0 + at + k * d, m: V2[] = [[x + w / 2, z], [x + w, z + d / 2], [x + w / 2, z + d], [x, z + d / 2]], c: V2[] = [[x + w, z], [x + w, z + d], [x, z + d], [x, z]];
    dark.push(flat(m)); light.push(...m.map((p, j) => flat([p, c[j]!, m[(j + 1) % 4]!])));
  }
  const dyed = (list: BufferGeometry[], tone: number, wear = 0) => {
    const g = kit.paint(kit.refine(kit.merge(list), 0.4), { tone, wear });
    return own(kit.paint(g, { tone: tone - 0.25, dirt: 0.2, where: ([x, , z]) => Math.max(0, kit.noise(x * 1.4, 3, z * 1.4) - 0.45) * 1.6 }));
  };
  return [dyed([...skirt(), ...band(0, 0.05), ...band(0.53, at)], -1), dyed([...band(0.05, 0.075), ...band(0.505, 0.53)], 0.9, 0.25), dyed(band(0.075, 0.505), -0.7), dyed(dark, -0.55), dyed(light, -0.85)];
}
/** Grund unter Stäben und Teppich */
export const ground = (kit: Kit): BufferGeometry => own(kit.paint(kit.place(kit.refine(kit.bevelBox(ROOM.w + 0.8, 0.02, FRONT + 0.6, { bevel: 0 }), 1), { at: [ROOM.w / 2, -0.026, FRONT / 2] }), { tone: -0.9, dirt: 0.5 }));
