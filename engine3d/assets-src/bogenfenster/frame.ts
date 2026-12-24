// Laibung, Bogen, Eisensprossen mit Kitt, Scheiben und Bank. Alles in der Ansicht von innen: x = 0 in der Fenstermitte,
// z = 0 auf der Wand, draußen ist −Z.
import { BufferAttribute, type BufferGeometry, type Object3D } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { archway } from "../stilprobe/bricks.ts";
import { ARCH } from "./measures.ts";

export const HOLE = archway(0, ARCH.width, ARCH.sill, ARCH.spring, ARCH.crown);
const { sill: SILL, width: WIDTH, depth: DEPTH } = ARCH, { center: [, CY], radius: R, half: HALF } = HOLE;
/** Ebene der Sprossen. Davor bleiben 20 cm Laibung mit Platz für Kram. */
const PLANE = -0.25, BARS = [-0.65, 0, 0.65], CROSS = SILL + 0.6;
const archAt = (x: number, inset = 0) => CY + Math.sqrt((R - inset) ** 2 - x * x);
const onUv = (g: BufferGeometry, uv: V2[]): BufferGeometry => { g.setAttribute("uv", new BufferAttribute(Float32Array.from(uv.flat()), 2)); Object.assign(g.userData, { uv: "wall", painted: true }); return g; };

/** Innenflächen der Öffnung: Steine laufen in die Tiefe, im Bogen als Rollschicht. */
export function reveal(kit: Kit): BufferGeometry {
  const o = HOLE.outline.slice(1), side = WIDTH / 2, path: V2[] = [o[0], [side, SILL + 0.35], [side, SILL + 0.65], ...o.slice(1), [-side, SILL + 0.65], [-side, SILL + 0.35], HOLE.outline[0]], depths = [0.002, -0.12, -0.24, -DEPTH], index: number[] = [], n = depths.length;
  for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k; index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
  const g = finish({ points: path.flatMap(([x, y]) => depths.flatMap((z) => [x, y, z])), index }, { crease: 40 }), p = g.attributes.position;
  // Reihen folgen dem Umriss: rechts hinauf, über den Bogen, links hinunter
  const along = (x: number, y: number) => (y > ARCH.spring ? ARCH.spring + R * (HALF - Math.atan2(x, y - CY)) : x > 0 ? y : 2 * ARCH.spring + 2 * R * HALF - y);
  return kit.paint(onUv(g, Array.from({ length: p.count }, (_, i): V2 => [p.getZ(i) + 0.11, along(p.getX(i), p.getY(i))])), { tone: -0.15 });
}

/** Bogensteine mit fast bündigem Mörtel. Schmale helle Fugen: Aus der Ferne liest man Steine, keine Striche. */
export function ring(kit: Kit): { stones: BufferGeometry[]; bed: BufferGeometry } {
  const random = kit.rng("fensterbogen"), count = 33, step = (2 * HALF) / count, long = ARCH.ring;
  const stones = Array.from({ length: count }, (_, i) => {
    const key = i === (count - 1) / 2, a = -HALF + (i + 0.5) * step, r0 = R + 0.004, r1 = R + long * (key ? 1.24 : 1) - random() * 0.006, front = 0.024 + random() * 0.006 + (key ? 0.012 : 0), gap = 0.0038, chamfer = 0.0045;
    const at = (r: number, side: number, inset: number): V2 => { const w = (r * step) / 2 - gap - inset; return [side * w, r]; };
    const outer = [at(r0, -1, 0), at(r0, 1, 0), at(r1, 1, 0), at(r1, -1, 0)], inner = [at(r0 + chamfer, -1, chamfer), at(r0 + chamfer, 1, chamfer), at(r1 - chamfer, 1, chamfer), at(r1 - chamfer, -1, chamfer)];
    const points = [...inner.flatMap(([x, y]) => [x, y, front]), ...outer.flatMap(([x, y]) => [x, y, front - chamfer]), ...outer.flatMap(([x, y]) => [x, y, -0.004])], index = [0, 1, 2, 0, 2, 3];
    for (const s of [0, 4]) for (let k = 0; k < 4; k++) { const p = s + k, q = s + ((k + 1) % 4); index.push(q, p, p + 4, q, p + 4, q + 4); }
    // Jeder Stein liegt ganz im Inneren eines eigenen Steins des Musters
    const g = finish({ points, index }, { crease: 20 }), p = g.attributes.position, row = 60 + i, column = Math.floor(random() * 40), uv: V2[] = [];
    for (let k = 0; k < p.count; k++) uv.push([(column - row * 0.5 + 0.02 + (0.62 * (p.getY(k) - r0)) / (r1 - r0)) * 0.25 + 0.03, (row + 0.5 + (p.getX(k) / (r1 * step)) * 0.5) * 0.083]);
    return kit.place(kit.paint(onUv(g, uv), { tone: -0.32 + random() * 0.24 }), { rotate: [0, 0, (-a * 180) / Math.PI + (random() - 0.5) * 0.7], at: [0, CY, 0] });
  });
  const arc = Array.from({ length: 25 }, (_, i) => -HALF + (2 * HALF * i) / 24), points = arc.flatMap((a) => [R - 0.001, R + long - 0.004].flatMap((r) => [Math.sin(a) * r, CY + Math.cos(a) * r, 0.0215])), index = arc.slice(1).flatMap((_, i) => { const k = i * 2; return [k, k + 2, k + 3, k, k + 3, k + 1]; });
  const flat = finish({ points, index }), bed = kit.paint(onUv(flat, Array.from({ length: flat.attributes.position.count }, (_, i): V2 => [i * 0.013, 0.0008])), { tone: 0.75 });
  return { stones, bed };
}

