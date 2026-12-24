// Gestell der Werkbank: Platte aus fünf Bohlen mit Hirnleisten, Zarge mit Schublade, Beine mit durchgesteckten Zapfen,
// Zwischenboden auf verkeilten Riegeln. Rechtes Handwerk: Jede Verbindung ist zu sehen.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { cast, drip } from "../siegelpresse/parts.ts";

/** Oberkante der Platte. Hier steht der Uhrwerkvogel, deshalb genau 0,9 m. */
export const TOP = 0.9;
export const SIZE = { x: 2.6, z: 0.9 } as const;
export const SHELF = 0.288;
const SLAB = 0.085, UNDER = TOP - SLAB, LEG = { x: 1.19, z: 0.348, w: 0.13 } as const, APRON = { from: 0.665, z: 0.39, t: 0.034 } as const;
/** Fünf Bohlen von hinten nach vorn: Breite, Tönung, wie tief sie unter der Oberkante liegt. Die drei mittleren tragen den Vogel. */
const PLANKS: [width: number, tone: number, sunk: number][] = [[0.17, -0.1, 0.0015], [0.2, 0.08, 0], [0.165, -0.04, 0], [0.19, 0.12, 0], [0.163, 0, 0.001]];
const GAP = 0.003, BOARD = 0.085, sides = [-1, 1] as const;
const wood = (kit: Kit, g: BufferGeometry, tone = 0, wear = 0.75, rubbed?: (p: V3, n: V3) => number) => cast(kit, g, { tone, wear, rubbed });

/** Flecken auf der Platte: [x, z, Radius, Stärke]. Öl unter dem Schraubstock, ein Ring vom Leimtopf, Ruß vom Löten. */
const STAINS: [number, number, number, number][] = [[-0.62, 0.1, 0.13, 0.9], [-0.95, 0.2, 0.09, 0.6], [0.66, 0.2, 0.1, 0.55], [0.3, -0.3, 0.12, 0.35], [1.02, -0.2, 0.1, 0.5]];

/** Bohle entlang X mit Stützpunkten alle 13 cm, damit Flecken und Griffstellen weich auslaufen. Mitte im Ursprung. */
function beam(kit: Kit, l: number, h: number, d: number, bevel: number): BufferGeometry {
  const y = h / 2, z = d / 2, b = bevel, n = Math.round(l / 0.13), third = z / 3;
  const profile: V2[] = [[-z, -y + b], [-z + b, -y], [z - b, -y], [z, -y + b], [z, y - b], [z - b, y], [third, y], [-third, y], [-z + b, y], [-z, y - b]];
  return kit.tube(Array.from({ length: n + 1 }, (_, i): V3 => [(i / n - 0.5) * l, 0, 0]), 0, { profile, normal: [0, 1, 0], crease: 30 });
}

