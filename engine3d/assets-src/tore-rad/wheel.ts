// Das Rad: Bohlen in einem eisernen Reifen, sechs Speichen, in der Mitte das runde Fenster. Man muss sehen, dass es sich dreht: Ein Flickbrett,
// Reif nur auf der oberen Hälfte und acht Mondphasen aus Zinn wandern mit. Mitte im Ursprung, vorn ist +Z.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { OCULUS } from "../tore-huelle/plan.ts";
import { TEETH, WHEEL } from "./roll.ts";

const RAD = Math.PI / 180, R = WHEEL.r, HALF = (WHEEL.front - WHEEL.back) / 2;
/** Halbmesser von Nabe, Mondring und Innenkante des Reifens */
const HUB = 0.62, MOONS = [1.66, 1.94] as const, TYRE = 2.16;
/** Tiefen ab der Mitte: Bohlen, Speichen, Ringe */
const Z = { board: 0.005, spoke: 0.085, ring: 0.1 } as const;
const on = (r: number, deg: number): V2 => [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD)];
const arc = (r: number, from: number, to: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => on(r, from + ((to - from) * i) / n));
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Ring um die Achse, Vorder- und Rückseite bei z */
const ring = (kit: Kit, inner: number, outer: number, back: number, front: number, n: number, bevel = 0.008) => kit.place(kit.lathe([[inner, back], [outer, back], [outer, front], [inner, front]], { segments: n, bevel, bevelSegments: 1 }), { rotate: [90, 0, 0] });

/** Senkrechte Bohlen, jede ein wenig anders getönt und verschieden weit vorn. In der Mitte sparen sie das Fenster aus. */
function boards(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("bohlen"), out: BufferGeometry[] = [], high = (x: number) => Math.sqrt(Math.max(0, (TYRE + 0.03) ** 2 - x * x)), hole = (x: number) => (Math.abs(x) < HUB - 0.05 ? Math.sqrt((HUB - 0.05) ** 2 - x * x) : 0);
  for (let x = -TYRE; x < TYRE - 0.02;) {
    const w = Math.min(0.2 + 0.13 * roll(), TYRE - x), a = x + 0.006, b = x + w - 0.006, tone = -0.75 + 0.75 * roll(), front = Z.board + 0.014 * roll(), n = 5, xs = Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
    for (const s of Math.min(Math.abs(a), Math.abs(b)) < HUB - 0.05 ? [1, -1] : [0]) {
      const top = xs.map((q): V2 => [q, high(q)]), low = xs.map((q): V2 => [q, s ? hole(q) : -high(q)]), shape = [...low, ...top.reverse()];
      const g = kit.extrude(s < 0 ? shape.map(([q, v]): V2 => [q, -v]).reverse() : shape, { depth: front + 0.06, bevel: 0.007, segments: 1, rim: 0 });
      out.push(own(kit.paint(kit.uv(kit.refine(kit.place(g, { at: [0, 0, -0.06] }), 0.5), "grain", { along: "y", offset: [x * 3.1, x * 1.7] }), { tone, wear: 0.12, dirt: 0.25 * roll() })));
    }
    x += w;
  }
  return out;
}

/** Eine Speiche aus einem Balken, zum Rand hin schmaler, `deg` über +X */
function spoke(kit: Kit, deg: number, tone: number): BufferGeometry {
  const from = HUB - 0.04, to = MOONS[0] + 0.03, g = kit.extrude([[from, -0.15], [to, -0.105], [to, 0.105], [from, 0.15]], { depth: Z.spoke, bevel: 0.014, segments: 2, rim: 0 });
  return own(kit.paint(kit.uv(kit.place(g, { rotate: [0, 0, deg] }), "grain", { along: Math.abs(Math.sin(deg * RAD)) > 0.5 ? "y" : "x", offset: [deg, 0] }), { tone, wear: 0.2 }));
}
/** Eisen auf einer Speiche: zwei Bänder und ihre Nägel */
const straps = (kit: Kit, deg: number): BufferGeometry[] => [0.86, 1.36].flatMap((r) => { const [x, y] = on(r, deg), wide = 0.15 - ((r - HUB) * 0.045) / (MOONS[0] - HUB); return [kit.place(kit.bevelBox(0.075, 2 * wide + 0.03, 0.03, { bevel: 0.006, segments: 1, rim: 0 }), { at: [x, y, Z.spoke + 0.006], rotate: [0, 0, deg] }), kit.rivets([-0.09, 0, 0.09].map((q): V3 => [x - q * Math.sin(deg * RAD), y + q * Math.cos(deg * RAD), Z.spoke + 0.02]), { radius: 0.017, segments: 7 })]; });

