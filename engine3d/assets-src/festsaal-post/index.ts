// Posttisch vor der Bühne: In Woche 6 liegen nasse Briefe und Päckchen darauf, davor lehnt die Posttasche (`part:post`). Rechts bleibt ein Platz
// frei, um einen Brief auszubreiten. Ursprung: Mitte des Tischs auf dem Boden.
import type { BufferGeometry } from "three";
import { satchel } from "../kit/deskThings.ts";
import { visible } from "../kit/hidden.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { damp, puddle } from "../lehrgang-bank/kleidung.ts";

const W = 2.2, D = 0.66, TOP = 0.82;
const own = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true } });
const upper = (g: BufferGeometry): BufferGeometry => Object.assign(visible(g, (_, n) => n[1] > -0.7), { userData: { ...g.userData } });
const wood = (kit: Kit, size: V3, at: V3, tone: number, along: "x" | "y" | "z", fine = 0.3) => kit.place(kit.paintWear(kit.paint(upper(kit.refine(kit.uv(kit.bevelBox(...size, { bevel: 0.007, segments: 1, rim: 0 }), "grain", { along, offset: [at[0] * 3, at[2] * 5 + at[1]] }), fine)), { tone }), { amount: 0.75, dirt: 0.4, radius: 0.012 }), { at });

function table(kit: Kit): BufferGeometry[] {
  const out = [-1, 0, 1].map((i) => wood(kit, [W, 0.042, D / 3 - 0.004], [0, TOP - 0.021, i * (D / 3)], [-0.3, -0.05, -0.2][i + 1]!, "x", 0.24));
  for (const x of [-1, 1]) for (const z of [-1, 1]) out.push(kit.place(kit.paint(kit.lathe([[0.03, 0], [0.036, 0.02], [0.028, 0.06], [0.034, 0.2], [0.042, 0.42], [0.032, 0.52], [0.042, 0.56], [0.042, 0.68]], { segments: 14, bevel: 0, along: "y" }), { tone: -0.25 }), { at: [x * (W / 2 - 0.13), 0, z * (D / 2 - 0.09)] }));
  for (const z of [-1, 1]) out.push(wood(kit, [W - 0.2, 0.1, 0.024], [0, TOP - 0.095, z * (D / 2 - 0.07)], -0.35, "x"));
  for (const x of [-1, 1]) out.push(wood(kit, [0.024, 0.1, D - 0.18], [x * (W / 2 - 0.11), TOP - 0.095, 0], -0.35, "z"), wood(kit, [0.04, 0.05, D - 0.2], [x * (W / 2 - 0.13), 0.14, 0], -0.2, "z"));
  return [...out, wood(kit, [W - 0.3, 0.05, 0.04], [0, 0.14, 0], -0.2, "x")].map((g) => own(kit.paint(g, { tone: -0.6, dirt: 0.5, where: ([, y]) => Math.max(0, 1 - y / 0.15) })));
}
type Bits = { card: BufferGeometry[]; paper: BufferGeometry[]; ink: BufferGeometry[]; string: BufferGeometry[]; seal: BufferGeometry[] };
/** Päckchen in Packpapier mit Schnur. Unten hat es sich vollgesogen. */
function parcel(kit: Kit, into: Bits, [w, h, d]: V3, at: V3, turn: number, tone: number): void {
  const set = (g: BufferGeometry) => kit.place(g, { at, rotate: [0, turn, 0] }), seed = w * 90 + at[0] * 7;
  const body = kit.deform(kit.refine(kit.place(kit.bevelBox(w, h, d, { bevel: 0.008, segments: 1, rim: 0 }), { at: [0, h / 2, 0] }), 0.075), (p) => { p.x += 0.006 * (kit.noise(p.y * 16, p.z * 16, seed) - 0.5); p.y -= 0.006 * Math.max(0, 1 - Math.hypot(p.x / w, p.z / d) * 2) * (p.y > h * 0.6 ? 1 : 0); });
  into.card.push(set(own(kit.paint(kit.paint(body, { tone }), { tone: -0.7, dirt: 0.5, where: ([x, y, z]) => Math.max(0, 0.75 - y / (h * (0.4 + 0.5 * kit.noise(x * 13, z * 13, seed)))) }))));
  const loop = (a: V3[]) => into.string.push(set(kit.paint(kit.tube(a, 0.0026, { closed: true, radial: 4, bend: 0.004 }), { tone: 0.5 }))), e = 0.002;
  loop([[w * 0.08, -e, -d / 2 - e], [w * 0.08, h + e, -d / 2 - e], [w * 0.08, h + e, d / 2 + e], [w * 0.08, -e, d / 2 + e]]); loop([[-w / 2 - e, -e, d * 0.05], [-w / 2 - e, h + e, d * 0.05], [w / 2 + e, h + e, d * 0.05], [w / 2 + e, -e, d * 0.05]]);
  into.string.push(...[-1, 1].map((s) => set(kit.paint(kit.tube([[w * 0.08, h + 0.004, d * 0.05], [w * 0.08 + s * 0.02, h + 0.017, d * 0.05 + 0.012], [w * 0.08 + s * 0.034, h + 0.006, d * 0.05 + 0.006]], 0.0022, { radial: 4, bend: 0.01 }), { tone: 0.5 }))));
  into.paper.push(set(kit.place(own(kit.paint(kit.bevelBox(w * 0.36, h * 0.42, 0.001, { bevel: 0 }), { tone: 0.5 })), { at: [-w * 0.2, h * 0.5, d / 2 + 0.0015] })));
  into.ink.push(...[0, 1].map((i) => set(kit.place(kit.bevelBox(w * (0.26 - i * 0.07), 0.0022, 0.0006, { bevel: 0 }), { at: [-w * 0.2 - i * w * 0.03, h * (0.56 - i * 0.1), d / 2 + 0.0025] }))));
}
/** Brief: leicht gewellt vom Regen, entweder mit Anschrift oder mit Siegel nach oben */
function letter(kit: Kit, into: Bits, at: V3, turn: number, face: boolean, tone: number): void {
  const w = 0.2, d = 0.13, wave = (x: number, z: number) => 0.009 * kit.noise(x * 13 + at[0] * 9, z * 13, at[2] * 9) + 0.0015, set = (g: BufferGeometry) => kit.place(kit.deform(g, (p) => { p.y += wave(p.x, p.z); }), { at, rotate: [0, turn, 0] });
  into.paper.push(set(own(kit.paint(kit.paint(kit.refine(kit.bevelBox(w, 0.004, d, { bevel: 0.001, segments: 1, rim: 0 }), 0.055), { tone }), { tone: -0.5, dirt: 0.5, where: ([x, , z]) => Math.max(0, kit.noise(x * 17 + at[0], z * 17, 6) - 0.52) * 3 }))));
  const flat = (a: V2, b: V2, thick: number) => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]); return kit.place(kit.refine(kit.bevelBox(long, 0.0006, thick, { bevel: 0 }), 0.06), { at: [(a[0] + b[0]) / 2, 0.0026, (a[1] + b[1]) / 2], rotate: [0, (-Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, 0] }); };
  if (face) into.ink.push(...[0, 1, 2].map((i) => set(flat([-0.03, 0.005 + i * 0.016], [0.06 - i * 0.017, 0.005 + i * 0.016], 0.0024))));
  else { into.ink.push(set(flat([-w / 2, -d / 2], [0, 0.012], 0.0012)), set(flat([w / 2, -d / 2], [0, 0.012], 0.0012))); into.seal.push(set(kit.place(kit.lathe([[0, 0.006], [0.009, 0.006], [0.011, 0.004], [0.015, 0.005], [0.016, 0]], { segments: 14, bevel: 0 }), { at: [0, 0.002, 0.01] }))); }
}
function mail(kit: Kit): Bits {
  const into: Bits = { card: [], paper: [], ink: [], string: [], seal: [] }, y = TOP;
  parcel(kit, into, [0.42, 0.2, 0.3], [-0.78, y, -0.03], 8, 0.05); parcel(kit, into, [0.3, 0.16, 0.24], [-0.35, y, -0.12], -12, 0.35); parcel(kit, into, [0.24, 0.13, 0.2], [-0.78, y + 0.2, -0.02], 24, 0.5); parcel(kit, into, [0.17, 0.09, 0.13], [-0.33, y + 0.158, -0.12], 20, -0.25);
  for (const [x, z, turn, face, tone, lift] of [[0.12, 0.1, 10, 1, 0.6, 0], [0.17, 0.05, -18, 0, 0.35, 0.007], [0.13, -0.16, -36, 0, 0.7, 0], [0.4, -0.14, 5, 1, 0.45, 0], [0.42, -0.12, 28, 1, 0.65, 0.007], [0.93, -0.12, 24, 0, 0.55, 0], [-0.1, 0.2, -7, 1, 0.4, 0]] as const) letter(kit, into, [x, y + 0.002 + lift, z], turn, Boolean(face), tone);
  return into;
}

