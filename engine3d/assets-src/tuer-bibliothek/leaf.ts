// Türblatt der Bibliothek: gepolstert, damit sie nicht zuschlagen kann. Beide Seiten gleich, die Angel sitzt bei −x.
import type { BufferGeometry } from "three";
import { heads, knuckle, LEAF, own } from "../kit/doorway.ts";
import { bothFaces, handled } from "../kit/doorframe.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { FIELD, lancet, padding } from "./padding.ts";

const { half: X, front: FRONT, back: BACK } = LEAF, TOP = 2.326, LOW = 0.034, FRAME = 0.018;
export const GRIP: V2 = [0.463, 1.08], BANDS = [0.42, 1.2, 2.06] as const;

/** Rahmen auf einer Seite: Ständer, Fußholz, Zwickel um den Spitzbogen, darauf ein Rundstab */
function frame(kit: Kit): BufferGeometry[] {
  const put = (g: BufferGeometry, tone: number) => handled(kit, kit.place(g, { at: [0, 0, -FRAME] }), tone, GRIP), { half, low, spring } = FIELD, arch = lancet().filter(([, y]) => y >= spring - 1e-9);
  const post = (s: number) => put(kit.place(kit.refine(kit.board(X - half, TOP - LOW, FRAME, { bevel: 0.004, tone: 0 }), 0.24), { at: [(s * (X + half)) / 2, (TOP + LOW) / 2, FRAME / 2] }), 0.32 + s * 0.06);
  const head = put(kit.uv(kit.refine(kit.extrude([[-half, spring], [-half, TOP], [half, TOP], [half, spring], ...arch.slice(1, -1)], { depth: FRAME, bevel: 0.003, segments: 1, rim: 0 }), 0.26), "grain", { along: "y" }), 0.18);
  const foot = put(kit.place(kit.refine(kit.board(2 * half - 0.001, low - LOW, FRAME, { bevel: 0.004, tone: 0 }), 0.24), { at: [0, (low + LOW) / 2, FRAME / 2] }), 0.3);
  const bead = kit.paint(kit.tube(lancet(0.012).map(([x, y]): V3 => [x, y, -0.001]), 0.0095, { closed: true, radial: 5 }), { tone: 0.55, wear: 0.5 });
  return [post(-1), post(1), head, foot, own(bead)];
}
/** Nägel im gleichen Abstand um das Feld */
function around(step: number): V2[] {
  const line = lancet(-0.012), out: V2[] = []; let rest = step / 2;
  line.forEach((a, i) => { const b = line[(i + 1) % line.length]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; rest <= d; rest += step) out.push([a[0] + ((b[0] - a[0]) * rest) / d, a[1] + ((b[1] - a[1]) * rest) / d]); rest -= d; });
  return out;
}
/** Klinke, dick mit Filz umwickelt und mit Garn verschnürt. Das Ende des Garns hängt noch herunter. */
function handle(kit: Kit): Goods {
  const [gx, gy] = GRIP, path = (dir: (x: number) => number): V3[] => [[dir(gx), gy + 0.04, 0.004], [dir(gx), gy + 0.04, 0.052], [dir(gx - 0.05), gy + 0.038, 0.06], [dir(gx - 0.128), gy + 0.026, 0.058]];
  const felt = bothFaces(kit, (dir) => { const p = path(dir), g = kit.deform(kit.tube([p[1]!, p[2]!, p[3]!], 0.0185, { radial: 11, bend: 0.02, bendSegments: 4 }), (q) => { const k = 0.0035 * (kit.noise(q.x * 60, q.y * 60, q.z * 60) - 0.5); q.y += k; q.z += k; }); return [kit.paint(g, { tone: 0.15, dirt: 0.25 })]; });
  const twine = bothFaces(kit, (dir) => { const n = 42, coil = Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / 7) * Math.PI * 2, t = i / n, back = Math.min(1, t * 1.6); return [dir(gx - 0.02 - 0.1 * t), gy + 0.04 - 0.014 * t + Math.sin(a) * 0.0195, 0.052 + 0.008 * back + Math.cos(a) * 0.0195]; }), [ex, ey, ez] = coil[n]!; return [kit.tube(coil, 0.0022, { radial: 5 }), kit.tube([[ex, ey, ez], [ex + 0.003, ey - 0.05, ez + 0.004], [ex - 0.004, ey - 0.085, ez - 0.002]], 0.0018, { radial: 5 })]; });
  const plate: V2[] = [[-0.021, -0.17], [0.021, -0.17], [0.021, 0.12], [0.013, 0.15], [0, 0.185], [-0.013, 0.15], [-0.021, 0.12]];
  const brass = bothFaces(kit, (dir) => [kit.place(kit.extrude(plate, { depth: 0.005, bevel: 0.0015, segments: 1, rim: 0 }), { at: [dir(gx), gy, -0.0005] }), kit.place(kit.lathe([[0, 0], [0.011, 0], [0.011, 0.004], [0.005, 0.004], [0, 0.001]], { segments: 14, bevel: 0 }), { at: [dir(gx), gy - 0.07, 0.005], rotate: [90, 0, 0] }), kit.tube(path(dir).slice(0, 2), 0.01, { radial: 9 })]);
  return { papier: felt, stoff: twine, messing: brass.map((g) => kit.paint(g, { wear: 0.6, dirt: 0.25 })) };
}

export function leaf(kit: Kit): Goods {
  const pads = padding(kit), cloth = () => { const g = pads.cloth.clone(); g.userData = { painted: true }; return own(kit.place(g, { at: [0, 0, -FRAME + 0.004] })); };
  const nails = around(0.052), core = own(kit.paint(kit.place(kit.bevelBox(2 * X - 0.004, TOP - LOW - 0.004, FRONT - BACK - 2 * FRAME, { bevel: 0 }), { at: [0, (TOP + LOW) / 2, (FRONT + BACK) / 2] }), { tone: -0.4 }));
  const hinges = BANDS.flatMap((y) => [knuckle(kit, 1, y, 0.13), kit.place(kit.extrude([[-X, y - 0.055], [-X + 0.075, y - 0.03], [-X + 0.095, y], [-X + 0.075, y + 0.03], [-X, y + 0.055]], { depth: 0.004, bevel: 0.0012, segments: 1, rim: 0 }), { at: [0, 0, FRONT] })]);
  // Filz unter dem Blatt und an der Schlagkante: Hier zieht es nicht, und es hört auch keiner etwas
  const sweep = bothFaces(kit, () => [own(kit.paint(kit.place(kit.refine(kit.bevelBox(2 * X - 0.02, 0.05, 0.008, { bevel: 0.002, segments: 1 }), 0.1), { at: [0, LOW + 0.012, 0.002] }), { tone: 0.75 }))]);
  const kick = bothFaces(kit, () => [kit.place(kit.refine(kit.extrude(kit.rect(2 * X - 0.1, 0.1, 0.012), { depth: 0.003, bevel: 0.001, segments: 1, rim: 0 }), 0.12), { at: [0, 0.145, -0.0005] })]);
  const goods = handle(kit);
  return {
    ...goods, "holz-dunkel": [core, ...bothFaces(kit, () => frame(kit))], samt: bothFaces(kit, () => [cloth()]), stoff: [...goods.stoff!, ...sweep],
    messing: [...goods.messing!, ...bothFaces(kit, () => [kit.paint(heads(kit, nails, -0.001, 0.0092), { wear: 0.45, dirt: 0.2 }), heads(kit, pads.buttons, -FRAME + 0.006, 0.011)]), ...hinges, ...kick],
  };
}
