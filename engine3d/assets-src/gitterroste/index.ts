// Zwei Gitterroste im Boden des Maschinenraums, darunter Kabelschacht und Aschekanal mit echter Tiefe. Raumfest.
// Die Stäbe laufen längs: Aus der Kamera sieht man zwischen ihnen hinunter, quer stehende Stäbe schlössen sich zu einer Fläche.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset, type Kit, type V3 } from "../kit/index.ts";
import { cast, flange, studs, turned } from "../kit/fittings.ts";
import { finish } from "../kit/solid.ts";
import { GRATES } from "../maschinenraum-huelle/layout.ts";
import { rivet } from "../maschinenraum-huelle/plates.ts";
import { BAR, DEPTH, FRAME } from "./layout.ts";

type Pit = (typeof GRATES)[number];
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const box = (kit: Kit, x: [number, number], y: [number, number], z: [number, number], bevel = 0) =>
  kit.place(kit.bevelBox(x[1] - x[0], y[1] - y[0], z[1] - z[0], { bevel, segments: 1, rim: 0 }), { at: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2] });

/** Wände und Boden der Grube, nur nach innen sichtbar, 4 mm vor den Kanten der Hülle. Unten feucht und rußig. */
function pit(kit: Kit, [x0, x1, z0, z1]: Pit): BufferGeometry {
  const e = 0.004, a = x0 + e, b = x1 - e, c = z0 + e, d = z1 - e, y = -DEPTH, top = -0.002;
  const quad = (p: V3[]) => finish({ points: p.flat(), index: [0, 1, 2, 0, 2, 3] });
  const g = kit.refine(kit.merge(
    quad([[a, y, c], [b, y, c], [b, top, c], [a, top, c]]), quad([[b, y, d], [a, y, d], [a, top, d], [b, top, d]]),
    quad([[a, y, d], [a, y, c], [a, top, c], [a, top, d]]), quad([[b, y, c], [b, y, d], [b, top, d], [b, top, c]]),
    quad([[a, y, d], [b, y, d], [b, y, c], [a, y, c]]),
  ), 0.3);
  return kit.paint(kit.paint(g, { tone: -0.55 }), { dirt: 0.9, where: ([x, py, z]) => Math.max(0, (-py - 0.25) / 0.35) * (0.5 + 0.5 * kit.noise(x * 4, py * 5, z * 4)) });
}

/** Winkelrahmen auf den Bodenblechen, innen die Auflage für das Rost. */
function frame(kit: Kit, [x0, x1, z0, z1]: Pit): { metal: BufferGeometry; heads: BufferGeometry } {
  const w = x1 - x0, d = z1 - z0, mid: V3 = [(x0 + x1) / 2, -0.004, (z0 + z1) / 2], f = FRAME.wide;
  const lip = kit.place(kit.extrude({ outline: kit.rect(w + 2 * f, d + 2 * f, 0.012, 2), holes: [kit.rect(w - 0.008, d - 0.008)] }, { depth: 0.004 + FRAME.high, bevel: 0.002, segments: 1, rim: 0 }), { at: mid, rotate: [-90, 0, 0] });
  const seat = (["x0", "x1", "z0", "z1"] as const).map((side) => {
    const y: [number, number] = [-BAR.high - 0.014, -BAR.high - 0.003], l = 0.036;
    return side === "x0" ? box(kit, [x0 + 0.004, x0 + l], y, [z0, z1]) : side === "x1" ? box(kit, [x1 - l, x1 - 0.004], y, [z0, z1]) : side === "z0" ? box(kit, [x0, x1], y, [z0 + 0.004, z0 + l]) : box(kit, [x0, x1], y, [z1 - l, z1 - 0.004]);
  });
  const row = (from: number, to: number, n: number) => Array.from({ length: n }, (_, i) => from + ((i + 0.5) * (to - from)) / n), h = FRAME.high;
  const at: V3[] = [...row(x0, x1, 8).flatMap((x): V3[] => [[x, h, z0 - f / 2], [x, h, z1 + f / 2]]), ...row(z0, z1, 6).flatMap((z): V3[] => [[x0 - f / 2, h, z], [x1 + f / 2, h, z]])];
  return { metal: cast(kit.merge(lip, ...seat), { wear: 1, tone: 0.1 }), heads: kit.merge(...at.map((p) => kit.place(rivet(0.01), { at: p, rotate: [-90, 0, 0] }))) };
}