function slab(kit: Kit): Object3D[] {
  const length = SIZE.x - 2 * (BOARD + GAP), out: Object3D[] = [];
  const total = PLANKS.reduce((s, [w]) => s + w, 0) + GAP * (PLANKS.length - 1);
  let z = -total / 2;
  PLANKS.forEach(([w, tone, sunk], i) => {
    const at: V3 = [0, TOP - sunk - SLAB / 2, z + w / 2], front = i === PLANKS.length - 1, cuts: BufferGeometry[] = [];
    const cut = (x: number, y: number, dz: number, size: V3, rotate: V3) => cuts.push(kit.place(kit.bevelBox(...size, { bevel: 0 }), { at: [x, y, dz], rotate }));
    if (front) {
      // Bankhakenlöcher und Kerben von Säge und Stechbeitel an der Vorderkante
      for (let k = 0; k < 7; k++) cut(-0.42 + k * 0.23, 0, -0.012, [0.024, 0.2, 0.024], [0, 0, 0]);
      for (const [x, d, a] of [[-0.47, 0.03, 3], [-0.445, 0.02, -2], [0.19, 0.026, 5], [0.62, 0.034, -4], [0.655, 0.018, 2], [0.98, 0.024, 8]]) cut(x, SLAB / 2, w / 2, [0.0045, d, d * 1.5], [45, a, 0]);
      cut(-0.18, SLAB / 2, w / 2 + 0.004, [0.05, 0.016, 0.02], [38, 0, 6]);
      cut(0.83, SLAB / 2 + 0.002, w / 2 + 0.002, [0.034, 0.016, 0.018], [42, 0, -8]);
    }
    const raw = beam(kit, length, SLAB, w, front ? 0.011 : 0.003), plank = cuts.length ? kit.refine(kit.csg.cut(raw, cuts, { crease: 30 }), 0.32) : raw;
    const g = wood(kit, kit.place(plank, { at }), tone, front ? 1 : 0.7, ([x, y, pz], n) => {
      if (n[1] < 0.5 && !(front && n[2] > 0.3 && y > UNDER + 0.03)) return 0;
      const spots = kit.noise(x * 5, y, pz * 9, 11);
      return front ? spots * 0.75 * Math.exp(-(((x - 0.05) / 0.75) ** 2)) + 0.1 : spots * 0.35 * Math.exp(-((x / 0.9) ** 2));
    });
    kit.paint(g, { dirt: 0.8, where: ([x, y, pz], n) => (n[1] > 0.5 || y > TOP - 0.02 ? Math.max(...STAINS.map(([sx, sz, r, k]) => k * Math.min(1, 1.6 - 1.6 * (Math.hypot(x - sx, (pz - sz) * 1.2) / r) ** 2))) : 0) });
    kit.uv(g, "grain", { along: "x", offset: [i * 1.7, i * 0.43] });
    out.push(kit.mesh(g, "holz"));
    z += w + GAP;
  });
  for (const s of sides) {
    const x = s * (SIZE.x / 2 - BOARD / 2), end = kit.board(BOARD, SLAB + 0.006, SIZE.z, { bevel: 0.012, tone: s * 0.06 });
    out.push(kit.mesh(kit.place(end, { at: [x, TOP - 0.0015 - (SLAB + 0.006) / 2, 0] }), "holz-dunkel"));
    // Holznägel halten die Hirnleiste auf der Feder
    out.push(kit.mesh(kit.merge([-0.32, -0.12, 0.1, 0.31].map((pz) => kit.place(kit.lathe([[0, 0], [0.011, 0], [0.011, 0.006], [0.009, 0.0075], [0, 0.0085]], { segments: 8, bevel: 0 }), { at: [x, TOP - 0.006, pz] }))), "holz"));
  }
  // Lager unter der Platte: Durch die Fugen fällt kein Licht
  out.push(kit.mesh(kit.place(kit.bevelBox(2.34, 0.012, 0.82, { bevel: 0 }), { at: [0, UNDER - 0.006, 0] }), "holz-dunkel"));
  return out;
}