const dusty = (kit: Kit, g: BufferGeometry): BufferGeometry => kit.paint(g, { dirt: 0.4, where: ([x, y]) => 0.3 + Math.hypot(x, y) * 1.3 });
/** Kanten nur leicht berieben: Gegen den Himmel sollen die Sprossen dunkel stehen. */
const calm = (kit: Kit, g: BufferGeometry): BufferGeometry => { kit.paint(g, { wear: 0.35, tone: -0.4, where: (_, n) => (Math.max(...n.map(Math.abs)) < 0.95 ? 1 : 0.35) }); g.userData.painted = true; return g; };

/** Flache Leiste mit schrägen Flanken: hinten breit wie die Kittfuge, vorn schmal. */
function moulding(kit: Kit, wide: number, narrow: number, deep: number, length: number): BufferGeometry {
  const a = wide / 2, b = narrow / 2;
  return kit.extrude([[-a, -0.012], [a, -0.012], [a, 0.004], [b + 0.004, 0.012], [b, 0.018], [b, deep - 0.003], [b - 0.003, deep], [-b + 0.003, deep], [-b, deep - 0.003], [-b, 0.018], [-b - 0.004, 0.012], [-a, 0.004]], { depth: length, bevel: 0, rim: 0, center: true });
}
/** Senkrecht (`up`) oder waagerecht, Mitte bei `at`, Vorderseite nach +Z. */
const bar = (kit: Kit, g: BufferGeometry, up: boolean, at: V3): BufferGeometry => kit.place(kit.place(g, { rotate: [90, 0, 0] }), { rotate: [0, 0, up ? 0 : 90], at });