/** Ein Rostfeld: Tragstäbe längs, dünne Querstäbe, Griffplatte mit Ring. Oben blank, wo man geht. */
function panel(kit: Kit, x0: number, x1: number, z0: number, z1: number, seed: string): BufferGeometry {
  const random = kit.rng(`rost-${seed}`), n = Math.round((x1 - x0) / BAR.pitch), t = BAR.thick / 2, y: [number, number] = [-BAR.high, 0], out: BufferGeometry[] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + t + (i * (x1 - x0 - 2 * t)) / n, inner = i > 0 && i < n;
    // Einzelne Stäbe sind verbogen oder durchgetreten
    const bow = inner ? (random() - 0.5) * 0.012 : 0, sag = inner && random() < 0.2 ? 0.006 : 0;
    const bar = box(kit, [x - t, x + t], y, [z0, z1]);
    out.push(bow || sag ? kit.deform(kit.refine(bar, 0.75), ([px, py, pz]) => { const k = 1 - ((2 * (pz - z0)) / (z1 - z0) - 1) ** 2; return [px + bow * k, py - sag * k, pz]; }) : bar);
  }
  for (const z of [z0, z1]) out.push(box(kit, [x0, x1], y, [z - (z === z0 ? 0 : 2 * t), z + (z === z0 ? 2 * t : 0)]));
  const rows = Math.round((z1 - z0) / BAR.cross);
  for (let k = 1; k < rows; k++) { const z = z0 + (k * (z1 - z0)) / rows; out.push(box(kit, [x0, x1], [-0.0095, -0.0025], [z - 0.0035, z + 0.0035])); }
  const hx = (x0 + x1) / 2, hz = z0 + 0.2;
  out.push(box(kit, [hx - 0.075, hx + 0.075], [-0.006, 0.0015], [hz - 0.045, hz + 0.045], 0.002), kit.tube(kit.ring(0.028, 12, { axis: "y" }).map(([x, , z]): V3 => [hx + x, 0.0045, hz + z]), 0.0035, { closed: true, radial: 5 }));
  const g = kit.merge(out), step = (x: number, z: number) => Math.max(0.12, Math.min(1, kit.noise(x * 1.7, 1, z * 1.9) * 2.6 - 0.75));
  return own(kit.paint(kit.paint(g, { tone: 0.05 }), { wear: 0.75, where: ([x, , z], normal) => (normal[1] > 0.7 ? step(x, z) : 0) }));
}

/** Kabel mit eigenem Verlauf, liegt auf der Pritsche und hängt dazwischen durch. */
const cable = (kit: Kit, points: V3[], r: number) => kit.tube(points, r, { bend: 0.16, bendSegments: 3, radial: 6 });

