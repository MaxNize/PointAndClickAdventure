// Feuerung: Gussplatte mit Feuerloch, Schamott, Rost, Kohlen in drei Glutstufen, offene Türen, Aschekasten.
import type { BufferGeometry, Object3D } from "three";
import { cast, nuts } from "../kit/fittings.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { colorOf, finish } from "../kit/solid.ts";
import { arch, BRICK, FIRE, FRONT, FURNACE, GRATE, MOUTH } from "./layout.ts";

const RAD = Math.PI / 180;
/** Glutbett: vorn flach am Rost, in der Mitte und hinten höher, damit man von vorn darauf sieht. */
const bed = (x: number, z: number) => GRATE + 0.035 + 0.045 * (1 - (x / FURNACE.half) ** 2) + 0.05 * Math.max(0, Math.min(1, (0.5 - z) / 0.6));

/** Grundfläche des Musters auf wenige Zentimeter gestaucht, damit keine Fuge über den einzelnen Stein läuft. */
function plain(g: BufferGeometry, row: number): BufferGeometry {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, row * 0.25 + 0.125 + uv.getX(i) * 0.12, row * 0.083 + 0.0415 + (uv.getY(i) % 0.1) * 0.12);
  return g;
}

function plate(kit: Kit): Object3D[] {
  const ash = kit.rect(0.66, 0.15, 0.012, 2).map(([x, y]): V2 => [x, y + 0.143]), mouth = arch(MOUTH.half, MOUTH.sill, MOUTH.spring, MOUTH.top, 16);
  const outer = arch(FRONT.half, FRONT.from, FRONT.spring, FRONT.top, 18), bead = (a: V2[], b: V2[], depth: number) => kit.place(kit.extrude({ outline: a, holes: [b] }, { depth, bevel: depth * 0.45, segments: 2, rim: 0 }), { at: [0, 0, FRONT.z - 0.002] });
  const body = kit.place(kit.extrude({ outline: outer, holes: [mouth, ash] }, { depth: FRONT.z - FRONT.back, bevel: 0.009, segments: 2, rim: 0 }), { at: [0, 0, FRONT.back] });
  const bolts = [...[0.07, 0.24, 0.42, 0.6, 0.78].flatMap((y): V3[] => [[-0.462, y, FRONT.z], [0.462, y, FRONT.z]]), ...[-34, -17, 17, 34].map((a): V3 => [Math.sin(a * RAD) * 0.79, 0.966 - 0.79 + Math.cos(a * RAD) * 0.79, FRONT.z])];
  // Schlussstein über dem Feuerloch wie im SVG
  const key = kit.place(kit.extrude([[-0.03, 0.905], [0.03, 0.905], [0.044, 0.995], [-0.044, 0.995]], { depth: 0.03, bevel: 0.005, rim: 0 }), { at: [0, 0, FRONT.z - 0.004] });
  return [
    kit.mesh(cast(body, { axis: 2, wear: 0.9, tone: 0.04, rubbed: ([x, y, z], n) => (n[1] > 0.7 && z > 0.6 && Math.abs(x) < 0.4 && y > 0.2 && y < 0.3 ? 0.9 : 0) }), "gusseisen"),
    kit.mesh(cast(kit.merge(bead(arch(MOUTH.half + 0.034, MOUTH.sill - 0.03, MOUTH.spring, MOUTH.top + 0.034, 16), mouth, 0.014), key), { axis: 2 }), "gusseisen"),
    kit.mesh(nuts(bolts, 0.0135, [0, 0, 1], 0.004), "nietenstahl"),
  ];
}

