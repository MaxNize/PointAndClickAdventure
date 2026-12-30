// Tür zur Treppe an der linken Wand: Bohlen in einer vorgesetzten Laibung aus Ziegeln, davor ein Balken als Riegel. Unten fehlen drei
// Zentimeter, dort scheint kalt das Licht der Treppe durch. Ursprung: Mitte der Schwelle, die Wand liegt bei x = −0,3, Blick nach +X.
import { BufferAttribute, type BufferGeometry } from "three";
import { handled } from "../kit/doorframe.ts";
import { heads, own } from "../kit/doorway.ts";
import { cast } from "../kit/fittings.ts";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { BRICK, brickLeft } from "../werkstatt-huelle/masonry.ts";

// Gebaut vor der Wand bei z = 0 mit Blick nach +Z, erst am Ende gedreht. HALF und TOP begrenzen die Öffnung, LEAF ist die Vorderseite der Bohlen.
const WALL = -0.3, HALF = 0.5, TOP = 2.06, LEAF = 0.15, OUT = 0.3, POST = 0.25, GRIP: V2 = [0.36, 1.02];
/** Luft unter der Tür */
const GAP = 0.03;
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const BAR = { y: 1.3, high: 0.1 } as const;

/** Zwei Pfosten, jeder zweite Stein springt außen ein */
function posts(kit: Kit): BufferGeometry[] {
  const random = kit.rng("versteck-laibung"), rows = 26, h = TOP / rows, out: BufferGeometry[] = [];
  const stone = (x1: number, i: number, side: number) => {
    const y = i * h;
    const g = kit.place(kit.bevelBox(x1 - 0.009, h - 0.009, OUT, { bevel: 0.007, segments: 1, rim: 0 }), { at: [side * (HALF + x1 / 2), y + h / 2, OUT / 2 - random() * 0.01] });
    // Jeder Stein liegt im Muster des Materials ganz in einem Ziegel, sonst malte es Fugen quer über ihn.
    const row = i * 2 + (side + 1) / 2, p = g.attributes.position!, uv = new Float32Array(p.count * 2);
    for (let k = 0; k < p.count; k++) uv.set([brickLeft(row, 0) + BRICK.w * (0.12 + 0.76 * clamp((Math.abs(p.getX(k)) - HALF + OUT - p.getZ(k)) / (x1 + OUT))), BRICK.h * (row + 0.22 + 0.56 * clamp((p.getY(k) - y) / h))], k * 2);
    g.setAttribute("uv", new BufferAttribute(uv, 2));
    out.push(own(kit.paint(g, { tone: -0.35 + (random() - 0.5) * 0.4 - (y < 0.3 ? 0.35 : 0), dirt: 0.35, wear: 0.12 })));
  };
  for (const side of [-1, 1]) for (let i = 0; i < rows; i++) stone(POST - (i % 2) * 0.05, i, side);
  return out;
}
/** Fünf Bohlen, zwei Querhölzer und eine Strebe */
function leaf(kit: Kit): BufferGeometry[] {
  const n = 5, w = (HALF * 2 - 0.02) / n, random = kit.rng("versteck-bohlen"), high = TOP - GAP - 0.012;
  const planks = Array.from({ length: n }, (_, i) => handled(kit, kit.place(kit.refine(kit.bevelBox(w - 0.005, high, 0.036, { bevel: 0.006, segments: 1, rim: 0 }), 0.42), { at: [-HALF + 0.01 + w * (i + 0.5), GAP + high / 2, LEAF - 0.018] }), -0.25 + random() * 0.35, GRIP, 0.6));
  const batten = (at: V3, long: number, turn = 0) => handled(kit, kit.place(kit.refine(kit.bevelBox(long, 0.13, 0.03, { bevel: 0.007, segments: 1, rim: 0 }), 0.42), { at, rotate: [0, 0, turn] }), -0.1, GRIP);
  return [...planks, batten([0, 0.34, LEAF + 0.015], 0.92), batten([0, 1.76, LEAF + 0.015], 0.92), batten([0, 0.82, LEAF + 0.013], 1.02, 38)];
}
/** Sturz: ein alter Balken, der auf beiden Pfosten liegt */
const lintel = (kit: Kit): BufferGeometry => own(kit.paint(kit.place(kit.refine(kit.bevelBox((HALF + POST) * 2 + 0.16, 0.22, OUT + 0.03, { bevel: 0.016, segments: 1, rim: 0 }), 0.25), { at: [0, TOP + 0.112, (OUT + 0.03) / 2] }), { tone: -0.3, dirt: 0.45, wear: 0.2 }));
/** Riegelbalken in zwei Haken, dazu Bänder und Nägel */
function iron(kit: Kit): BufferGeometry[] {
  const z = LEAF + 0.032, hook = (x: number): BufferGeometry => kit.tube([[x, BAR.y + 0.07, z - 0.03], [x, BAR.y - 0.06, z - 0.026], [x, BAR.y - 0.066, z + 0.07], [x, BAR.y + 0.03, z + 0.076]], 0.011, { radial: 7, bend: 0.02 });
  const band = (y: number): BufferGeometry => kit.place(kit.bevelBox(0.62, 0.045, 0.007, { bevel: 0.002, segments: 1, rim: 0 }), { at: [-HALF + 0.33, y, z + 0.001] });
  const ring = kit.place(kit.tube(kit.circle(0.045, 20).map(([x, y]): V3 => [x, y, 0]), 0.0065, { closed: true, radial: 7 }), { at: [GRIP[0], GRIP[1] - 0.03, LEAF + 0.014], rotate: [-10, 0, 0] });
  const nails = [0.34, 1.76].flatMap((y) => [-0.4, -0.2, 0, 0.12].map((x): V2 => [x, y]));
  return [hook(-0.36), hook(0.3), band(0.34), band(1.76), ring, heads(kit, nails, z + 0.004, 0.009)];
}
const bar = (kit: Kit): BufferGeometry => own(kit.paintWear(kit.paint(kit.place(kit.refine(kit.bevelBox(0.9, BAR.high, 0.06, { bevel: 0.01, segments: 1, rim: 0 }), 0.2), { at: [-0.02, BAR.y - 0.004, LEAF + 0.068] }), { tone: 0.1 }), { amount: 0.6, dirt: 0.4, radius: 0.012 }));