/** Links beim Kessel: zwei Dampfleitungen mit Flanschen, Ablasshahn, darunter Asche mit Restglut. */
function boilerSide(kit: Kit, [x0, x1, z0, z1]: Pit): Object3D[] {
  const random = kit.rng("asche"), a = x0 + 0.006, b = x1 - 0.006, pipes: [y: number, z: number, r: number, joint: number][] = [[-0.15, z0 + 0.13, 0.046, x0 + 0.5], [-0.3, z0 + 0.36, 0.062, x0 + 1.3]];
  const iron: BufferGeometry[] = [], bolts: BufferGeometry[] = [];
  for (const [y, z, r, joint] of pipes) {
    const f = flange(r, { bolts: 4, segments: 12 });
    iron.push(kit.tube([[a, y, z], [b, y, z]], r, { radial: 14 }), kit.place(f.rings, { at: [joint, y, z], rotate: [0, 0, 90] }));
    bolts.push(kit.place(f.bolts, { at: [joint, y, z], rotate: [0, 0, 90] }));
    for (const x of [a + 0.012, b - 0.012]) iron.push(kit.place(kit.lathe([[0, -0.012], [r * 1.5, -0.012], [r * 1.5, 0.012], [0, 0.012]], { segments: 16, bevel: 0 }), { at: [x, y, z], rotate: [0, 0, 90] }));
    for (const x of [x0 + 0.3, x0 + 1.55]) iron.push(box(kit, [x - 0.02, x + 0.02], [-DEPTH, y - r + 0.01], [z - 0.02, z + 0.02]));
  }
  const [y, z] = pipes[1]!, valve = x0 + 0.72;
  const wheel = [kit.tube(kit.ring(0.062, 14, { axis: "y" }).map(([x, , dz]): V3 => [valve + x, y + 0.2, z + dz]), 0.007, { closed: true, radial: 6 }), ...[0, 60, 120].map((turn) => kit.place(kit.bevelBox(0.12, 0.007, 0.01, { bevel: 0 }), { at: [valve, y + 0.2, z], rotate: [0, turn, 0] })), kit.place(turned([[0, 0], [0.034, 0], [0.034, 0.03], [0.014, 0.05], [0.014, 0.16], [0, 0.16]], { segments: 12 }), { at: [valve, y + 0.05, z], rotate: [-90, 0, 0] })];
  // Aschehaufen aus dem Kanal des Kessels, einzelne Brocken glimmen noch
  const heap = kit.refine(kit.place(kit.lathe([[0, 0], [0.46, 0], [0.34, 0.06], [0.16, 0.11], [0, 0.125]], { segments: 16, bevel: 0 }), { at: [0, 0, 0], scale: [1.25, 1, 0.75] }), 0.22);
  const ash = kit.place(kit.deform(heap, ([x, h, dz]) => { const spread = 0.72 + 0.5 * kit.noise(x * 4.2 + 3, 2, dz * 4.2); return [x * spread, h * (0.7 + 0.6 * kit.noise(x * 6, 1, dz * 6)), dz * spread]; }), { at: [x0 + 0.72, -DEPTH, z0 + 0.86] });
  const lump = (r: number) => kit.place(kit.lathe([[0, -r], [r * 0.9, -r * 0.4], [r, r * 0.3], [r * 0.5, r * 0.9], [0, r]], { segments: 5, bevel: 0, crease: 10 }), { rotate: [random() * 90, random() * 360, random() * 90] });
  const lumps = (count: number, r: number, reach: number) => Array.from({ length: count }, () => { const t = random() * 6.283, k = Math.sqrt(random()) * reach; return kit.place(lump(r * (0.6 + random() * 0.8)), { at: [x0 + 0.72 + Math.cos(t) * k * 1.25, -DEPTH + 0.115 * (1 - k * 2) + 0.012, z0 + 0.86 + Math.sin(t) * k * 0.75] }); });
  const embers = kit.mesh(kit.merge(...lumps(11, 0.02, 0.2)), "leuchten-glut", { castShadow: false });
  embers.userData.glow = 0.16;
  return [
    kit.mesh(cast(kit.merge(...iron), { wear: 0.5, dirt: 0.15 }), "gusseisen"), kit.mesh(kit.merge(...bolts), "nietenstahl"), kit.mesh(own(kit.paint(kit.merge(...wheel), { tone: -0.3, dirt: 0.55 })), "messing"),
    kit.mesh(own(kit.paint(kit.merge(ash, ...lumps(16, 0.026, 0.42)), { tone: -1, dirt: 0.75 })), "eisen-matt"), embers,
    kit.mesh(kit.merge(cable(kit, [[a, -0.19, z0 + 0.95], [x0 + 0.5, -0.24, z0 + 1.0], [x0 + 0.95, -0.36, z0 + 1.12], [x0 + 1.3, -0.24, z0 + 1.0], [b, -0.16, z0 + 1.05]], 0.02), cable(kit, [[a, -0.15, z0 + 0.86], [x0 + 0.7, -0.3, z0 + 1.16], [x0 + 1.2, -0.27, z1 - 0.12], [x0 + 1.45, -0.4, z1 - 0.006]], 0.015)), "gummi"),
    kit.marker("light", "restwaerme-links", [x0 + 0.72, -DEPTH + 0.22, z0 + 0.86], [0, 1, 0]),
  ];
}

