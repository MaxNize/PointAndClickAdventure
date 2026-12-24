// Wände, Holzsockel, Stuck, Gesims und Decke des Saals, dazu das Bühnenhaus aus Ziegeln hinter der Portalwand.
import { ShapeUtils, Vector2, type BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { archPath, strip } from "./leiste.ts";
import { DOOR, FRONT, HEIGHT, LAMBRIS, near, onWall, own, PORTAL, STAGE, SUNK, THICK, WALLS, WIDTH, type Wall } from "./plan.ts";

/** Gelbliche Töne sitzen am Stuck, die Wand bleibt eine Farbe. */
const PLASTER = -0.12, STUCCO = 0.22;
const spread = (from: number, to: number, max: number, also: readonly number[] = []): number[] => {
  const marks = [from, ...also.filter((v) => v > from && v < to), to].sort((a, b) => a - b);
  return marks.flatMap((a, i) => { const b = marks[i + 1]; if (b === undefined) return [a]; const n = Math.max(1, Math.round((b - a) / max)); return Array.from({ length: n }, (_, k) => a + ((b - a) * k) / n); });
};

/** Senkrechte Fläche im Raster, `skip` lässt Felder für Öffnungen weg. Zeigt nach +z. */
export function sheet(xs: readonly number[], ys: readonly number[], skip: (x: number, y: number) => boolean = () => false, out: (x: number, y: number) => number = () => 0, crease = 50): BufferGeometry {
  const points: number[] = [], index: number[] = [], w = xs.length;
  for (const y of ys) for (const x of xs) points.push(x, y, out(x, y));
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < w - 1; i++) {
    if (skip((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2)) continue;
    const a = j * w + i;
    if ((i + j) % 2) index.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); else index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
  }
  return finish({ points, index }, { crease });
}

/** Putz: ruhig, oben verrußt, an zwei, drei Stellen ausgebessert. `patches`: [x, y, Radius, Tönung]. */
export function plaster(kit: Kit, g: BufferGeometry, patches: readonly (readonly [number, number, number, number])[] = []): BufferGeometry {
  kit.paint(g, { tone: PLASTER });
  kit.paint(g, { dirt: 0.5, where: ([, y]) => Math.max(0, (y - 4.6) / 1.6) });
  kit.paint(g, { dirt: 0.35, where: ([, y]) => near(y, LAMBRIS, 0.5) });
  for (const [x, y, r, tone] of patches) kit.paint(g, { tone, where: ([a, b]) => Math.min(1, 1.6 * Math.max(0, 1 - Math.hypot(a - x, (b - y) * 1.3) / r)) });
  return own(g);
}

/** Körper hinter der Wandfläche: hält Licht und Blicke ab, von innen unsichtbar. */
const body = (kit: Kit, shape: readonly V2[]) => kit.place(kit.extrude(shape, { depth: THICK, bevel: 0, rim: 0 }), { at: [0, 0, -THICK - 0.002] });

const low = -SUNK, [d0, d1] = [DOOR.at - DOOR.half, DOOR.at + DOOR.half], [h0, h1] = PORTAL.hole, slant = WALLS.left.length + 0.18;
export function walls(kit: Kit): BufferGeometry[] {
  const rows = spread(low, HEIGHT, 0.42, [1, DOOR.height]);
  const door = (x: number, y: number) => x > d0 && x < d1 && y < DOOR.height;
  return [
    onWall(kit, WALLS.portal, plaster(kit, sheet(spread(1.5, 8.1, 0.42, [h0, h1]), spread(low, HEIGHT, 0.42, [PORTAL.top]), (x, y) => x > h0 && x < h1 && y < PORTAL.top))),
    onWall(kit, WALLS.left, plaster(kit, sheet(spread(0, slant, 0.4, [d0, d1]), rows, door), [[2.6, 2.2, 0.55, 0.22], [0.5, 4.3, 0.7, -0.3]])),
    onWall(kit, WALLS.right, plaster(kit, sheet(spread(-0.18, WALLS.right.length, 0.4), rows), [[2.3, 3.7, 0.8, -0.3], [0.7, 2.5, 0.5, 0.2]])),
    onWall(kit, WALLS.leftSide, plaster(kit, sheet(spread(0, 2.1, 0.42), rows), [[1.2, 2.4, 0.6, 0.2]])),
    onWall(kit, WALLS.rightSide, plaster(kit, sheet(spread(0, 2.1, 0.42), rows), [[0.8, 3.2, 0.7, -0.3]])),
  ];
}

