// Unter dem Bauch: Kielbalken, drei Querträger mit Blattfedern, auf denen der Rumpf sitzt, und die Welle, die alle sechs Hüften antreibt.
import type { BufferGeometry, Object3D } from "three";
import { cast, flange, nuts } from "../kit/fittings.ts";
import type { Kit, V3 } from "../kit/index.ts";
import { span } from "./flaechen.ts";
import { belly, LEGS, PIVOT } from "./masse.ts";

const ROWS = [LEGS.l1, LEGS.l2, LEGS.l3].map((l) => ({ z: l.hip[2], x: l.hip[0], y: l.hip[1] + PIVOT }));
/** Höhe der Welle, knapp unter dem Bauch in der Mitte */
const SHAFT = 0.985;

/** Querträger als gebogener Kastenträger, außen das Auge für die Hüfte */
function beam(kit: Kit, { z, x, y }: (typeof ROWS)[number]): BufferGeometry[] {
  const low = Math.min(1.045, belly(z) - 0.03), path: V3[] = [[-x + 0.02, y - 0.02, z], [-x * 0.72, low + 0.03, z], [-0.3, low - 0.01, z], [0.3, low - 0.01, z], [x * 0.72, low + 0.03, z], [x - 0.02, y - 0.02, z]];
  const eyes = [x, -x].flatMap((side) => [0.075, -0.1].map((h) => kit.place(kit.lathe([[0.044, -0.022], [0.066, -0.022], [0.07, -0.016], [0.07, 0.016], [0.066, 0.022], [0.044, 0.022]], { segments: 18, bevel: 0 }), { at: [side, y + h, z] })));
  const webs = [1, -1].map((s) => kit.place(kit.extrude([[-0.02, -0.11], [0.05, -0.115], [0.05, 0.09], [-0.02, 0.09], [-0.16, -0.02], [-0.16, -0.07]], { depth: 0.03, bevel: 0.004, segments: 1, center: true }), { at: [s * (x - 0.085), y, z], rotate: [0, s > 0 ? 0 : 180, 0] }));
  return [kit.tube(path, 0.03, { bend: 0.14, profile: kit.rect(0.085, 0.05, 0.008), normal: [0, 0, 1] }), ...eyes, ...webs];
}

/** Blattfeder zwischen Träger und Planken, je Seite eine */
const leaves = (kit: Kit, z: number, x: number): BufferGeometry[] => Array.from({ length: 4 }, (_, i) => {
  const half = 0.27 - i * 0.055, y = belly(z) - 0.012 - i * 0.0085;
  return kit.tube(span(-half, half, 6).map((w): V3 => [x, y + 0.045 * (w / 0.27) ** 2, z + w]), 0.01, { profile: kit.rect(0.05, 0.007, 0.002), normal: [0, 1, 0] });
});

/** Getriebekasten auf jedem Träger: gegossen, geteilt, verschraubt, mit Abtrieb nach beiden Seiten */
function gearbox(kit: Kit, z: number): { iron: BufferGeometry[]; brass: BufferGeometry[]; steel: BufferGeometry[]; leather: BufferGeometry[] } {
  const row = ROWS.find((r) => r.z === z)!, body = kit.place(kit.lathe([[0, -0.085], [0.05, -0.08], [0.088, -0.05], [0.1, -0.012], [0.112, -0.01], [0.112, 0.01], [0.1, 0.012], [0.088, 0.05], [0.05, 0.08], [0, 0.085]], { segments: 24 }), { at: [0, SHAFT, z], scale: [1.05, 0.95, 1.2] });
  const hood = kit.place(kit.lathe([[0, -0.1], [0.045, -0.098], [0.05, -0.085], [0.05, 0]], { segments: 22 }), { at: [0, SHAFT, z] });
  const arms = [1, -1].map((s) => ({ s, from: [s * 0.1, SHAFT + 0.005, z] as V3, to: [s * (row.x - 0.1), row.y - 0.1, z] as V3 }));
  const boot = arms.map(({ from, to }) => kit.tube(span(0, 1, 25).map((t): V3 => [from[0] + (to[0] - from[0]) * (0.02 + t * 0.27), from[1] + (to[1] - from[1]) * (0.02 + t * 0.27), z]), 0.04, { radial: 18, taper: (t: number) => (1 - 0.35 * t) * (1 + 0.13 * Math.cos(t * Math.PI * 14)) }));
  return {
    iron: [body, hood], leather: boot, steel: arms.map(({ from, to }) => kit.tube([from, to], 0.017, { radial: 12 })),
    brass: [nuts(kit.ring(0.106, 10, { axis: "y" }).map(([x, , w]): V3 => [x * 1.05, SHAFT - 0.011, z + w * 1.2]), 0.0085, [0, -1, 0]), kit.place(kit.lathe([[0, -0.014], [0.018, -0.012], [0.018, 0], [0, 0]], { segments: 12 }), { at: [0, SHAFT - 0.098, z] })],
  };
}

export function unterseite(kit: Kit): Object3D[] {
  const keel = kit.tube(span(-1.36, 1.36, 25).map((z): V3 => [0, belly(z) - 0.004, z]), 0.03, { profile: kit.rect(0.075, 0.05, 0.007), normal: [0, 1, 0] });
  const boxes = ROWS.map((r) => gearbox(kit, r.z)), joints = [0, 1].map(() => flange(0.026));
  const shaft = kit.tube([[0, SHAFT, -1.02], [0, SHAFT, 1.02]], 0.022, { radial: 16 }), couplings = joints.map((f, i) => ({ rings: kit.place(f.rings, { at: [0, SHAFT, i ? 0.51 : -0.51], rotate: [90, 0, 0] }), bolts: kit.place(f.bolts, { at: [0, SHAFT, i ? 0.51 : -0.51], rotate: [90, 0, 0] }) }));
  const pipes = [0.16, -0.16].flatMap((x) => [kit.tube([[x, belly(1.05) - 0.03, 1.08], [x, belly(0.6) - 0.018, 0.6], [x * 1.25, belly(0) - 0.016, 0], [x, belly(0.6) - 0.018, -0.6], [x, belly(1.05) - 0.03, -1.08]], 0.0095, { radial: 9, bend: 0.12 })]);
  const clips = span(-0.8, 0.8, 5).flatMap((z) => [0.165, -0.165].map((x) => kit.place(kit.bevelBox(0.05, 0.016, 0.02, { rim: 0, bevel: 0.002 }), { at: [x * (1.2 - 0.2 * Math.abs(z)), belly(z) - 0.02, z] })));
  const leaf = ROWS.flatMap((r) => [0.36, -0.36].flatMap((x) => leaves(kit, r.z, x)));
  return [
    kit.mesh(cast(kit.merge(...ROWS.flatMap((r) => beam(kit, r)), ...boxes.flatMap((b) => b.iron), ...couplings.map((c) => c.rings)), { wear: 0.65, dirt: 0.5 }), "gusseisen"),
    kit.mesh(kit.paint(keel, { dirt: 0.5 }), "holz-dunkel"), kit.mesh(kit.merge(shaft, ...leaf, ...boxes.flatMap((b) => b.steel)), "eisen-matt"),
    kit.mesh(kit.merge(...boxes.flatMap((b) => b.leather)), "leder"), kit.mesh(kit.merge(...boxes.flatMap((b) => b.brass), ...couplings.map((c) => c.bolts), ...pipes, ...clips), "messing"),
  ];
}