/** Rechts: Kabelpritsche mit einem Bündel, eine Abzweigdose, warme Rücklaufleitung am Boden. */
function cableSide(kit: Kit, [x0, x1, z0, z1]: Pit): Object3D[] {
  const random = kit.rng("kabel"), a = x0 + 0.006, b = x1 - 0.006, w = x1 - x0, tray = -0.27, tz: [number, number] = [z0 + 0.14, z0 + 0.52], iron: BufferGeometry[] = [];
  for (const z of tz) iron.push(box(kit, [a, b], [tray - 0.05, tray], [z - 0.006, z + 0.006]));
  for (let x = x0 + 0.15; x < x1; x += 0.3) iron.push(box(kit, [x - 0.02, x + 0.02], [tray - 0.05, tray - 0.038], tz));
  for (const x of [x0 + 0.45, x0 + 1.35]) for (const z of tz) iron.push(box(kit, [x - 0.015, x + 0.015], [-DEPTH, tray - 0.05], [z - 0.015, z + 0.015]));
  const cables = Array.from({ length: 6 }, (_, i) => {
    const r = 0.013 + random() * 0.012, z = tz[0] + 0.05 + (i * (tz[1] - tz[0] - 0.1)) / 5, lift = tray - 0.036 + r;
    const knots = [0.2, 0.45, 0.72, 0.9].map((t): V3 => [x0 + t * w, lift + (random() < 0.35 ? 0.045 : 0), Math.min(tz[1] - 0.02, Math.max(tz[0] + 0.02, z + (random() - 0.5) * 0.13))]);
    return cable(kit, [[a, lift, z], ...knots, [b, lift, z + (random() - 0.5) * 0.06]], r);
  });
  // An der Rückwand: Dort endet der Blick aus der Standardkamera. Drei Kabel hängen in Haken durch
  for (const [i, y] of [-0.075, -0.12, -0.17].entries()) cables.push(kit.tube([0, 0.13, 0.27, 0.39, 0.5, 0.63, 0.77, 0.89, 1].map((t, k): V3 => [a + t * (b - a), y - (k % 2) * (0.028 + random() * 0.035), z0 + 0.034]), [0.017, 0.012, 0.02][i]!, { radial: 6 }));
  for (const t of [0.27, 0.5, 0.77]) iron.push(box(kit, [a + t * (b - a) - 0.012, a + t * (b - a) + 0.012], [-0.2, -0.05], [z0 + 0.004, z0 + 0.018]), box(kit, [a + t * (b - a) - 0.012, a + t * (b - a) + 0.012], [-0.205, -0.193], [z0 + 0.01, z0 + 0.062]));
  // Ein Bündel verlässt die Pritsche und verschwindet in der Dose, zwei Kabel hängen nach vorn durch
  const jx = x0 + 0.52, jz = z0 + 1.08, jy = -0.38;
  cables.push(
    cable(kit, [[x0 + 1.45, tray, tz[0] + 0.3], [x0 + 1.2, tray + 0.035, tz[1] + 0.02], [x0 + 1.02, jy, jz - 0.04], [jx + 0.13, jy, jz - 0.04]], 0.02),
    cable(kit, [[b, -0.17, z0 + 1.0], [x0 + 1.4, -0.38, z0 + 1.1], [x0 + 1.0, -0.33, jz + 0.05], [jx + 0.13, jy, jz + 0.05]], 0.016),
    cable(kit, [[b, -0.12, z0 + 1.12], [x0 + 1.5, -0.24, z0 + 1.2], [x0 + 1.1, -0.44, z1 - 0.16], [x0 + 0.75, -0.3, z1 - 0.1], [x0 + 0.55, -0.24, z1 - 0.006]], 0.018),
  );
  const lid = kit.place(kit.bevelBox(0.26, 0.09, 0.22, { bevel: 0.008, segments: 1, rim: 0 }), { at: [jx, jy, jz] }), glands = [-0.04, 0.05].map((dz) => kit.place(kit.lathe([[0, 0], [0.031, 0], [0.031, 0.022], [0.024, 0.045], [0, 0.045]], { segments: 6, bevel: 0 }), { at: [jx + 0.128, jy, jz + dz], rotate: [0, 0, -90] }));
  const y = -0.52, pz = z0 + 0.98, r = 0.05, f = flange(r, { bolts: 4, segments: 12 });
  iron.push(kit.tube([[a, y, pz], [b, y, pz]], r, { radial: 12 }), kit.place(f.rings, { at: [x0 + 1.3, y, pz], rotate: [0, 0, 90] }), box(kit, [jx - 0.02, jx + 0.02], [-DEPTH, jy - 0.04], [jz + 0.06, jz + 0.1]), lid);
  return [
    kit.mesh(cast(kit.merge(...iron), { wear: 0.6, dirt: 0.1 }), "gusseisen"), kit.mesh(kit.place(f.bolts, { at: [x0 + 1.3, y, pz], rotate: [0, 0, 90] }), "nietenstahl"),
    kit.mesh(kit.merge(...cables), "gummi"),
    kit.mesh(kit.merge(...glands, ...[-1, 1].flatMap((i) => [-1, 1].map((j) => studs([[[jx + i * 0.105, jy + 0.045, jz + j * 0.085], [0, 1, 0]]], 0.009)))), "messing"),
    kit.marker("light", "restwaerme-rechts", [x0 + 1.1, -DEPTH + 0.2, z0 + 0.95], [0, 1, 0]),
  ];
}

