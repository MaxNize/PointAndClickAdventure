// Guttas Notizbuch, geschlossen: dunkles Leder, Ecken aus Messing, ein Riemen und im Riemen der Stift, denn er schreibt immer. Schlicht gebaut, man
// sieht es nur in der Hand und auf dem Boden (`platz-abend-rest`). Steht aufrecht, Deckel +Z, Rücken −X, Ursprung unten in der Mitte.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const WIDE = 0.12, HIGH = 0.16, DEEP = 0.028;
const HALF = WIDE / 2, FRONT = DEEP / 2, SKIN = 0.003, STRAP = 0.026;
export type Book = { leather: BufferGeometry; paper: BufferGeometry; brass: BufferGeometry };
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Der vordere Deckel steht an der offenen Kante etwas ab: Das Buch ist voller, als es sein soll. Der Riemen hält ihn in der Mitte. */
const lift = (x: number, y: number): number => { const far = Math.max(0, (x + HALF) / WIDE), end = Math.abs(y / HIGH - 0.5) * 2; return 0.0055 * far ** 3 * end ** 2; };

export function book(kit: Kit): Book {
  const board = (z: number) => kit.place(kit.extrude(kit.roundCorners([[-HALF + 0.004, 0], [HALF, 0], [HALF, HIGH], [-HALF + 0.004, HIGH]], 0.007, { segments: 3 }), { depth: SKIN, bevel: 0.0008, segments: 1, rim: 0 }), { at: [0, 0, z] });
  const front = kit.deform(kit.refine(board(FRONT - SKIN), 0.03), (p) => { p.z += lift(p.x, p.y); }), back = board(-FRONT);
  const arc: V2[] = Array.from({ length: 9 }, (_, i) => { const a = Math.PI / 2 + (Math.PI * i) / 8; return [Math.cos(a) * 0.007, Math.sin(a) * FRONT]; });
  const spine = kit.place(kit.extrude([...arc, ...[...arc].reverse().map(([x, z]): V2 => [x * 0.7 + 0.002, z * 0.82])], { depth: HIGH, bevel: 0, rim: 0 }), { at: [-HALF + 0.005, HIGH, 0], rotate: [90, 0, 0] });
  const bands = [0.03, 0.08, 0.13].map((y) => kit.tube(arc.map(([x, z]): V3 => [-HALF + 0.0045 + x * 1.12, y, z * 1.02]), 0.0016, { radial: 5 }));
  const strap = kit.tube([[STRAP, -0.0016, 0], [STRAP, -0.0014, FRONT - 0.002], [STRAP, 0.004, FRONT + 0.002], [STRAP, HIGH / 2, FRONT + 0.002], [STRAP, HIGH - 0.004, FRONT + 0.002], [STRAP, HIGH + 0.0014, FRONT - 0.002], [STRAP, HIGH + 0.0014, -FRONT + 0.002], [STRAP, HIGH - 0.004, -FRONT - 0.0012], [STRAP, 0.004, -FRONT - 0.0012], [STRAP, -0.0014, -FRONT + 0.002]] as V3[], 0.0014, { closed: true, bend: 0.002, radial: 4, profile: [[-0.0045, -0.0008], [0.0045, -0.0008], [0.0045, 0.0008], [-0.0045, 0.0008]], normal: [0, 0, 1] });
  const leather = kit.paint(kit.merge(front, back, spine, ...bands), { tone: -0.55 });
  kit.paint(leather, { tone: 0.1, wear: 0.35, where: ([x, y]) => 0.6 * Math.max(0, 1 - Math.min(HALF - x, y, HIGH - y) / 0.012) * kit.noise(x * 90, y * 90, 2) });
  // Blätter in vier Lagen, keine ganz bündig
  const random = kit.rng("lagen"), sheets = Array.from({ length: 4 }, (_, i) => kit.paint(kit.place(kit.bevelBox(WIDE - 0.008 - random() * 0.003, HIGH - 0.007 - random() * 0.003, 0.0052, { bevel: 0 }), { at: [0, HIGH / 2, -FRONT + SKIN + 0.003 + i * 0.0055] }), { tone: 0.8 - 0.5 * random(), dirt: 0.15 }));
  const corner = (y: number, up: 1 | -1, z: number, side: 1 | -1) => kit.deform(kit.refine(kit.place(kit.extrude(up > 0 ? [[HALF + 0.0008, y], [HALF + 0.0008, y + 0.022], [HALF - 0.021, y]] : [[HALF + 0.0008, y], [HALF - 0.021, y], [HALF + 0.0008, y - 0.022]], { depth: SKIN + 0.0012, bevel: 0.0004, segments: 1, rim: 0 }), { at: [0, 0, z - 0.0006] }), 0.02), (p) => { if (side > 0) p.z += lift(p.x, p.y); });
  const pencil = kit.lathe([[0, 0], [0.0026, 0.009], [0.0026, 0.112], [0.0032, 0.113], [0.0032, 0.12], [0, 0.122]], { segments: 8, bevel: 0 });
  const brass = kit.merge(...([[-0.0008, 1], [HIGH + 0.0008, -1]] as const).flatMap(([y, up]) => [corner(y, up, FRONT - SKIN, 1), corner(y, up, -FRONT, -1)]), kit.place(pencil, { at: [STRAP + 0.0085, 0.02, FRONT + 0.0034], rotate: [0, 0, 1.5] }));
  return { leather: own(kit.merge(leather, kit.paint(strap, { tone: -0.9 }))), paper: own(kit.merge(...sheets)), brass };
}