// Matt wie Zinn: Blanker Stahl blitzte beim Rollen auf wie eine Lampe.
/** Mond der `i`-ten Phase: die beleuchtete Sichel über einer dunklen Scheibe. Rechts wächst er, wie das Licht im Tor. */
function moon(kit: Kit, i: number): BufferGeometry {
  const r = 0.098, share = i / 8, k = Math.cos(share * 2 * Math.PI), side = share <= 0.5 ? 1 : -1, n = 16;
  const limb = Array.from({ length: n + 1 }, (_, j): V2 => on(r, -90 + (180 * j) / n)), inner = [...limb].reverse().slice(1, -1).map(([x, y]): V2 => [x * k, y]);
  const shape = [...limb, ...inner].map(([x, y]): V2 => [side * x, y]);
  return kit.extrude(side > 0 ? shape : shape.reverse(), { depth: 0.016, bevel: 0.004, segments: 1, rim: 0 });
}
const phases = (kit: Kit) => Array.from({ length: 8 }, (_, i) => { const [x, y] = on((MOONS[0] + MOONS[1]) / 2, 112.5 - i * 45); return { at: [x, y, Z.ring] as V3, i }; }).map(({ at, i }) => ({ plate: kit.place(kit.lathe([[0, 0], [0.122, 0], [0.122, 0.012], [0, 0.012]], { segments: 26, bevel: 0.004, bevelSegments: 1 }), { at: [at[0], at[1], at[2] - 0.004], rotate: [90, 0, 0] }), moon: i ? [kit.place(moon(kit, i), { at: [at[0], at[1], at[2] + 0.007] })] : [] }));

/** Zähne auf der Vorderseite des Reifens, sie enden an seinem Rand. So bleibt der Umriss ein Kreis. */
const teeth = (kit: Kit) => Array.from({ length: TEETH }, (_, i) => { const deg = (360 * i) / TEETH, [x, y] = on(R - 0.05, deg); return kit.place(kit.bevelBox(0.09, 0.115, 0.045, { bevel: 0.007, segments: 1, rim: 0 }), { at: [x, y, HALF - 0.004], rotate: [0, 0, deg] }); });

/** Reif auf allem, was oben liegt, solange das Tor zu ist */
function frost(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("reif"), out: BufferGeometry[] = [];
  const cap = (r: number, from: number, to: number, z0: number, z1: number, thick: number) => { const n = Math.max(6, Math.round((to - from) / 4)), edge = arc(r, from, to, n), upper = edge.map(([x, y], i): V2 => { const t = i / n, h = 1 + (thick * Math.sin(Math.PI * t) ** 0.4 * (0.55 + 0.75 * roll())) / r; return [x * h, y * h]; }); out.push(kit.place(kit.extrude([...edge.reverse(), ...upper].reverse(), { depth: z1 - z0, bevel: 0.004, segments: 1, rim: 0 }), { at: [0, 0, z0] })); };
  cap(MOONS[1] - 0.004, 20, 84, 0.02, Z.ring + 0.004, 0.05); cap(MOONS[1] - 0.004, 88, 158, 0.02, Z.ring + 0.004, 0.056); cap(HUB + 0.02, 32, 150, 0.02, Z.ring + 0.03, 0.055);
  // Auf den Speichen liegt er an der Oberkante.
  for (const deg of [0, 60, 120, 180]) { const s = deg > 90 ? -1 : 1, n = 9, x0 = HUB + 0.1, x1 = MOONS[0] - 0.02, base = Array.from({ length: n }, (_, i): V2 => { const q = x0 + ((x1 - x0) * i) / (n - 1); return [q, s * (0.15 - ((q - HUB) * 0.045) / (MOONS[0] - HUB) - 0.004)]; }), top = base.map(([q, v], i): V2 => [q, v + s * (i % (n - 1) ? 0.02 + 0.036 * roll() : 0.002)]), shape = s > 0 ? [...base, ...top.reverse()] : [...top, ...base.reverse()]; out.push(kit.place(kit.extrude(shape, { depth: Z.spoke, bevel: 0.003, segments: 1, rim: 0 }), { rotate: [0, 0, deg] })); }
  return out;
}