export default defineAsset({
  id: "gitterroste",
  budget: { triangles: 14000, size: [9 + 2 * FRAME.wide, DEPTH, 1.4 + 2 * FRAME.wide], tolerance: 0.02 },
  build(kit): Object3D {
    kit.ambient({ distance: 0.35, growth: 0.03, ground: false, wall: false });
    const [left, right] = GRATES as [Pit, Pit], frames = [left, right].map((p) => frame(kit, p)), gap = 0.008;
    const halves = [left, right].flatMap(([x0, x1, z0, z1], i) => {
      const mid = (x0 + x1) / 2;
      return [panel(kit, x0 + gap, mid - gap / 2, z0 + gap, z1 - gap, `${i}a`), kit.place(panel(kit, mid + gap / 2, x1 - gap, z0 + gap, z1 - gap, `${i}b`), { at: [0, 0.0005, 0] })];
    });
    return kit.group(
      kit.mesh(own(kit.merge(pit(kit, left), pit(kit, right))), "putz"),
      ...boilerSide(kit, left), ...cableSide(kit, right),
      // Als `pivot:`, sonst malen Stäbe und Rahmen schwarze Flecken auf die Wände darunter
      kit.pivot("roste", [0, 0, 0], kit.mesh(own(kit.merge(...halves, ...frames.map((f) => f.metal))), "gusseisen"), kit.mesh(kit.merge(...frames.map((f) => f.heads)), "nietenstahl", { castShadow: false })),
    );
  },
});