/** Die Körper hinter allen Wänden. Eigenes Netz: Im Netz der Wände nähmen ihre Rückseiten dem Boden den Platz darin. */
export const wallBodies = (kit: Kit): BufferGeometry[] => [
  onWall(kit, WALLS.portal, body(kit, [[1.4, low], [h0, low], [h0, PORTAL.top], [h1, PORTAL.top], [h1, low], [8.2, low], [8.2, HEIGHT], [1.4, HEIGHT]])),
  onWall(kit, WALLS.left, body(kit, [[-0.05, low], [d0, low], [d0, DOOR.height], [d1, DOOR.height], [d1, low], [slant, low], [slant, HEIGHT], [-0.05, HEIGHT]])),
  onWall(kit, WALLS.right, body(kit, [[-0.18, low], [3.27, low], [3.27, HEIGHT], [-0.18, HEIGHT]])),
  ...[WALLS.leftSide, WALLS.rightSide].map((w) => onWall(kit, w, body(kit, [[0, low], [2.1, low], [2.1, HEIGHT], [0, HEIGHT]]))),
].map(own);

/** Bühnenhaus: rohe Ziegel, verstaubt und dunkel. */
export function house(kit: Kit): BufferGeometry[] {
  const [x0, x1] = STAGE.house, rows = spread(STAGE.h - 0.05, HEIGHT, 0.6), depth = PORTAL.z - THICK;
  const brick = (g: BufferGeometry) => kit.uv(own(kit.paint(kit.paint(g, { dirt: 0.75, tone: -0.9 }), { dirt: 0.2, where: ([, y]) => Math.max(0, 1 - (y - 0.9) / 0.6) })), "wall");
  return [
    brick(sheet(spread(x0, x1, 0.6), rows)),
    kit.place(brick(sheet(spread(0, depth, 0.6), rows)), { at: [x0, 0, depth], rotate: [0, 90, 0] }), kit.place(brick(sheet(spread(0, depth, 0.6), rows)), { at: [x1, 0, 0], rotate: [0, -90, 0] }),
  ];
}
/** Außenhaut des Bühnenhauses. */
export const houseShell = (kit: Kit): BufferGeometry[] => { const [x0, x1] = STAGE.house, box = (w: number, d: number, x: number, z: number) => kit.place(kit.bevelBox(w, HEIGHT + SUNK, d, { bevel: 0 }), { at: [x, (HEIGHT - SUNK) / 2, z] }); return [box(x1 - x0 + 0.24, 0.1, (x0 + x1) / 2, -0.06), box(0.1, 1.5, x0 - 0.055, 0.74), box(0.1, 1.5, x1 + 0.055, 0.74)]; };

/** Raumfläche wenige Zentimeter über die Wände hinaus, für Unterboden und Dach. */
const PLATE: readonly V2[] = [[2.35, -0.1], [7.24, -0.1], [8.2, 1.62], [9.7, 4.47], [9.7, FRONT], [-0.1, FRONT], [-0.1, 4.47], [1.4, 1.62]];
export const plate = (kit: Kit, y: number, thick: number) => kit.place(kit.extrude(PLATE.map(([x, z]): V2 => [x, -z]), { depth: thick, bevel: 0, rim: 0 }), { at: [0, y, 0], rotate: [-90, 0, 0] });