/** Das Flickbrett: ein helles Brett quer über einem Riss, mit ungleichen Nägeln */
function patch(kit: Kit): [BufferGeometry, BufferGeometry] {
  const at: V3 = [0.99, 0.56, Z.board + 0.035], turn = 24;
  return [own(kit.paint(kit.uv(kit.place(kit.bevelBox(0.62, 0.2, 0.04, { bevel: 0.008, segments: 1, rim: 0 }), { at, rotate: [0, 0, turn] }), "grain", { along: "x" }), { tone: 1, wear: 0.4 })), kit.rivets([[-0.26, 0.06], [-0.25, -0.06], [0.25, 0.07], [0.27, -0.05], [0.02, 0.01]].map(([x, y]): V3 => { const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD); return [at[0] + x * c - y * s, at[1] + x * s + y * c, at[2] + 0.018]; }), { radius: 0.016, segments: 7 })];
}

export function wheel(kit: Kit): Object3D {
  const spokes = [0, 60, 120, 180, 240, 300], moons = phases(kit), [plank, nails] = patch(kit), iron = [
    ring(kit, TYRE, R, -HALF, HALF - 0.02, 144), ring(kit, OCULUS, HUB, -0.07, Z.ring + 0.02, 56, 0.012), ring(kit, OCULUS + 0.05, OCULUS + 0.1, Z.ring, Z.ring + 0.045, 48),
    ring(kit, MOONS[0], MOONS[1], -0.02, Z.ring, 96), ring(kit, MOONS[0] - 0.012, MOONS[0] + 0.022, 0, Z.ring + 0.02, 96), ring(kit, MOONS[1] - 0.022, MOONS[1] + 0.012, 0, Z.ring + 0.02, 96), ...teeth(kit), ...spokes.flatMap((deg) => straps(kit, deg)), nails, ...moons.map((m) => m.plate),
    kit.rivets(Array.from({ length: 36 }, (_, i): V3 => [...on(TYRE + 0.045, i * 10 + 5), HALF - 0.022]), { radius: 0.022, segments: 7 }), kit.rivets(Array.from({ length: 24 }, (_, i): V3 => [...on(HUB - 0.05, i * 15), Z.ring + 0.018]), { radius: 0.017, segments: 7 }),
  ];
  // Sprossen im Fenster: ein Stern aus sechs Strahlen um einen kleinen Ring, eine davon doppelt so breit
  iron.push(ring(kit, 0.13, 0.165, -0.02, 0.02, 32, 0.005), ...spokes.map((deg, i) => { const [x, y] = on((0.16 + OCULUS) / 2, deg + 30); return kit.place(kit.bevelBox(OCULUS - 0.14, i === 1 ? 0.05 : 0.026, 0.036, { bevel: 0.005, segments: 1, rim: 0 }), { at: [x, y, 0], rotate: [0, 0, deg + 30] }); }));
  const back = own(kit.paint(ring(kit, HUB - 0.1, TYRE + 0.05, -0.1, -0.05, 96), { tone: -1, dirt: 0.6 }));
  const body = kit.group(kit.mesh(kit.merge(back, ...boards(kit), ...spokes.map((deg, i) => spoke(kit, deg, -0.1 + 0.18 * (i % 3))), plank), "holz"), kit.mesh(kit.merge(...iron), "gusseisen"), kit.mesh(kit.merge(...moons.flatMap((m) => m.moon)), "eisen-matt", { castShadow: false }),
    // Derselbe Schnee wie im Hof: Auf grauem Eisen leuchtete er im offenen Tor türkis.
    kit.part("rad-reif", kit.mesh(own(kit.paint(kit.merge(...frost(kit)), { tone: 0.1, dirt: 0.6 })), "wasser-schnee", { castShadow: false })));
  body.name = "rad";
  return body;
}
