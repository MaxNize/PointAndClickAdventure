// Die Pappen der Kulisse, von hinten nach vorn: Himmelsbahnen, drei Hügel mit Burg, Mond, Wolke, Sterne, Baum. Umrisse aus
// der Zeichnung (B 54–112). Alles ist geschnittene Wellpappe von 14 mm mit aufgeklebten Lagen von 7 mm, gemalt wird die
// Vorderseite (+Z). Maße im Raum, Ursprung hinten links auf Raumnull.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";
import { outline } from "./pfad.ts";

export const STAGE = 0.95, LEFT = 2.47, RIGHT = 7.13, MIDDLE = 4.8;
/** Tiefen der Ebenen. */
export const DEPTH = { sky: 0.07, dropA: 0.15, dropB: 0.22, far: 0.31, mid: 0.47, near: 0.66, moon: 0.775, cloud: 0.9, stars: 1.025, tree: 1.175 } as const;
export const HANG = { moon: 4.2, stars: 4.24, cloud: 4.3, drops: 4.5 } as const;

type Card = { z: number; depth?: number; tone: number; /** Kantenlänge der Teilung. Große Pappen brauchen sie, sonst ziehen Verdeckung und Farbe Streifen über die Fläche. */ grid?: number; /** Tönung oben. Läuft gerade von unten nach oben, sonst zeichnet sich die Teilung der Fläche ab. */ top?: number; wear?: number; turn?: number; about?: V2 };
/** Eine Pappe: Umriss in Metern, Vorderseite bemalt, Kanten angestoßen. */
export function card(kit: Kit, shape: readonly V2[], { z, depth = 0.014, tone, top, grid, wear = 0.55, turn = 0, about }: Card): BufferGeometry {
  let g = kit.paintWear(kit.extrude(shape, { depth, bevel: 0.0008, segments: 1, rim: 0 }), { amount: wear });
  if (grid) g = kit.refine(g, grid);
  g = kit.paint(g, { tone });
  if (top !== undefined) { const ys = shape.map((p) => p[1]), low = Math.min(...ys), high = Math.max(...ys); g = kit.paint(g, { tone: top, where: ([, y]) => (y - low) / (high - low) }); }
  if (turn && about) g = kit.place(kit.place(g, { at: [-about[0], -about[1], 0] }), { rotate: [0, 0, turn], at: [about[0], about[1], 0] });
  return kit.place(g, { at: [0, 0, z] });
}
export const pin = (kit: Kit, a: V3, b: V3, r = 0.0045): BufferGeometry => kit.paint(kit.tube([a, b], r, { radial: 5 }), { tone: 0.35 });

/** Latte auf der Rückseite, von a nach b in der Ebene. */
export const batten = (kit: Kit, a: V2, b: V2, z: number, wide = 0.045): BufferGeometry =>
  kit.place(kit.board(Math.hypot(b[0] - a[0], b[1] - a[1]), wide, 0.02, { bevel: 0.002, rim: 0 }), { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z - 0.011], rotate: [0, 0, (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI] });