/** Wege im Grundriss (x, −z), Raum links: hinten nach vorn die linke Seite, vorn nach hinten die rechte. */
const along = (wall: Wall, s: number): V2 => { const a = (wall.turn * Math.PI) / 180; return [wall.at[0] + s * Math.cos(a), -(wall.at[1] - s * Math.sin(a))]; };
const BACK_LEFT = along(WALLS.left, WALLS.left.length + 0.16), BACK_RIGHT = along(WALLS.right, -0.16);
const RIGHT_SIDE: V2[] = [[WIDTH, -FRONT], [WIDTH, -4.5], BACK_RIGHT], LEFT_SIDE: V2[] = [BACK_LEFT, [0, -4.5], [0, -FRONT]];
/** Aufgesetztes Brett oder Füllung, hinten offen: Schräge ringsum und ein schmaler Rand, an dem die Kante blank wird. */
function raised(kit: Kit, w: number, h: number, depth: number, slope: number, tone = 0): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (const [inset, z] of [[0, 0], [slope, depth], [slope + 0.012, depth]]) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) points.push(x * (w / 2 - inset), y * (h / 2 - inset), z);
  for (const k of [0, 4]) for (let i = 0; i < 4; i++) { const a = k + i, b = k + ((i + 1) % 4); index.push(a, b, b + 4, a, b + 4, a + 4); }
  index.push(8, 9, 10, 8, 10, 11);
  return kit.paint(kit.uv(finish({ points, index }, { crease: 20 }), "grain", { along: w > h ? "x" : "y", offset: [w * 7 + tone * 3, h * 5] }), { tone });
}
const flat = (kit: Kit, g: BufferGeometry) => kit.place(g, { rotate: [-90, 0, 0] });

/** Holzsockel: Fußleiste, Rahmen mit abgeplatteten Füllungen, oben eine Leiste, an der seit Jahren Hände entlangstreichen. */
export function lambris(kit: Kit): BufferGeometry[] {
  const [a, b] = [along(WALLS.left, DOOR.at + DOOR.frame), along(WALLS.left, DOOR.at - DOOR.frame)], runs: V2[][] = [[BACK_LEFT, a], [b, [0, -4.5], [0, -FRONT]], RIGHT_SIDE];
  const foot: V2[] = [[0.02, -0.03], [0.052, -0.03], [0.052, 0.12], [0.04, 0.135], [0.036, 0.155], [0.02, 0.16]], rail: V2[] = [[0.02, 0.97], [0.042, 0.972], [0.046, 0.99], [0.068, 1.008], [0.072, 1.022], [0.068, 1.04], [0.05, 1.05], [-0.002, 1.055]];
  const strips = runs.flatMap((run) => [strip(run, foot, { step: 0.5, caps: true }), kit.paint(strip(run, rail, { step: 0.22, caps: true }), { wear: 0.85, where: (p, n) => (n[2] > 0.3 || p[2] > 1.02 ? 0.55 + 0.45 * kit.noise(p[0] * 3, p[1] * 3, 2) : 0.15) })].map((g) => flat(kit, own(kit.uv(g, "grain", { along: Math.abs(run[0][0] - run[1][0]) > 0.6 ? "x" : "y" })))));
  const [d0, d1] = [DOOR.at - DOOR.frame, DOOR.at + DOOR.frame], L = WALLS.left.length;
  const fields: [Wall, number, number, number][] = [[WALLS.left, 0, d0, 2], [WALLS.left, d1, L + 0.1, 2], [WALLS.leftSide, 0, 2.1, 4], [WALLS.right, -0.1, L, 6], [WALLS.rightSide, 0, 2.1, 4]];
  const panels = fields.flatMap(([wall, from, to, n]) => {
    const w = (to - from) / n, stile = 0.085, out: BufferGeometry[] = [], put = (g: BufferGeometry, at: V3) => out.push(onWall(kit, wall, kit.place(g, { at })));
    put(kit.bevelBox(to - from, 0.94, 0.01, { bevel: 0 }), [(from + to) / 2, 0.52, 0.007]);
    for (const [y, h] of [[0.2, 0.1], [0.93, 0.1]] as const) put(raised(kit, to - from, h, 0.022, 0.007), [(from + to) / 2, y, 0.011]);
    for (let i = 0; i <= n; i++) put(raised(kit, i % n ? stile : stile * 0.75, 0.64, 0.02, 0.007, ((i * 23) % 7) * 0.05 - 0.15), [from + i * w + (i ? (i === n ? -0.032 : 0) : 0.032), 0.565, 0.0115]);
    // Füllung: flache Pyramide mit breiter Schräge
    for (let i = 0; i < n; i++) put(raised(kit, w - stile - 0.02, 0.6, 0.014, 0.045, ((i * 37) % 5) * 0.08 - 0.16), [from + (i + 0.5) * w, 0.565, 0.0125]);
    return out;
  });
  return [...strips, ...panels];
}

