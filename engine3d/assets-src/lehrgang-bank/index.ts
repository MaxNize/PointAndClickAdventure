// Bank im Lehrgang mit Hakenleiste darüber. Was daran hängt, wechselt mit der Jahreszeit (`world3d/lehrgang/moebel.json`).
// Ursprung: Mitte der Bank auf dem Boden. Die Wand liegt `WALL` hinter ihr.
import type { BufferGeometry } from "three";
import { cast, studs } from "../kit/fittings.ts";
import { visible } from "../kit/hidden.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { cap, cloak, damp, puddle, scarf } from "./kleidung.ts";

/** Sitzhöhe für Figuren, die hier einmal sitzen */
export const SEAT = 0.44;
export const WALL = -0.275;
/** Die Pfütze auf dem Boden liegt vor der Bank, sonst sähe sie niemand */
const HOOKS = [-0.72, -0.48, -0.24, 0, 0.24, 0.48, 0.72], RAIL = 1.7, HANG: V3 = [0, RAIL - 0.03, WALL + 0.055], DRIP: V3 = [0.02, 0, 0.215];
const beam = (kit: Kit, [w, h, d]: V3, at: V3, tone: number, along: "x" | "y" | "z", rotate?: V3): BufferGeometry => kit.paint(kit.uv(kit.place(kit.bevelBox(w, h, d, { bevel: 0.007, segments: 1, rim: 0 }), { at, rotate }), "grain", { along, offset: [at[0] * 3.1, at[2] * 7] }), { tone });