/** Zarge vorn mit Ausschnitt, Schublade einen Spalt offen und leicht verkantet, ein Lappen hängt heraus. */
export const DRAWER = { w: 0.56, h: 0.108, y: 0.741, open: 0.052 } as const;
function drawer(kit: Kit): Object3D[] {
  const { w, h, open } = DRAWER, front = APRON.z + APRON.t / 2, d = 0.34;
  const box = (size: V3, at: V3, tone = 0) => kit.place(kit.board(...size, { bevel: 0.002, rim: 0, tone }), { at });
  // Kasten mit Schwalbenschwanz an den Seiten: helle Zinken im dunklen Vorderstück
  const tails = sides.flatMap((s) => [-0.034, 0, 0.034].map((y) => kit.place(kit.extrude([[-0.0085, 0], [0.0085, 0], [0.0125, 0.017], [-0.0125, 0.017]], { depth: 0.002, bevel: 0 }), { at: [s * (w / 2 - 0.0005), y, -0.02], rotate: [90 * s, s * 90, 0] })));
  const cup = kit.csg.cut(kit.lathe([[0, 0], [0.047, 0], [0.047, 0.006], [0.043, 0.017], [0.03, 0.026], [0, 0.029]], { segments: 22, bevel: 0, crease: 60 }), [kit.place(kit.lathe([[0, -0.01], [0.0425, -0.01], [0.0425, 0.005], [0.039, 0.014], [0.027, 0.0225], [0, 0.0255]], { segments: 22, bevel: 0 }), {}), kit.place(kit.bevelBox(0.12, 0.08, 0.05, { bevel: 0 }), { at: [0, 0, 0.047] })]);
  const rag = kit.tube([[0, 0.052, -0.045], [0.002, 0.06, -0.012], [0.003, 0.054, 0.013], [0.006, 0.004, 0.018], [-0.004, -0.05, 0.0165], [0.004, -0.098, 0.02]], 0, { bend: 0.012, bendSegments: 3, normal: [0, 1, 0], profile: [[-0.05, 0], [-0.03, 0.007], [-0.012, 0.001], [0.01, 0.009], [0.028, 0.002], [0.05, 0.005], [0.05, 0.002], [0.028, -0.002], [0.01, 0.005], [-0.012, -0.003], [-0.03, 0.003], [-0.05, -0.003]] as V2[], taper: (t) => 0.75 + 0.35 * t });
  const group = kit.group(
    kit.mesh(kit.merge(box([w, h, 0.022], [0, 0, 0], 0.06)), "holz"),
    kit.mesh(kit.merge(...sides.map((s) => box([0.013, h - 0.022, d], [s * (w / 2 - 0.009), -0.004, -d / 2 - 0.008])), box([w - 0.03, 0.008, d], [0, -h / 2 + 0.018, -d / 2 - 0.008])), "holz-dunkel"),
    kit.mesh(kit.merge(tails), "holz"),
    kit.mesh(kit.paint(kit.place(kit.place(cup, { rotate: [90, 0, 0] }), { at: [0, 0.012, 0.0105], scale: [1.25, 0.62, 0.85] }), { wear: 0.7 }), "messing"),
    kit.mesh(kit.place(rag, { at: [0.17, 0.002, 0] }), "stoff"),
    // Zollstock und Bleistift schauen über den Rand
    kit.mesh(kit.place(kit.board(0.2, 0.012, 0.016, { bevel: 0.001, rim: 0, tone: 0.6 }), { at: [-0.15, 0.052, -0.03], rotate: [0, 14, 4] }), "holz"),
  );
  group.position.set(0, DRAWER.y, front + open - 0.004);
  group.rotation.set(0.012, 0.022, 0);
  return [group];
}