function masonry(kit: Kit): Object3D[] {
  const { half, floor, spring, top, front, back } = FURNACE, soot = (g: BufferGeometry) => { kit.paint(g, { wear: 0, dirt: 0.95, tone: -0.75 }); kit.paint(g, { dirt: 0.4, tone: -0.1, where: ([, y, z]) => Math.max(0, (z - 0.42) * 5) * (1 - y * 0.6) }); g.userData.painted = true; return g; };
  const wall = kit.refine(kit.place(kit.extrude({ outline: arch(half + 0.05, floor - 0.05, spring, top + 0.05), holes: [arch(half, floor, spring, top)] }, { depth: front - back, bevel: 0 }), { at: [0, 0, back] }), 0.36);
  const rear = kit.place(kit.bevelBox(half * 2 + 0.08, top - floor + 0.08, 0.05, { bevel: 0 }), { at: [0, (top + floor) / 2, back - 0.02] });
  // Kranz aus einzelnen Steinen im Feuerloch: Pfeiler links und rechts, darüber der Bogen
  const inner = MOUTH.half - BRICK, z0 = 0.47, depth = FRONT.z - 0.012 - z0, bricks: BufferGeometry[] = [], course = (MOUTH.spring - MOUTH.sill) / 4, random = kit.rng("schamott");
  const stone = (quad: V2[], i: number) => { const g = plain(kit.place(kit.extrude(quad, { depth: depth + random() * 0.007, bevel: 0.006, segments: 1, rim: 0 }), { at: [0, 0, z0] }), i); kit.paint(g, { tone: random() * 0.5 - 0.2, dirt: 0.35 }); kit.paint(g, { dirt: 1, tone: -0.7, where: ([, , z]) => (0.66 - z) * 7 }); kit.paint(g, { wear: 0.5, where: (_, n) => (Math.max(...n.map(Math.abs)) < 0.93 ? random() : 0) }); return g; };
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) bricks.push(stone([[s * inner, MOUTH.sill + i * course + 0.003], [s * (MOUTH.half + 0.004), MOUTH.sill + i * course + 0.003], [s * (MOUTH.half + 0.004), MOUTH.sill + (i + 1) * course - 0.002], [s * inner, MOUTH.sill + (i + 1) * course - 0.002]], i));
  const rise = MOUTH.top - MOUTH.spring, r = (MOUTH.half ** 2 + rise ** 2) / (2 * rise), a = Math.asin(MOUTH.half / r), cy = MOUTH.top - r, count = 11;
  for (let i = 0; i < count; i++) { const [u, v] = [-a + (2 * a * i) / count + 0.004, -a + (2 * a * (i + 1)) / count - 0.004], at = (w: number, q: number): V2 => [Math.sin(w) * q, cy + Math.cos(w) * q]; bricks.push(stone([at(u, r - BRICK), at(v, r - BRICK), at(v, r + 0.003), at(u, r + 0.003)], i + 5)); }
  return [
    kit.mesh(soot(kit.uv(wall, "wall")), "ziegel", { castShadow: true }), kit.mesh(soot(kit.uv(rear, "wall")), "ziegel"), kit.mesh(kit.merge(...bricks.map((g) => { g.userData.painted = true; return g; })), "ziegel"),
    // Der Raum darunter: dunkler Kasten, in den die Asche fällt
    kit.mesh(kit.paint(kit.place(kit.extrude({ outline: kit.rect(0.76, 0.24), holes: [kit.rect(0.72, 0.2)] }, { depth: 0.8, bevel: 0 }), { at: [0, 0.14, -0.28] }), { dirt: 1, tone: -0.8 }), "gusseisen"),
    kit.mesh(kit.paint(kit.place(kit.bevelBox(0.74, 0.22, 0.02, { bevel: 0 }), { at: [0, 0.14, -0.28] }), { dirt: 1, tone: -0.8 }), "gusseisen"),
  ];
}

/** Glut leuchtet nur von selbst: Verdeckung 0 nimmt ihr das Raumlicht, sonst bleicht das Feuerlicht sie zu Rosa aus. */
function ember(g: BufferGeometry): BufferGeometry {
  const color = colorOf(g);
  for (let i = 0; i < color.count; i++) color.setX(i, 0);
  g.userData.painted = true;
  return g;
}

/** Bruchstück mit ebenen Flächen, rund `r` groß. */
function lump(random: () => number, r: number): BufferGeometry {
  const g = (1 + Math.sqrt(5)) / 2, corners = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
  const size = [0.75 + random() * 0.5, 0.6 + random() * 0.35, 0.75 + random() * 0.5];
  const points = corners.flatMap((p) => { const k = (r / 1.9) * (0.72 + random() * 0.5); return p.map((v, i) => v * k * size[i]); });
  return finish({ points, index: [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1] }, { crease: 12 });
}