/** Unterseiten und was an der Wand liegt, sieht keine Kamera. Jede Ecke weniger spart ihren Lichtwert in jeder Schicht. */
const seen = (g: BufferGeometry): BufferGeometry => Object.assign(visible(g, ([, y, z], n) => n[1] > (y < RAIL ? -0.7 : -2) && !(n[2] < -0.7 && z < WALL + 0.03)), { userData: { ...g.userData } });
function bench(kit: Kit): BufferGeometry[] {
  const seat = [-0.102, 0.102].map((z, i) => {
    const g = kit.deform(kit.refine(kit.uv(kit.bevelBox(1.8, 0.045, 0.198, { bevel: 0.009, segments: 2, rim: 0.02 }), "grain", { along: "x", offset: [i * 2.2, i] }), 0.09), (p) => { if (p.y > 0) p.y -= 0.007 * [-0.5, 0.02, 0.55].reduce((s, x) => s + Math.exp(-(((p.x - x) / 0.17) ** 2)), 0) * (0.6 + 0.4 * kit.noise(p.x * 6, p.z * 20, i)); });
    kit.paint(kit.paintWear(g, { amount: 0.8, dirt: 0.4, radius: 0.012 }), { tone: -0.1 - i * 0.18 });
    return kit.place(kit.paint(g, { tone: 0.45, wear: 0.4, where: ([x, y]) => (y > 0 ? [-0.5, 0.02, 0.55].reduce((s, c) => s + Math.exp(-(((x - c) / 0.2) ** 2)), 0) * 0.8 : 0) }), { at: [0, SEAT - 0.0225, z] });
  });
  const legs = [-0.7, 0.7].flatMap((x) => [
    kit.paint(kit.uv(kit.place(kit.extrude([[-0.17, 0], [-0.09, 0], [-0.05, 0.07], [0.05, 0.07], [0.09, 0], [0.17, 0], [0.15, 0.06], [0.125, 0.2], [0.15, 0.34], [0.17, 0.396], [-0.17, 0.396], [-0.15, 0.34], [-0.125, 0.2], [-0.15, 0.06]], { depth: 0.05, bevel: 0.006, segments: 1, rim: 0, center: true }), { at: [x, 0, 0], rotate: [0, 90, 0] }), "grain", { along: "y" }), { tone: -0.3, dirt: 0.4 }),
    beam(kit, [0.03, 0.05, 0.03], [x + Math.sign(x) * 0.045, 0.2, 0], 0.1, "y"),
  ]);
  return [...seat, ...legs, beam(kit, [1.5, 0.07, 0.03], [0, 0.2, 0], -0.25, "x"), beam(kit, [1.56, 0.06, 0.02], [0, 0.365, 0.15], -0.2, "x")];
}
function rail(kit: Kit): { wood: BufferGeometry[]; iron: BufferGeometry } {
  const hook = (x: number) => [
    kit.tube([[x, RAIL + 0.028, WALL + 0.026], [x, RAIL + 0.03, WALL + 0.075], [x, RAIL + 0.055, WALL + 0.088]], 0.0055, { radial: 7, bend: 0.014 }), kit.tube([[x, RAIL - 0.012, WALL + 0.026], [x, RAIL - 0.035, WALL + 0.05], [x, RAIL - 0.02, WALL + 0.07], [x, RAIL + 0.002, WALL + 0.072]], 0.005, { radial: 7, bend: 0.012 }),
    kit.place(kit.bevelBox(0.02, 0.07, 0.005, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [x, RAIL + 0.005, WALL + 0.028] }), studs([[[x, RAIL + 0.03, WALL + 0.03], [0, 0, 1]], [[x, RAIL - 0.02, WALL + 0.03], [0, 0, 1]]], 0.0045),
  ];
  return { wood: [beam(kit, [1.66, 0.105, 0.026], [0, RAIL, WALL + 0.013], -0.15, "x"), beam(kit, [1.72, 0.022, 0.1], [0, RAIL + 0.064, WALL + 0.05], 0, "x")], iron: kit.merge(HOOKS.flatMap(hook)) };
}
export default defineAsset({
  id: "lehrgang-bank",
  budget: { triangles: 52000, size: [1.8, 1.79, 0.7], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.16, growth: 0.1, wall: false });
    const { wood, iron } = rail(kit), at = (i: number, dy = 0): V3 => [HOOKS[i], RAIL - 0.03 + dy, WALL + 0.05], stuff = (list: BufferGeometry[], material: "stoff" | "samt" | "leder" | "papier" = "stoff") => kit.mesh(Object.assign(kit.merge(list), { userData: { painted: true } }), material);
    const drop = kit.lathe([[0, -0.014], [0.007, -0.008], [0.008, 0], [0.003, 0.013], [0, 0.022]], { segments: 7, bevel: 0 });
    return kit.group(
      kit.mesh(seen(kit.merge(bench(kit))), "holz"), kit.pivot("hakenleiste", [0, 0, 0], kit.mesh(seen(kit.merge(wood)), "holz-dunkel"), kit.mesh(cast(seen(iron), { wear: 0.6 }), "gusseisen")),
      kit.part("muetzen", stuff([...cap(kit, at(1, -0.055), -14, -0.35, 1), ...cap(kit, at(5, -0.055), 17, -0.7, 5)], "papier"), stuff(cap(kit, at(2, -0.055), 11, 0.7, 3), "samt"), stuff(cap(kit, at(6, -0.055), -9, 0.9, 7), "leder")),
      kit.part("umhang", stuff(cloak(HANG, 0.98)), kit.mesh(kit.merge([damp(kit, [0.06, SEAT - 0.005, -0.05], 0.15, 3), damp(kit, [DRIP[0], 0.001, DRIP[2]], 0.25, 8)]), "putz", { castShadow: false }),
        kit.mesh(kit.merge([puddle(kit, [0.06, SEAT - 0.003, -0.05], 0.11, 3), puddle(kit, [DRIP[0], 0.004, DRIP[2]], 0.2, 8)]), "stahl-blank", { castShadow: false }), kit.pivot("tropfen", [DRIP[0], SEAT - 0.02, DRIP[2]], kit.mesh(drop, "glas-alt", { castShadow: false }))),
      kit.part("schals",
        stuff([...scarf(kit, at(0), [0.62, 0.48], 1, (t) => (Math.floor(t / 0.07) % 2 ? 0.45 : -0.75)), ...scarf(kit, at(4), [0.44, 0.66], 4, () => -0.4)], "papier"),
        stuff([...scarf(kit, at(2), [0.7, 0.55], 2, (t) => (t > 0.38 && Math.floor(t / 0.035) % 2 ? 0.9 : 0)), ...scarf(kit, at(5), [0.5, 0.6], 6, (t) => (Math.floor(t / 0.11) % 2 ? 0.5 : -0.3))], "samt")),
      kit.hotspot("hotspot-bank", kit.place(kit.bevelBox(1.8, 0.46, 0.41, { bevel: 0 }), { at: [0, 0.23, 0] })),
    );
  },
});