function frame(kit: Kit): Object3D[] {
  const dark: BufferGeometry[] = [], pegs: BufferGeometry[] = [], h = UNDER - APRON.from, y = (UNDER + APRON.from) / 2, inner = LEG.x * 2 - LEG.w;
  // Beine: leicht gefast, unten bestoßen und dunkel vom Wischwasser
  for (const sx of sides) for (const sz of sides) {
    const at: V3 = [sx * LEG.x, (0.035 + UNDER) / 2, sz * LEG.z];
    dark.push(kit.place(wood(kit, kit.bevelBox(LEG.w, UNDER - 0.035, LEG.w, { bevel: 0.012, rim: 0 }), 0.05 * sx * sz, 0.95), { at }));
    dark.push(kit.place(wood(kit, kit.bevelBox(LEG.w + 0.038, 0.04, LEG.w + 0.038, { bevel: 0.01, rim: 0 }), -0.12, 0.9), { at: [at[0], 0.02, at[2]] }));
  }
  // Zargen
  const apron = kit.csg.cut(kit.bevelBox(inner - 0.002, h, APRON.t, { bevel: 0.004, rim: 0 }), kit.place(kit.bevelBox(DRAWER.w + 0.008, DRAWER.h + 0.007, 0.2, { bevel: 0 }), { at: [0, DRAWER.y - y, 0] }));
  dark.push(kit.place(wood(kit, apron, 0.02), { at: [0, y, APRON.z] }), kit.place(wood(kit, kit.bevelBox(inner - 0.002, h, APRON.t, { bevel: 0.004, rim: 0 }), 0), { at: [0, y, -APRON.z] }));
  for (const s of sides) dark.push(kit.place(wood(kit, kit.bevelBox(0.034, h, LEG.z * 2 - LEG.w, { bevel: 0.004, rim: 0 })), { at: [s * (LEG.x + 0.018), y, 0] }));
  // Querriegel mit durchgestecktem Zapfen: Stirnholz steht vorn aus dem Bein, ein Keil spreizt es
  for (const s of sides) {
    dark.push(kit.place(wood(kit, kit.bevelBox(0.05, 0.085, LEG.z * 2 - LEG.w + 0.01, { bevel: 0.005, rim: 0 })), { at: [s * LEG.x, 0.2, 0] }));
    for (const [ty, th] of [[0.2, 0.07], [y, 0.1]]) for (const sz of sides) {
      pegs.push(kit.place(kit.bevelBox(0.03, th, 0.02, { bevel: sz > 0 ? 0.003 : 0, rim: 0 }), { at: [s * LEG.x + 0.004 * s, ty, sz * (LEG.z + LEG.w / 2)] }));
    }
  }
  // Längsriegel, außen mit Keil gesichert
  for (const sz of sides) {
    dark.push(kit.place(wood(kit, kit.bevelBox(inner + 0.004, 0.08, 0.044, { bevel: 0.009, rim: 0 }), 0.06, 0.9), { at: [0, 0.226, sz * LEG.z] }));
    for (const s of sides) {
      pegs.push(kit.place(kit.bevelBox(0.052, 0.056, 0.03, { bevel: sz > 0 ? 0.004 : 0, rim: 0 }), { at: [s * (LEG.x + LEG.w / 2 + 0.018), 0.226, sz * LEG.z] }));
      pegs.push(kit.place(kit.extrude([[-0.006, -0.055], [0.006, -0.055], [0.01, 0.05], [-0.008, 0.05]], { depth: 0.016, bevel: 0, center: true }), { at: [s * (LEG.x + LEG.w / 2 + 0.017), 0.232, sz * LEG.z] }));
    }
  }
  for (const g of pegs) { kit.paint(g, { tone: 0.12 }); }
  const shelf = [0.17, 0.2, 0.16, 0.19].map((w, i, all): BufferGeometry => {
    const z = -0.366 + all.slice(0, i).reduce((s, v) => s + v + 0.004, 0) + w / 2;
    return kit.place(kit.board(2.26, 0.022, w, { bevel: 0.004, rim: 0, tone: [0, -0.16, 0.05, -0.08][i] }), { at: [0, SHELF - 0.011 - (i % 2) * 0.0015, z] });
  });
  return [kit.mesh(kit.merge(dark), "holz-dunkel"), kit.mesh(kit.merge(pegs), "holz"), kit.mesh(kit.merge(shelf), "holz-dunkel")];
}

/** Knochenleim: Nasen über der Zarge, eine Lache auf der Platte, dort steht der Topf. */
function glue(kit: Kit): Object3D {
  const z = SIZE.z / 2 - 0.001, runs = [[-0.36, 0.075, 0.011], [-0.335, 0.036, 0.008], [0.735, 0.055, 0.009]].map(([x, l, w]) => drip(kit, [x, TOP - 0.004, z], l, w));
  const pool = kit.place(kit.extrude(kit.curve([[0.05, 0], [0.036, 0.03], [0.004, 0.034], [-0.03, 0.04], [-0.052, 0.012], [-0.044, -0.026], [-0.008, -0.03], [0.03, -0.034]], 3), { depth: 0.0025, bevel: 0.001, segments: 1, rim: 0 }), { at: [-0.345, TOP - 0.0005, 0.41], rotate: [-90, 0, 0], scale: [1, 0.55, 1] });
  const g = kit.paint(kit.merge(...runs, pool), { tone: -0.1 });
  g.userData.painted = true;
  return kit.mesh(g, "papier");
}

export const bench = (kit: Kit): Object3D[] => [...slab(kit), ...frame(kit), ...drawer(kit), glue(kit)];