function fire(kit: Kit): Object3D[] {
  const random = kit.rng("kohlen"), { half } = FURNACE, cold: BufferGeometry[] = [], warm: BufferGeometry[] = [], hot: BufferGeometry[] = [];
  for (let row = 0; row < 11; row++) for (let i = 0; i < 12; i++) {
    const x = ((i + 0.5 + (row % 2) * 0.5 - 0.25) / 12 - 0.5) * 2 * (half - 0.02) + (random() - 0.5) * 0.05, z = 0.575 - row * 0.062 + (random() - 0.5) * 0.04;
    if (random() < 0.05) continue;
    const heat = 1 - Math.hypot(x / 0.4, (z - FIRE[2]) / 0.42) + (random() - 0.5) * 0.9, r = 0.035 + random() * 0.022;
    const g = kit.place(lump(random, r), { rotate: [random() * 360, random() * 360, 0], at: [x, bed(x, z) + r * (0.12 + random() * 0.55), z] });
    (heat > 0.52 ? hot : heat > 0.08 ? warm : cold).push(g);
    // Auf der Glut liegt frisch Aufgelegtes: Dunkles vor Hellem macht die Hitze sichtbar
    if (random() < 0.12) cold.push(kit.place(lump(random, r * 1.1), { rotate: [random() * 360, random() * 360, 0], at: [x + 0.02, bed(x, z) + r * 1.5, z + 0.01] }));
  }
  const slab = kit.deform(kit.refine(kit.place(kit.bevelBox(half * 2 - 0.01, 0.05, 0.72, { bevel: 0 }), { at: [0, GRATE + 0.026, 0.115] }), 0.12), (p) => { if (p.y > GRATE + 0.03) p.y = bed(p.x, p.z) - 0.012 + kit.noise(p.x * 13, 0, p.z * 13, 4) * 0.02; });
  const bars = Array.from({ length: 13 }, (_, i) => kit.place(kit.bevelBox(0.024, 0.05, 0.84, { bevel: 0 }), { at: [(i - 6) * 0.068, GRATE - 0.028, 0.16] }));
  const sparks = (n: number, seed: string) => { const r = kit.rng(seed); return Array.from({ length: n }, () => kit.place(lump(r, 0.008 + r() * 0.012), { at: [(r() - 0.5) * 0.5, 0.152 + r() * 0.012, 0.35 + r() * 0.38], rotate: [r() * 360, r() * 360, 0] })); };
  return [
    kit.part("glut-bett", kit.mesh(ember(slab), "leuchten-orange", { castShadow: false })),
    kit.part("glut-heiss", kit.mesh(ember(kit.merge(...hot)), "leuchten-orange", { castShadow: false })),
    kit.part("glut-rot", kit.mesh(ember(kit.merge(...warm, ...sparks(16, "funkenasche"))), "leuchten-glut", { castShadow: false })),
    kit.mesh(kit.paint(kit.merge(...cold), { tone: -0.9 }), "tafel"),
    kit.mesh(cast(kit.merge(...bars, kit.place(kit.bevelBox(half * 2 - 0.06, 0.1, 0.03, { bevel: 0.006, rim: 0 }), { at: [0, GRATE + 0.012, 0.59] })), { wear: 0.5, tone: -0.2 }), "gusseisen"),
  ];
}

/** Ein Türflügel, geschlossen gezeichnet: Angel im Ursprung, Blatt nach +X, außen ist +Z. */
function leaf(kit: Kit): { iron: BufferGeometry; sheet: BufferGeometry; brass: BufferGeometry; pins: BufferGeometry } {
  const w = MOUTH.half - 0.004, h0 = MOUTH.sill - 0.012, whole = arch(MOUTH.half + 0.012, h0, MOUTH.spring, MOUTH.top + 0.012, 12);
  // Linke Hälfte des Bogens, um die Angel verschoben
  const half = [[0, h0], [w, h0], [w, MOUTH.top + 0.01], ...whole.slice(2).filter(([x]) => x < -0.02).map(([x, y]): V2 => [x + MOUTH.half + 0.012, y])] as V2[];
  const shrunk = (by: number) => { const mid = [w / 2, 0.58]; return half.map(([x, y]): V2 => [mid[0] + (x - mid[0]) * (1 - by / (w / 2)), mid[1] + (y - mid[1]) * (1 - by / 0.32)]); };
  const strap = (y: number) => kit.merge(kit.place(kit.extrude(kit.roundCorners([[0, -0.026], [0.3, -0.013], [0.3, 0.013], [0, 0.026]], 0.01), { depth: 0.012, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, y, 0.03] }), kit.place(kit.lathe([[0, -0.036], [0.02, -0.036], [0.02, 0.036], [0, 0.036]], { segments: 14, bevel: 0.003, bevelSegments: 1 }), { at: [-0.004, y, 0.022] }));
  const vent = kit.place(kit.lathe([[0, 0], [0.075, 0], [0.075, 0.008], [0.02, 0.014], [0.016, 0.03], [0, 0.032]], { segments: 16, bevel: 0 }), { rotate: [90, 0, 0], at: [0.2, 0.46, 0.028] });
  return {
    iron: cast(kit.merge(kit.extrude(half, { depth: 0.03, bevel: 0.006, segments: 2, rim: 0 }), strap(0.37), strap(0.7)), { axis: 2, wear: 0.95 }),
    // Hitzeschild innen, auf Abstandsbolzen, vom Feuer angelaufen
    sheet: kit.paint(kit.refine(kit.place(kit.extrude(shrunk(0.032), { depth: 0.008, bevel: 0.0025, segments: 1, rim: 0 }), { at: [0, 0, -0.026] }), 0.3), { wear: 0.1, tone: 0.3, dirt: 0.35, where: ([x, y]) => 0.3 + kit.noise(x * 7, y * 7, 1, 5) * 0.7 }),
    brass: kit.merge(vent, kit.place(kit.tube([[0, -0.07, 0], [0, -0.07, 0.045], [0, 0.07, 0.045], [0, 0.07, 0]], 0.009, { bend: 0.02, bendSegments: 3, radial: 8 }), { at: [w - 0.035, 0.6, 0.028] })),
    pins: kit.rivets([[0.09, 0.36], [0.33, 0.36], [0.09, 0.66], [0.33, 0.74], [0.21, 0.52]].map(([x, y]): V3 => [x, y, -0.026]), { radius: 0.013, height: 0.012, up: [0, 0, -1], segments: 8 }),
  };
}