export default defineAsset({
  id: "druckerei-tuer",
  budget: { triangles: 14000, size: [0.33, 2.3, 1.66], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.03, wall: false, ground: true });
    const turned = (g: BufferGeometry): BufferGeometry => kit.place(g, { rotate: [0, 90, 0], at: [WALL, 0, 0] });
    const mesh = (list: BufferGeometry[], name: Parameters<Kit["mesh"]>[1]) => kit.mesh(own(kit.merge(list.map(turned))), name);
    const dark = own(kit.paint(kit.place(kit.bevelBox(HALF * 2, TOP, 0.01, { bevel: 0, rim: 0 }), { at: [0, TOP / 2 + GAP, LEAF - 0.05] }), { tone: -1, dirt: 0.6 }));
    const gap = kit.mesh(turned(kit.place(kit.bevelBox(HALF * 2 - 0.02, GAP - 0.004, 0.004, { bevel: 0, rim: 0 }), { at: [0, GAP / 2, LEAF - 0.004] })), "leuchten-kupfer", { castShadow: false });
    gap.userData.glow = 0.14;
    return kit.group(
      kit.mesh(Object.assign(own(kit.merge(posts(kit).map(turned))), { userData: { painted: true, uv: "wall" } }), "ziegel"), mesh([lintel(kit), dark], "holz-dunkel"), mesh([...leaf(kit), bar(kit)], "holz"), mesh(iron(kit).map((g) => cast(g, { wear: 0.6, dirt: 0.4 })), "gusseisen"), kit.part("spalt", gap),
      kit.hotspot("hotspot-tuer", kit.place(kit.bevelBox(0.12, 2.3, 1.1, { bevel: 0 }), { at: [0, 1.15, 0] })),
    );
  },
});