const CORNICE: readonly V2[] = [[0, 5.03], [0.03, 5.03], [0.032, 5.09], [0.044, 5.1], [0.044, 5.165], [0.058, 5.175], [0.066, 5.2], [0.07, 5.205], [0.07, 5.275], [0.142, 5.285], [0.15, 5.295], [0.15, 5.35], [0.162, 5.358], [0.176, 5.385], [0.2, 5.41], [0.2, 5.432], [0, 5.455]];
const COVE: readonly V2[] = [[0, 5.7], [0.03, 5.705], [0.034, 5.74], [0.02, 5.75], ...[0.25, 0.5, 0.75, 1].map((k): V2 => { const t = (k * Math.PI) / 2; return [0.02 + 0.42 * (1 - Math.cos(t)), 5.75 + 0.43 * Math.sin(t)]; })];

/** Gesims mit Zahnschnitt, Hohlkehle zur Decke, Stuckrahmen auf den Wänden, Pilaster an den Knicken. */
export function stucco(kit: Kit): { plaster: BufferGeometry[]; gold: BufferGeometry[] } {
  const loop = [...RIGHT_SIDE, ...LEFT_SIDE], dress = (g: BufferGeometry) => own(kit.paint(kit.paint(kit.paint(g, { tone: STUCCO }), { wear: 0.35, where: (p) => Math.max(0, kit.noise(p[0] * 5, p[1] * 5, p[2] * 5) * 1.6 - 0.8) }), { dirt: 0.55, where: (_, n) => Math.max(0, n[1]) * 0.8 }));
  const parts = [dress(flat(kit, strip(loop, CORNICE, { step: 0.7, caps: true }))), dress(flat(kit, strip(loop, COVE, { step: 1.2 })))], gold: BufferGeometry[] = [];
  const tooth = kit.place(sheet([-0.032, 0.032], [5.21, 5.27]), { at: [0, 0, 0.122] }), cheek = [[-0.032, -90], [0.032, 90]].map(([x, turn]) => kit.place(sheet([0, 0.055], [5.21, 5.27]), { at: [x, 0, turn < 0 ? 0.067 : 0.122], rotate: [0, turn, 0] })), under = kit.place(sheet([-0.032, 0.032], [0, 0.055]), { at: [0, 5.21, 0.067], rotate: [90, 0, 0] }), dentil = kit.merge(tooth, ...cheek, under);
  for (const [wall, from, to] of [[WALLS.portal, 1.72, 7.9], [WALLS.left, 0.05, 3.2], [WALLS.right, 0.03, 3.17], [WALLS.leftSide, 0.05, 2.08], [WALLS.rightSide, 0.03, 2.05]] as [Wall, number, number][]) {
    const n = Math.round((to - from) / 0.125);
    parts.push(own(onWall(kit, wall, kit.paint(kit.merge(...Array.from({ length: n + 1 }, (_, i) => kit.place(dentil, { at: [from + ((to - from) * i) / n, 0, 0] }))), { tone: STUCCO }))));
  }
  // Rahmen mit Rundbogen auf beiden Schrägwänden, innen ein vergoldeter Stab
  const frame: V2[] = [[0, 0], [0.004, 0.016], [0.022, 0.022], [0.034, 0.036], [0.052, 0.036], [0.062, 0.02], [0.07, 0.01], [0.1, 0.008], [0.106, 0]], bead: V2[] = [[0.074, 0.006], [0.076, 0.016], [0.084, 0.02], [0.092, 0.016], [0.094, 0.006]];
  const shell = scallop(kit), panel = (wall: Wall, x0: number, x1: number, top: number) => {
    const spring = top - (x1 - x0) / 2, y0 = LAMBRIS + 0.16, ring = archPath(x0, x1, y0, spring, top, 20);
    // An der Tür setzt der Rahmen aus und stößt an ihre Einfassung
    const path: V2[] = wall === WALLS.left ? [[DOOR.at + DOOR.frame, y0], ...ring.slice(1), [x0, y0], [DOOR.at - DOOR.frame, y0]] : ring, closed = wall !== WALLS.left;
    parts.push(onWall(kit, wall, dress(strip(path, frame, { closed, step: 0.6, caps: !closed }))), onWall(kit, wall, dress(kit.place(shell, { at: [(x0 + x1) / 2, top - 0.05, 0.02] }))));
    gold.push(own(onWall(kit, wall, kit.paint(strip(path, bead, { closed, step: 0.6 }), { wear: 0.55, where: (p) => kit.noise(p[0] * 7, p[1] * 7, 3) }))));
  };
  panel(WALLS.left, 0.3, 2.92, 4.72); panel(WALLS.right, 0.3, 2.92, 4.72);
  // Schmale Felder neben dem Portal und an den geraden Seiten
  const side = (wall: Wall, x0: number, x1: number, y0: number, y1: number) => { const path: V2[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; parts.push(onWall(kit, wall, dress(strip(path, frame, { closed: true, step: 0.8 })))); gold.push(own(onWall(kit, wall, kit.paint(strip(path, bead, { closed: true, step: 0.8 }), { wear: 0.5, where: (p) => kit.noise(p[0] * 7, p[1] * 7, 5) })))); };
  side(WALLS.leftSide, 0.3, 1.7, LAMBRIS + 0.16, 4.72); side(WALLS.rightSide, 0.4, 1.8, LAMBRIS + 0.16, 4.72);
  parts.push(...[-1, 1].flatMap((s) => pilaster(kit, s).map(dress)));
  return { plaster: parts, gold };
}

/** Muschel als Schlussstein: elf Rippen, die aus einem Knoten aufsteigen. */
function scallop(kit: Kit): BufferGeometry {
  const ribs = 9, turn = ribs * 4, rings: V2[] = [[0.03, 0.012], [0.09, 0.05], [0.17, 0.062], [0.215, 0.04], [0.225, 0.006]], points: number[] = [], index: number[] = [];
  for (let i = 0; i <= turn; i++) { const t = (i / turn) * Math.PI * 1.16 - 0.08 * Math.PI, wave = Math.cos((i / 4) * Math.PI * 2) * 0.5 + 0.5; for (const [r, z] of rings) { const q = r * (0.93 + 0.07 * wave) * (0.86 + 0.14 * Math.sin(t)); points.push(Math.cos(t) * q, Math.sin(t) * q, z * (r > 0.05 ? 0.62 + 0.38 * wave : 1) ); } }
  for (let i = 0; i < turn; i++) for (let k = 0; k < rings.length - 1; k++) { const p = i * rings.length + k, q = p + rings.length; index.push(p, p + 1, q + 1, p, q + 1, q); }
  return kit.merge(finish({ points, index }, { crease: 60 }), kit.place(kit.lathe([[0, 0], [0.05, 0], [0.046, 0.03], [0.026, 0.05], [0, 0.054]], { segments: 14, bevel: 0 }), { at: [0, 0.01, 0], rotate: [90, 0, 0] }));
}

/** Pilaster mit drei Rillen, um den Knick zwischen Schräge und gerader Wand gelegt. */
function pilaster(kit: Kit, side: number): BufferGeometry[] {
  const x = side < 0 ? 0 : WIDTH, a = (WALLS.left.turn * Math.PI) / 180;
  /** Punkt im Grundriss: `s` entlang der Wand ab dem Knick (plus = Schräge), `out` in den Raum. Am Knick auf Gehrung. */
  const at = (s: number, out: number): V2 => {
    const straight: V2 = [out, -4.5 + s], slant: V2 = [s * Math.cos(a) + out * Math.sin(a), -4.5 + s * Math.sin(a) - out * Math.cos(a)], miter = out * Math.tan((Math.PI / 2 - a) / 2);
    const [px, py] = Math.abs(s) < 1e-6 ? [out, -4.5 - miter] : s > 0 ? slant : straight;
    return [x - side * px, py];
  };
  const shaft = (half: number, out: number, y0: number, y1: number, flute: boolean) => {
    const groove = (c: number): V2[] => (flute ? [[-1, 0], [-0.6, 0.013], [0.6, 0.013], [1, 0]].map(([k, deep]): V2 => [(c + k * 0.13) * half, out - deep]) : []);
    const across: V2[] = [[-half, 0], [-half, out], ...groove(-0.62), ...groove(-0.3), [0, out], ...groove(0.3), ...groove(0.62), [half, out], [half, 0]], ring = across.map(([s, o]) => at(s, o));
    return kit.place(kit.extrude(side < 0 ? ring : [...ring].reverse(), { depth: y1 - y0, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, y0, 0], rotate: [-90, 0, 0] });
  };
  return [shaft(0.15, 0.06, LAMBRIS, 1.2, false), shaft(0.137, 0.052, 1.2, 1.26, false), shaft(0.12, 0.045, 1.26, 4.74, true), shaft(0.135, 0.058, 4.74, 4.79, false), shaft(0.125, 0.05, 4.79, 4.93, false), shaft(0.15, 0.072, 4.93, 5.05, false)];
}

/** Decke mit Stuckring und Rosette, verrußt. Sichtbar, wenn die Kamera tief steht. */
export function ceiling(kit: Kit): BufferGeometry[] {
  const ring = PLATE.map(([x, z]) => new Vector2(x, z)), points = PLATE.flatMap(([x, z]) => [x, HEIGHT - 0.012, z]), faces = ShapeUtils.triangulateShape(ring, []);
  const face = kit.refine(finish({ points, index: faces.flatMap(([a, b, c]) => [a, b, c]) }), 1.4), down = face.attributes.normal.getY(0) < 0 ? face : finish({ points, index: faces.flatMap(([a, b, c]) => [a, c, b]) });
  const circle = (r: number): V2[] => Array.from({ length: 48 }, (_, i) => [4.8 + Math.cos((i / 48) * Math.PI * 2) * r, 4.1 + Math.sin((i / 48) * Math.PI * 2) * r]), hang = (g: BufferGeometry) => kit.place(g, { at: [0, HEIGHT - 0.012, 0], rotate: [90, 0, 0] });
  const rings = [strip(circle(1.55), [[0, 0], [0.01, 0.03], [0.05, 0.055], [0.09, 0.03], [0.12, 0.012], [0.16, 0]], { closed: true }), strip(circle(0.62), [[0, 0], [0.01, 0.02], [0.03, 0.03], [0.05, 0.02], [0.06, 0]], { closed: true })];
  const rose = kit.place(kit.lathe([[0, 0], [0.3, 0], [0.27, 0.03], [0.17, 0.05], [0.13, 0.09], [0.05, 0.12], [0, 0.125]], { segments: 24, bevel: 0 }), { at: [4.8, HEIGHT - 0.012, 4.1], rotate: [180, 0, 0] });
  return [kit.paint(kit.refine(down, 1.4), { tone: -0.7, dirt: 0.5 }), ...[...rings.map(hang), rose].map((g) => kit.paint(g, { tone: -0.2, dirt: 0.4 }))].map(own);
}