export default defineAsset({
  id: "festsaal-post",
  budget: { triangles: 25000, size: [2.2, 1.17, 1.28], tolerance: 0.15 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.08, wall: false });
    const { card, paper, ink, string, seal } = mail(kit), flat = { castShadow: false }, bag = satchel(kit, -0.1), lean = (g: BufferGeometry) => kit.place(kit.place(g, { rotate: [-9, 0, 0] }), { at: [0.72, 0.012, D / 2 + 0.1], rotate: [0, -14, 0] });
    const wet: readonly [V3, number, number][] = [[[0.02, TOP + 0.001, 0.19], 0.12, 3], [[0.62, 0.002, 0.6], 0.24, 8]];
    return kit.group(
      kit.mesh(own(kit.merge(table(kit))), "holz-dunkel"),
      kit.part("post", kit.mesh(own(kit.merge(card)), "pappe"), kit.mesh(own(kit.merge(paper, string)), "papier"), kit.mesh(kit.merge(ink), "tafel", flat), kit.mesh(kit.merge(seal), "wachs", flat),
        kit.mesh(own(kit.merge(bag.leder!.map(lean))), "leder"), kit.mesh(kit.merge(bag.messing!.map(lean)), "messing", flat),
        kit.mesh(kit.merge(wet.map(([at, r, i]) => damp(kit, at, r * 1.2, i))), "putz", flat), kit.mesh(kit.merge(wet.map(([[x, y, z], r, i]) => puddle(kit, [x, y + 0.002, z], r, i))), "stahl-blank", flat)),
      kit.hotspot("hotspot-post", kit.place(kit.bevelBox(W, 0.42, D, { bevel: 0 }), { at: [0, 0.9, 0] })),
    );
  },
});