function doors(kit: Kit): Object3D[] {
  const { iron, sheet, brass, pins } = leaf(kit), x = MOUTH.half + 0.014, z = FRONT.z + 0.022;
  const hang = (g: BufferGeometry) => kit.merge(kit.place(g, { rotate: [0, -130, 0], at: [-x, 0, z] }), kit.place(kit.place(g, { scale: [-1, 1, 1] }), { rotate: [0, 101, 0], at: [x, 0, z] }));
  const lug = (s: number, y: number) => kit.place(kit.bevelBox(0.03, 0.03, 0.045, { bevel: 0 }), { at: [s * x, y, FRONT.z + 0.014] });
  return [
    kit.mesh(hang(iron), "gusseisen"), kit.mesh(hang(sheet), "gusseisen"), kit.mesh(hang(brass), "messing"), kit.mesh(hang(pins), "gusseisen"),
    kit.mesh(cast(kit.merge(...[-1, 1].flatMap((s) => [0.37, 0.7].flatMap((y) => [lug(s, y - 0.052), lug(s, y + 0.052)])))), "gusseisen"),
  ];
}

/** Aschekasten, halb herausgezogen: Blechwanne mit Griff, darin graue Asche. */
function ashpan(kit: Kit): Object3D[] {
  const z = 0.815, face = kit.place(kit.bevelBox(0.62, 0.112, 0.014, { bevel: 0.004, rim: 0 }), { at: [0, 0.132, z] });
  const tray = kit.merge(kit.place(kit.bevelBox(0.6, 0.006, 0.5, { bevel: 0 }), { at: [0, 0.082, z - 0.25] }), ...[-1, 1].map((s) => kit.place(kit.bevelBox(0.006, 0.085, 0.5, { bevel: 0 }), { at: [s * 0.3, 0.122, z - 0.25] })));
  const heap = kit.deform(kit.refine(kit.place(kit.bevelBox(0.59, 0.05, 0.48, { bevel: 0 }), { at: [0, 0.112, z - 0.25] }), 0.12), (p) => { if (p.y > 0.11) p.y = 0.132 + kit.noise(p.x * 14, p.z * 14, 0, 8) * 0.035 - Math.abs(p.x) * 0.05; });
  return [
    kit.mesh(cast(face, { tone: 0.15 }), "gusseisen"), kit.mesh(tray, "nietenstahl"), kit.mesh(kit.paint(heap, { dirt: 0.3, tone: 0.1 }), "eisen-matt"),
    kit.mesh(kit.merge(kit.tube([[-0.07, 0.135, z], [-0.07, 0.135, z + 0.04], [0.07, 0.135, z + 0.04], [0.07, 0.135, z]], 0.008, { bend: 0.018, bendSegments: 3, radial: 8 })), "messing"),
  ];
}

export function furnace(kit: Kit): Object3D[] {
  return [
    ...plate(kit), ...masonry(kit), ...fire(kit), ...doors(kit), ...ashpan(kit),
    kit.marker("emit", "glut", FIRE, [0, 1, 0.12]), kit.marker("emit", "glut-stark", FIRE, [0, 1, 0]),
    // In der Ebene des Feuerlochs: So trifft das Licht Türen, Steine und Boden, ohne die Kohlen auszubleichen
    kit.marker("light", "glut", [0, 0.6, 0.76], [0, 0, 1]), kit.marker("light", "glut-stark", [0, 0.72, 0.8], [0, 0, 1]),
  ];
}