// Hügel und Burg: x gedehnt auf die volle Breite, y überhöht
const hillX = (x: number) => LEFT + ((x - 600) / 720) * (RIGHT - LEFT), hillY = (y: number) => STAGE + (575 - y) * 0.0086;
const RIDGES = {
  far: "M600,486 Q660,456 724,476 Q800,440 880,470 Q950,446 1030,466 Q1110,438 1190,462 Q1260,446 1320,460",
  mid: "M600,508 Q690,470 780,498 Q860,462 960,492 Q1060,458 1150,490 Q1240,470 1320,488",
  near: "M600,536 Q700,502 800,530 Q900,508 1000,532 Q1110,502 1210,528 Q1270,514 1320,524",
};
const ridge = (name: keyof typeof RIDGES): V2[] => outline(RIDGES[name], 9).map(([x, y]) => [hillX(x), hillY(y)]);
const heightAt = (line: readonly V2[], x: number) => { const i = Math.max(1, line.findIndex((p) => p[0] >= x)), [a, b] = [line[i - 1], line[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };

/** Ein Hügel mit aufgeklebtem Grasstreifen: oben dem Kamm nach, unten von Hand in Zacken geschnitten. */
function hill(kit: Kit, name: keyof typeof RIDGES, z: number, tone: number, grass: { tone: number; deep: number; step: number }): Object3D[] {
  const line = ridge(name), random = kit.rng(name), count = Math.round((RIGHT - LEFT) / grass.step), up: V2[] = [], down: V2[] = [];
  for (let i = 0; i <= count; i++) {
    const x = LEFT + 0.004 + ((RIGHT - LEFT - 0.008) * i) / count, y = heightAt(line, x);
    up.push([x, y + 0.006]);
    down.push([x + (i > 0 && i < count ? (random() - 0.5) * grass.step * 0.6 : 0), y - grass.deep * (i % 2 ? 0.35 + 0.2 * random() : 0.8 + 0.4 * random())]);
  }
  const posts = [2.62, 3.75, 4.9, 6.05, 6.98], bar = Math.min(...line.map((p) => p[1])) - 0.14;
  return [
    kit.mesh(kit.merge(card(kit, [[LEFT, STAGE + 0.004], ...line, [RIGHT, STAGE + 0.004]], { z, tone: tone - 0.34, top: tone + 0.02, grid: 0.5 }), card(kit, [...up, ...down.reverse()], { z: z + 0.0145, depth: 0.007, tone: grass.tone, wear: 0.4 })), "pappe"),
    kit.mesh(kit.merge(...posts.map((x) => batten(kit, [x, STAGE + 0.005], [x, heightAt(line, x) - 0.05], z)), batten(kit, [LEFT + 0.04, bar], [RIGHT - 0.04, bar], z - 0.021), batten(kit, [LEFT + 0.04, STAGE + 0.03], [RIGHT - 0.04, STAGE + 0.03], z - 0.021)), "holz"),
  ];
}

/** Burg auf dem hinteren Hügel. Das Fenster ist nur ein Loch, dahinter leuchtet der Abendhimmel. */
function castle(kit: Kit): Object3D[] {
  const base: V2 = [hillX(1052), hillY(472)], s = 0.0096, at = ([x, y]: V2): V2 => [base[0] + (x - 1055) * s, base[1] + (468 - y) * s];
  const body = outline("M1024,476 L1024,446 L1027,446 L1027,449 L1030,449 L1030,446 L1033,446 L1033,449 L1036,449 L1036,446 L1039,446 L1039,455 L1042,455 L1042,452 L1045,452 L1045,455 L1048,455 L1048,441 L1064,441 L1064,455 L1067,455 L1067,452 L1070,452 L1070,455 L1073,455 L1073,446 L1076,446 L1076,449 L1079,449 L1079,446 L1082,446 L1082,449 L1086,449 L1086,476 Z").map(at);
  const roof = outline("M1045.5,441 L1056,424 L1066.5,441 Z").map(at), hole = kit.circle(0.026, 12, at([1056, 447])), door = outline("M1051,476 L1051,464 Q1051,459 1056,459 Q1061,459 1061,464 L1061,476 Z", 4).map(at);
  const z = DEPTH.far - 0.02, wall = kit.extrude({ outline: body, holes: [hole] }, { depth: 0.014, bevel: 0.0008, segments: 1, rim: 0 }), mast = at([1056, 424]);
  const flag = [[0, 0.075], [0.1, 0.05], [0, 0.025]].map(([x, y]): V2 => [mast[0] + x, mast[1] + y]);
  return [
    kit.mesh(kit.merge(
      kit.place(kit.paint(kit.paint(kit.paintWear(wall, { amount: 0.6 }), { tone: -0.06 }), { tone: 0.14, where: ([x]) => (x - base[0]) * 3 }), { at: [0, 0, z] }),
      card(kit, roof, { z: z + 0.0145, depth: 0.007, tone: -0.45 }), card(kit, door, { z: z + 0.0145, depth: 0.004, tone: -0.7 }),
      card(kit, flag, { z: z + 0.006, depth: 0.003, tone: 0.42, wear: 0.2 }),
    ), "pappe"),
    kit.mesh(kit.tube([[mast[0], mast[1] - 0.06, z + 0.004], [mast[0], mast[1] + 0.09, z + 0.004]], 0.0035, { radial: 5 }), "holz"),
  ];
}

/** Himmel: hinten der leuchtende Horizont, davor zwei gemalte Bahnen mit Wolkenkante, die nach oben ins Violett gehen. */
function sky(kit: Kit): Object3D[] {
  const plate = kit.refine(kit.place(kit.bevelBox(RIGHT - LEFT, 2.7, 0.008, { bevel: 0 }), { at: [MIDDLE, 2.85, DEPTH.sky] }), 0.35), glow = kit.part("kulisse-himmel", kit.mesh(kit.paint(kit.paint(plate, { tone: 0.55 }), { tone: -1, where: ([, y]) => (y - 2) / 0.75 }), "himmel", { castShadow: false }));
  // Der Himmel leuchtet selbst, auf ihm sähe man den Lichtkreis des Verfolgers nicht. Im Stück deckt ihn deshalb eine gemalte Pappe ab (licht.json).
  const painted = kit.refine(kit.place(kit.bevelBox(RIGHT - LEFT, 2.7, 0.006, { bevel: 0 }), { at: [MIDDLE, 2.85, DEPTH.sky + 0.012] }), 0.35), matt = kit.part("kulisse-himmel-matt", kit.mesh(kit.paint(kit.paint(painted, { tone: 0.35 }), { tone: -0.7, where: ([, y]) => (y - 2) / 0.9 }), "pappe", { castShadow: false }));
  glow.userData.glow = 0.85;
  const band = (z: number, low: number, bumps: readonly [x: number, w: number, h: number][], tone: number, top: number, trim: number) => {
    const edge: V2[] = [];
    for (const [x, w, h] of bumps) for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI; edge.push([x + w * (0.5 - Math.cos(a) / 2), low - Math.sin(a) ** 0.8 * h]); }
    const shape: V2[] = [[LEFT, HANG.drops], [LEFT, low], ...edge.filter((p) => p[0] > LEFT + 0.01 && p[0] < RIGHT - 0.01), [RIGHT, low], [RIGHT, HANG.drops]];
    const under = edge.filter((p) => p[0] > LEFT + 0.03 && p[0] < RIGHT - 0.03), rim: V2[] = [...under.map(([x, y]): V2 => [x, y + 0.004]), ...[...under].reverse().map(([x, y]): V2 => [x, Math.max(y + 0.012, low + 0.012 - (low - y) * 0.55)])];
    return [kit.mesh(kit.merge(card(kit, shape, { z, depth: 0.007, tone, top, wear: 0.3, grid: 0.7 }), card(kit, rim, { z: z + 0.0075, depth: 0.004, tone: trim, wear: 0.4 })), "pappe"),
      kit.mesh(kit.merge(batten(kit, [LEFT + 0.02, HANG.drops - 0.03], [RIGHT - 0.02, HANG.drops - 0.03], z, 0.06), batten(kit, [3.4, low + 0.06], [3.4, HANG.drops - 0.07], z), batten(kit, [6.2, low + 0.06], [6.2, HANG.drops - 0.07], z)), "holz")];
  };
  return [glow, matt,
    ...band(DEPTH.dropA, 2.94, [[2.2, 0.62, 0.12], [2.76, 0.94, 0.25], [3.6, 0.44, 0.1], [3.98, 0.7, 0.2], [4.6, 1.02, 0.3], [5.54, 0.5, 0.12], [5.96, 0.86, 0.24], [6.74, 0.7, 0.14]], 0.16, -0.22, 0.42),
    ...band(DEPTH.dropB, 3.36, [[2.1, 0.8, 0.2], [2.82, 0.5, 0.1], [3.24, 1.0, 0.27], [4.16, 0.6, 0.14], [4.7, 0.42, 0.08], [5.05, 1.05, 0.26], [6.02, 0.55, 0.12], [6.5, 1.0, 0.24]], -0.2, -0.58, 0.02),
  ];
}

const STAR = outline("M0,-16 L4.4,-5.4 L15.2,-4.9 L6.8,2.2 L9.4,12.9 L0,6.8 L-9.4,12.9 L-6.8,2.2 L-15.2,-4.9 L-4.4,-5.4 Z");
/** Ort, Größe und Schräglage der acht Sterne, der letzte hängt neben dem Mond. */
const STARS: readonly [x: number, y: number, size: number, turn: number][] = [[3.42, 3.2, 0.135, -7], [3.8, 2.78, 0.115, 9], [4.17, 3.24, 0.155, 4], [4.55, 2.6, 0.12, -12], [4.93, 3.1, 0.145, 8], [5.3, 2.7, 0.12, -5], [5.62, 3.22, 0.145, 11], [5.86, 2.6, 0.11, -9]];

/** Goldfolie auf einem Stern, zur Mitte hin gefaltet: Jede Zacke hat zwei Flächen, die beim Pendeln abwechselnd aufblitzen. */
function foil(size: number): BufferGeometry {
  const points = [0, 0, size * 0.13, ...STAR.flatMap(([x, y]) => [(x / 16) * size, (-y / 16) * size, 0])], n = STAR.length;
  const g = finish({ points, index: Array.from({ length: n }, (_, i) => [0, 1 + ((i + 1) % n), 1 + i]).flat() }, { crease: 4 });
  g.userData.painted = true;
  return g;
}

/** Sterne an ihren Fäden. Jeder hängt an einem eigenen Gelenk an der Zugstange. */
export function stars(kit: Kit): Object3D[] {
  const cut = (x: number, y: number, size: number) => STAR.map((p): V2 => [x + (p[0] / 16) * size, y - (p[1] / 16) * size]);
  return STARS.map(([x, y, size, turn], i) => {
    const drop = y - HANG.stars, about: V2 = [0, drop];
    return kit.pivot(`stern-${i + 1}`, [x, HANG.stars, DEPTH.stars], kit.mesh(kit.merge(
      card(kit, cut(0, drop, size * 1.14), { z: -0.008, depth: 0.007, tone: 0.22, wear: 0.3, turn: turn + 3, about }),
      card(kit, cut(0, drop, size), { z: 0, depth: 0.007, tone: 0.5, wear: 0.3, turn, about }),
      pin(kit, [0, drop + size * 0.86, 0.001], [0, 0.07, 0.001]),
    ), "pappe"), kit.mesh(kit.place(kit.place(foil(size * 0.9), { rotate: [0, 0, turn] }), { at: [0, drop, 0.0075] }), "gold"));
  });
}

/** Der Mond im Profil mit geschlossenem Auge. Hängt an zwei Fäden, die sich am Gelenk treffen. */
export function moon(kit: Kit): Object3D {
  const s = 0.0062, y = 3.16 - HANG.moon, at = ([a, b]: V2): V2 => [(a - 1230) * s, y - (b - 262) * s];
  const face = outline("M1222,222 A40,40 0 1 0 1262,284 Q1248,288 1238,282 L1232,276 Q1236,270 1231,266 Q1222,252 1226,238 Q1226,228 1222,222 Z", 4, 14).map(at), back = face.map(([a, b]): V2 => [a * 1.05 + 0.012, y + (b - y) * 1.05 - 0.01]);
  const arc = (d: string, w: number): V2[] => { const p = outline(d, 5).map(at); return [...p, ...[...p].reverse().slice(1, -1).map(([a, b], i): V2 => [a, b - w * Math.sin((Math.PI * (i + 1)) / 5)])]; };
  // Auge und Mund sind ausgeschnitten, dahinter sieht man die kupferne Lage
  const front = kit.extrude({ outline: face, holes: [arc("M1207,247 Q1214,255 1222,248", 0.02), arc("M1214,280 Q1224,290 1234,282", 0.02)] }, { depth: 0.014, bevel: 0.0008, segments: 1, rim: 0 });
  return kit.pivot("mond", [6.14, HANG.moon, DEPTH.moon], kit.mesh(kit.merge(
    card(kit, back, { z: -0.008, depth: 0.007, tone: 0.25 }), kit.place(kit.paint(kit.refine(kit.paintWear(front, { amount: 0.12 }), 0.16), { tone: 0.97 }), { at: [0, 0, 0] }),
    pin(kit, [-0.09, y + 0.215, 0.007], [0, 0, 0.007]), pin(kit, [0.012, y + 0.12, 0.007], [0, 0, 0.007]), pin(kit, [0, 0, 0.007], [0, 0.05, 0.007]),
  ), "pappe"));
}

/** Pappwolke an zwei Fäden, zwei Lagen: vorn der helle Bauch, dahinter der Schatten. */
function cloud(kit: Kit): Object3D[] {
  const s = 0.0062, c: V2 = [3.68, 2.42], at = ([x, y]: V2): V2 => [c[0] + (x - 706) * s, c[1] - (y - 400) * s], shape = outline("M642,420 Q636,398 664,398 Q672,376 700,382 Q720,366 742,382 Q770,380 770,404 Q774,424 748,424 L662,424 Q644,424 642,420 Z", 5).map(at);
  const puff = outline("M650,419 Q646,403 668,404 Q680,388 700,393 Q716,381 734,392 Q756,392 757,406 Q758,419 744,419 L664,419 Q652,419 650,419 Z", 5).map(at), z = DEPTH.cloud;
  const cords = [676, 736].map((x, i) => { const [a, b] = at([x, i ? 379 : 385]); return pin(kit, [a, b - 0.05, z - 0.004], [a, HANG.cloud + 0.05, z - 0.004]); });
  return [kit.mesh(kit.merge(card(kit, shape, { z, tone: 0.14, top: 0.3, wear: 0.3 }), card(kit, puff, { z: z + 0.0145, depth: 0.007, tone: 0.36, top: 0.62, wear: 0.12 }), ...cords), "pappe"), kit.mesh(batten(kit, [c[0] - 0.33, c[1] - 0.06], [c[0] + 0.33, c[1] - 0.06], z), "holz")];
}

/** Der Pappbaum mit seiner Stütze. Krone aus drei Lagen, die Furchen sind aufgeklebte Bögen. */
function tree(kit: Kit): Object3D[] {
  const at = ([x, y]: V2): V2 => [6.07 + (x - 1218) * 0.0056, STAGE + (575 - y) * (y > 470 ? 0.0088 : 0.0062) + (y > 470 ? 0 : 0.273)], z = DEPTH.tree;
  const body = outline("M1192,575 L1194,470 Q1152,472 1150,440 Q1150,410 1178,406 Q1180,376 1214,372 Q1246,370 1254,398 Q1284,404 1284,436 Q1284,470 1244,470 L1246,575 Z", 6).map(at);
  const leaf = (cx: number, cy: number, r: number, bumps: number, turn: number): V2[] => Array.from({ length: bumps * 5 }, (_, i): V2 => { const a = (i / (bumps * 5)) * Math.PI * 2, q = r * (1 + 0.13 * Math.abs(Math.sin((a * bumps) / 2 + turn))); return at([cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.86]); });
  const slit = (d: string): V2[] => { const p = outline(d, 5).map(at); return [...p, ...[...p].reverse().slice(1, -1).map(([a, b], i): V2 => [a, b - 0.02 * Math.sin((Math.PI * (i + 1)) / 5)])]; };
  const foot: V3 = [6.46, STAGE + 0.02, z - 0.36], top: V3 = [6.16, 2.16, z - 0.012], sack: [number, number][] = [[0, 0], [0.06, 0], [0.085, 0.03], [0.08, 0.08], [0.045, 0.125], [0.02, 0.14], [0.03, 0.165], [0, 0.17]];
  return [
    kit.mesh(kit.merge(
      card(kit, body, { z, tone: -0.55, top: -0.45, wear: 0.35 }),
      card(kit, leaf(1190, 436, 31, 6, 0.4), { z: z + 0.0145, depth: 0.007, tone: -0.46, wear: 0.12 }), card(kit, leaf(1248, 432, 28, 6, 1.2), { z: z + 0.0145, depth: 0.007, tone: -0.43, wear: 0.12 }), card(kit, leaf(1217, 402, 25, 5, 0), { z: z + 0.022, depth: 0.007, tone: -0.42, top: -0.33, wear: 0.12 }),
      ...["M1176,434 Q1188,420 1204,430", "M1206,404 Q1220,390 1236,402", "M1236,436 Q1252,422 1268,434"].map((d, i) => card(kit, slit(d), { z: z + (i === 1 ? 0.0295 : 0.022), depth: 0.004, tone: -0.75, wear: 0.1 })),
      ...[[1206, 520], [1222, 505], [1234, 530]].map(([x, y]) => card(kit, [at([x - 2.2, y + 34]), at([x + 1.6, y + 32]), at([x + 2.4, y - 22]), at([x - 1.2, y - 26])], { z: z + 0.0145, depth: 0.004, tone: -0.78, wear: 0.2 })),
    ), "pappe"),
    kit.mesh(kit.merge(batten(kit, [5.99, STAGE + 0.01], [5.99, 2.3], z), batten(kit, [6.15, STAGE + 0.01], [6.15, 2.34], z), batten(kit, [5.8, 2.2], [6.34, 2.2], z - 0.021), kit.tube([foot, top], 0.017, { radial: 6 }), kit.place(kit.board(0.09, 0.025, 0.44, { bevel: 0.002, rim: 0 }), { at: [6.42, STAGE + 0.0135, z - 0.22] })), "holz"),
    kit.mesh(kit.merge(kit.place(kit.lathe(sack, { segments: 10, bevel: 0 }), { at: [6.42, STAGE + 0.03, z - 0.3], rotate: [0, 0, 6] }), kit.place(kit.lathe(sack, { segments: 10, bevel: 0 }), { at: [6.4, STAGE + 0.028, z - 0.13], rotate: [0, 40, -9], scale: 0.85 })), "leder"),
  ];
}

export const scenery = (kit: Kit): Object3D[] => [
  ...sky(kit), ...castle(kit), ...hill(kit, "far", DEPTH.far, 0.3, { tone: 0.46, deep: 0.035, step: 0.13 }),
  ...hill(kit, "mid", DEPTH.mid, 0.06, { tone: 0.24, deep: 0.055, step: 0.085 }), ...hill(kit, "near", DEPTH.near, -0.24, { tone: -0.02, deep: 0.075, step: 0.07 }),
  ...cloud(kit), ...tree(kit),
];
