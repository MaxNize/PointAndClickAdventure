// Was in den Kisten liegt: Rüben und kleine Kessel. Fuß jeweils bei y = 0.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const BODY: V2[] = [[0, -1.5], [0.05, -1.25], [0.13, -0.98], [0.42, -0.72], [0.82, -0.36], [1, 0.05], [0.93, 0.42], [0.6, 0.68], [0.24, 0.72], [0, 0.7]];
/** Die Schulter davon, feiner geteilt */
const CROWN: V2[] = [[0.985, 0.2], [0.965, 0.32], [0.93, 0.42], [0.8, 0.56], [0.6, 0.68], [0.24, 0.72], [0, 0.7]];

export type Turnip = { root: BufferGeometry; crown: BufferGeometry; stalks: BufferGeometry };
/** Eine Rübe um ihre Mitte, `r` Halbmesser: blasser Körper mit Wurzel, oben eine dunkle Haut mit ausgefranstem Rand und die abgeschnittenen Stiele. */
export function turnip(kit: Kit, r: number, at: V3, turn: V3, seed: number): Turnip {
  const lumpy = (line: readonly V2[], skin = 0) => kit.deform(kit.lathe(line.map(([x, y]): V2 => [x * r, y * r]), { segments: 15, bevel: 0, crease: 80 }), (p) => {
    // Die Haut liegt oben auf, nach unten taucht sie je Stelle verschieden früh in den Körper.
    const lift = skin * (0.09 * (p.y / r - 0.36) + 0.05 * (kit.noise(p.x * 45, p.y * 20, p.z * 45, seed) - 0.5) + 0.006), k = 1 + 0.2 * (kit.noise(p.x * 14 + seed, p.y * 14, p.z * 14) - 0.5) + Math.min(0.05, lift), tail = Math.max(0, -p.y / r - 0.7);
    p.x = p.x * k + r * 0.35 * tail * Math.sin(seed); p.z = p.z * k + r * 0.35 * tail * Math.cos(seed); p.y += r * Math.max(0, Math.min(0.03, lift)) * (p.y > 0.4 * r ? 1 : 0);
  });
  const root = kit.paint(kit.paint(lumpy(BODY), { tone: 0.75 + 0.2 * Math.sin(seed * 3), wear: 0.1 }), { dirt: 0.8, where: ([x, y, z]) => Math.max(0, kit.noise(x * 26, y * 26, z * 26, seed + 4) - 0.56) * 2.6 + Math.max(0, -y / r - 0.8) }), crown = kit.paint(lumpy(CROWN, 1), { tone: -0.75, dirt: 0.3 });
  const stalks = [0, 1, 2, 3].map((i) => { const a = i * 1.7 + seed, high = r * (0.55 + 0.3 * Math.sin(a * 5)); return kit.place(kit.lathe([[r * 0.13, 0], [r * 0.09, high], [0, high]], { segments: 5, bevel: 0 }), { at: [Math.cos(a) * r * 0.13, r * 0.66, Math.sin(a) * r * 0.13], rotate: [16 * Math.sin(a), 0, -16 * Math.cos(a)] }); });
  const put = (g: BufferGeometry) => own(kit.place(g, { rotate: turn, at }));
  return { root: put(root), crown: put(crown), stalks: put(kit.paint(kit.merge(stalks), { tone: 0.6, dirt: 0.1 })) };
}

/** Kleiner Kessel mit drei Füßen und Bügel, `r` ist seine größte Weite. Der Bügel liegt nach `lean` Grad umgelegt. */
export function kettle(kit: Kit, r: number, at: V3, turn: number, lean: number): BufferGeometry[] {
  const line: V2[] = [[0, 0.12], [0.4, 0.14], [0.78, 0.36], [0.98, 0.72], [1, 1], [0.9, 1.3], [0.8, 1.46]], s = (list: V2[]): V2[] => list.map(([x, y]) => [x * r, y * r]);
  const shell = kit.lathe(s([...kit.curve(line, 2), [0.92, 1.52], [0.93, 1.58], [0.84, 1.6], [0.74, 1.5], [0.8, 1.2], [0, 1.05]]), { segments: 30, bevel: 0, crease: 45 });
  // Unten verrußt, der Rand blank
  const body = kit.paint(kit.paint(kit.paint(shell, { dirt: 0.25, tone: -0.1 }), { tone: -0.9, dirt: 0.6, wear: 0, where: ([, y]) => Math.max(0, 1 - y / (0.8 * r)) }), { wear: 0.9, dirt: 0, where: ([, y]) => Math.max(0, 1 - Math.abs(y - 1.57 * r) / (0.07 * r)) });
  const feet = [40, 160, 280].map((a) => kit.place(kit.lathe(s([[0, 0], [0.09, 0], [0.11, 0.3], [0, 0.32]]), { segments: 7, bevel: 0 }), { at: [0.55 * r * Math.cos((a * Math.PI) / 180), 0, 0.55 * r * Math.sin((a * Math.PI) / 180)] }));
  const arch = Array.from({ length: 13 }, (_, i): V3 => { const a = (Math.PI * i) / 12; return [0.94 * r * Math.cos(a), 0.92 * r * Math.sin(a), 0]; });
  const bail = kit.place(kit.tube(arch, 0.045 * r, { radial: 6 }), { rotate: [lean, 0, 0], at: [0, 1.42 * r, 0] }), ears = [-1, 1].map((x) => kit.place(kit.bevelBox(0.1 * r, 0.26 * r, 0.24 * r, { bevel: 0.03 * r, segments: 1, rim: 0 }), { at: [x * 0.92 * r, 1.42 * r, 0] }));
  return [own(body), ...[...feet, bail, ...ears].map((g) => cast(g, { wear: 0.55, dirt: 0.3 }))].map((g) => own(kit.place(g, { at, rotate: [0, turn, 0] })));
}