export function sash(kit: Kit): { iron: BufferGeometry[]; panes: BufferGeometry[]; vent: Object3D } {
  const iron: BufferGeometry[] = [], panes: BufferGeometry[] = [], random = kit.rng("scheiben"), inset = 0.05;
  const inner: V2[] = [[-WIDTH / 2 + inset, SILL + inset], [WIDTH / 2 - inset, SILL + inset], ...Array.from({ length: 25 }, (_, i): V2 => { const x = (WIDTH / 2 - inset) * (1 - i / 12); return [x, archAt(x, inset)]; })];
  iron.push(kit.place(kit.extrude({ outline: HOLE.outline, holes: [inner] }, { depth: 0.06, bevel: 0.006, segments: 1, rim: 0 }), { at: [0, 0, PLANE - 0.02] }));
  for (const x of BARS) { const top = archAt(x, inset) + 0.012, low = SILL + inset - 0.012; iron.push(bar(kit, moulding(kit, 0.05, 0.02, 0.045, top - low), true, [x, (top + low) / 2, PLANE])); }
  iron.push(bar(kit, moulding(kit, 0.05, 0.024, 0.038, WIDTH - inset * 2 + 0.02), false, [0, CROSS, PLANE]));
  // Scheiben einzeln und jede ein wenig anders geneigt: So bricht die Spiegelung an den Sprossen. Alle schauen fünf Grad
  // nach oben, sonst spiegeln sich die unsichtbaren Lampen vor der Wand als Lichtpunkte in der Stadt.
  const xs = [-WIDTH / 2 + inset, ...BARS, WIDTH / 2 - inset], glass = (o: V2[]) => {
    const cx = o.reduce((s, p) => s + p[0], 0) / o.length, cy = o.reduce((s, p) => s + p[1], 0) / o.length, points = [0, 0, 0, ...o.flatMap(([x, y]) => [x - cx, y - cy, 0])], index = o.flatMap((_, i) => [0, i + 1, ((i + 1) % o.length) + 1]);
    return kit.place(dusty(kit, finish({ points, index })), { at: [cx, cy, PLANE], rotate: [-4.4 - random() * 1.4, (random() - 0.5) * 1.6, 0] });
  };
  for (let i = 0; i < 4; i++) {
    const [a, b] = [xs[i], xs[i + 1]];
    if (i !== 1) panes.push(glass([[a, SILL + inset], [b, SILL + inset], [b, CROSS], [a, CROSS]]));
    panes.push(glass([[a, CROSS], [b, CROSS], ...Array.from({ length: 6 }, (_, k): V2 => { const x = b + ((a - b) * k) / 5; return [x, archAt(x, inset)]; })]));
  }
  // Zweite Scheibe unten: Klappflügel, oben angeschlagen, unten nach innen gestellt. So schaut auch er nach oben und
  // spiegelt keine Lampe. Eine Stange auf dem Rahmen hält ihn offen.
  const [a, b] = [xs[1] + 0.028, xs[2] - 0.028], w = b - a, low = SILL + inset + 0.022, top = CROSS - 0.028, h = top - low, lean = 14, tilt = (lean * Math.PI) / 180;
  const frame = [kit.place(kit.bevelBox(w, 0.032, 0.026, { rim: 0, segments: 1 }), { at: [0, 0.016, 0] }), kit.place(kit.bevelBox(w, 0.032, 0.026, { rim: 0, segments: 1 }), { at: [0, h - 0.016, 0] }), ...[-1, 1].map((s) => kit.place(kit.bevelBox(0.032, h - 0.04, 0.026, { rim: 0, segments: 1 }), { at: [s * (w / 2 - 0.016), h / 2, 0] }))];
  const tip: V3 = [(a + b) / 2 + 0.13, top - h * Math.cos(tilt) + 0.012, PLANE + 0.02 + h * Math.sin(tilt)], down = (g: BufferGeometry) => kit.place(g, { at: [0, -h, 0] });
  const vent = kit.group(
    Object.assign(kit.group(kit.mesh(calm(kit, down(kit.merge(frame))), "gusseisen"), kit.mesh(down(dusty(kit, finish({ points: [-w / 2 + 0.02, 0.02, 0, w / 2 - 0.02, 0.02, 0, w / 2 - 0.02, h - 0.02, 0, -w / 2 + 0.02, h - 0.02, 0], index: [0, 1, 2, 0, 2, 3] }))), "glas"), kit.mesh(kit.place(kit.lathe([[0, 0], [0.012, 0], [0.015, 0.022], [0.008, 0.036], [0, 0.038]], { segments: 12 }), { at: [0, 0.016 - h, 0.012], rotate: [90, 0, 0] }), "messing")), { name: "" }).translateX((a + b) / 2).translateY(top).translateZ(PLANE + 0.02).rotateX(-tilt),
    kit.mesh(kit.merge(kit.tube([[tip[0], tip[1], tip[2] + 0.004], [tip[0], SILL + inset - 0.004, PLANE + 0.03]], 0.0045, { radial: 7 }), ...[-0.2, 0.2].map((x) => kit.place(kit.lathe([[0, -0.03], [0.009, -0.03], [0.009, 0.03], [0, 0.03]], { segments: 10 }), { at: [(a + b) / 2 + x, top, PLANE + 0.034], rotate: [0, 0, 90] }))), "messing"),
  );
  return { iron: iron.map((g) => calm(kit, g)), panes, vent };
}

/** Bank mit Wassernase und zwei Konsolen, draußen eine schräge Steinbank. */
export function bench(kit: Kit): { wood: BufferGeometry[]; iron: BufferGeometry[]; stone: BufferGeometry } {
  const wood = [kit.place(kit.board(WIDTH + 0.2, 0.062, 0.47, { bevel: 0.009, tone: 0.1 }), { at: [0, SILL - 0.031, 0.035] }), kit.place(kit.board(WIDTH + 0.1, 0.044, 0.05, { bevel: 0.006, rim: 0 }), { at: [0, SILL - 0.085, 0.027] })];
  kit.paint(wood[0], { wear: 0.75, where: ([x, , z]) => Math.max(0, 1 - Math.abs(x + 0.1) / 0.7) * (z > 0.24 ? 1 : 0) });
  const o: V2[] = [[0, 0], [0.2, 0], [0.2, -0.018], ...Array.from({ length: 6 }, (_, i): V2 => { const a = ((i + 1) / 7) * (Math.PI / 2); return [0.19 - 0.16 * Math.sin(a), -0.17 + 0.15 * Math.cos(a)]; }), [0.022, -0.2], [0, -0.2]];
  const iron = [-1.06, 1.06].map((x) => kit.place(kit.extrude(o, { depth: 0.03, bevel: 0.004, segments: 1, rim: 0, center: true }), { at: [x, SILL - 0.063, 0.001], rotate: [0, -90, 0] }));
  return { wood, iron, stone: kit.place(kit.bevelBox(WIDTH, 0.05, 0.24, { bevel: 0.006, rim: 0, segments: 1 }), { at: [0, SILL - 0.03, PLANE - 0.13], rotate: [9, 0, 0] }) };
}
