// Gemeinsame Teile der vier Türen an der Rotunde: Bogen, Zwickel, Laibung, Medaillon, Schwelle, Lampe, Bänder.
// Asset-Koordinaten: Ursprung in der Wandfläche der Rotunde, +Z in die Rotunde, die Wand des Saals liegt bei z = −0,4.
// `side`: 1 = Angel links von vorn (leaf −100), −1 = Angel rechts (leaf 100). Kein Teil von `kit`, wird direkt eingebunden.
import type { BufferGeometry, Object3D } from "three";
import type { Kit } from "./types.ts";
import { finish, type V2, type V3 } from "./solid.ts";

export type Side = 1 | -1;
/** Loch 110 × 235 cm. `stop`: lichtes Maß der Laibung, an ihr schlägt das Blatt an. `inner`, `outer`: Bogen des Rahmens. */
export const DOORWAY = { half: 0.55, top: 2.35, wall: 0.4, spring: 1.8, stop: 0.49, inner: 0.53, outer: 0.69, plate: 0.68, plateTop: 2.52 };
/** Blatt: Umriss 6 mm kleiner als der Rahmen. Die Achse sitzt vor dem Rahmen, sonst stieße das Blatt beim Öffnen an. */
export const LEAF = { half: 0.524, bottom: 0.024, front: 0.015, back: -0.04, pin: 0.045 } as const;

export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** 1 am Ort, 0 ab Abstand r. */
export const near = (a: number, b: number, r: number): number => Math.max(0, 1 - Math.abs(a - b) / r);
/** Halbe Breite eines Rundbogens mit Halbmesser `half` auf Höhe y. */
export const archHalf = (half: number, y: number): number => (y <= DOORWAY.spring ? half : Math.sqrt(Math.max(0, half * half - (y - DOORWAY.spring) ** 2)));
/** Rundbogen als Linie: links unten, über den Scheitel, rechts unten. */
export const archLine = (half: number, bottom: number, steps = 18): V2[] => [[-half, bottom], ...Array.from({ length: steps + 1 }, (_, i): V2 => { const t = Math.PI * (1 - i / steps); return [half * Math.cos(t), DOORWAY.spring + half * Math.sin(t)]; }), [half, bottom]];

/** Vom Saal aus gebaut (x rechts, z in den Saal, z = 0 in seiner Wand) an die Rückseite gestellt. */
export const fromHall = (kit: Kit, g: BufferGeometry, z: number = -DOORWAY.wall): BufferGeometry => {
  const o = kit.place(g, { at: [0, 0, z], rotate: [0, 180, 0] });
  if (g.userData.painted) own(o);
  return o;
};

/** Sparsamer Klotz mit Fase, 18 Dreiecke: Rücken offen bei z = 0, Vorderseite bei `d`, Mitte in x und y. */
export function block(w: number, h: number, d: number, c = 0.004): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (const [inset, z] of [[0, 0], [0, d - c], [c, d]] as const) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) points.push(x * (w / 2 - inset), y * (h / 2 - inset), z);
  for (const k of [0, 4]) for (let i = 0; i < 4; i++) { const a = k + i, b = k + ((i + 1) % 4); index.push(a, b, b + 4, a, b + 4, a + 4); }
  index.push(8, 9, 10, 8, 10, 11);
  return finish({ points, index }, { crease: 20 });
}
/** Punkte entlang des Bogens im Abstand `step`, `half` = Halbmesser der Linie. */
export function along(half: number, bottom: number, step: number): V2[] {
  const line = archLine(half, bottom, 40), out: V2[] = [];
  let rest = step / 2;
  for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i]!, line[i + 1]!], d = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; rest <= d; rest += step) out.push([a[0] + ((b[0] - a[0]) * rest) / d, a[1] + ((b[1] - a[1]) * rest) / d]); rest -= d; }
  return out;
}
/** Flache Nietköpfe, 15 Dreiecke je Stück: An einer Tür sitzen über hundert, und keiner ist größer als sechs Bildpunkte. */
export const heads = (kit: Kit, at: readonly V2[], z: number, r: number): BufferGeometry => {
  const ring = (q: number, h: number): number[] => [0, 1, 2, 3, 4].flatMap((k) => { const t = (k * 2 * Math.PI) / 5; return [q * Math.cos(t), q * Math.sin(t), h]; });
  const one = finish({ points: [...ring(r, -r * 0.2), ...ring(r * 0.78, r * 0.42), 0, 0, r * 0.6], index: [0, 1, 2, 3, 4].flatMap((k) => { const n = (k + 1) % 5; return [k, n, n + 5, k, n + 5, k + 5, k + 5, n + 5, 10]; }) }, { crease: 85 });
  return kit.merge(at.map(([x, y], i) => kit.place(one, { at: [x, y, z], rotate: [0, 0, i * 25] })));
};
/** Blank nur auf Fasen, unterbrochen. Für Formen ohne Randstreifen. */
export const edges = (kit: Kit, g: BufferGeometry, wear = 0.6): BufferGeometry => own(kit.paint(g, { wear, where: (p, n) => { const m = Math.max(...n.map(Math.abs)); return m < 0.93 ? Math.max(0, kit.noise(p[0] * 7, p[1] * 7, p[2] * 7) * 2.2 - 0.5) : 0; } }));

/** Profil [Abstand vom Bogen nach außen, Tiefe] um den Bogen gezogen, in Steine geteilt: An jeder Fuge eine Kerbe. */
export function archivolt(profile: readonly V2[], half: number, { bottom = 0, legs = [0.88, 1.34, 1.8], stones = 9, groove = 0.007 } = {}): BufferGeometry {
  type Station = { p: V2; n: V2; dip: number };
  const line: Station[] = [], gap = 0.005, leg = (s: -1 | 1) => (y: number, dip = 0): Station => ({ p: [s * half, y], n: [s, 0], dip });
  const [left, right] = [leg(-1), leg(1)], arc = (t: number, dip = 0): Station => ({ p: [-half * Math.cos(t), DOORWAY.spring + half * Math.sin(t)], n: [-Math.cos(t), Math.sin(t)], dip });
  const cuts = legs.filter((y) => y > bottom + 0.05);
  line.push(left(bottom));
  for (const y of cuts) line.push(left(y - gap), left(y, groove), ...(y < DOORWAY.spring ? [left(y + gap)] : []));
  const turn = Math.PI / stones, e = gap / (half + 0.08);
  for (let i = 0; i < stones; i++) line.push(arc(i * turn + e), arc((i + 0.5) * turn), arc((i + 1) * turn - e), ...(i + 1 < stones ? [arc((i + 1) * turn, groove)] : []));
  for (const y of [...cuts].reverse()) line.push(...(y < DOORWAY.spring ? [right(y + gap)] : []), right(y, groove), right(y - gap));
  line.push(right(bottom));
  const wide = line.length, points = profile.flatMap(([out, z]) => line.flatMap(({ p, n, dip }): number[] => [p[0] + n[0] * out, p[1] + n[1] * out, z - (z > 0.01 ? dip : 0)])), index: number[] = [];
  for (let j = 0; j + 1 < profile.length; j++) for (let i = 0; i + 1 < wide; i++) { const a = j * wide + i; index.push(a, a + 1, a + 1 + wide, a, a + 1 + wide, a + wide); }
  return finish({ points, index }, { crease: 32 });
}

/** Platte mit Bogenloch: deckt die Zwickel über dem Rundbogen und die Kante des Lochs. Vorderseite +Z bei `depth`. */
export const archPlate = (kit: Kit, { half = DOORWAY.plate, top = DOORWAY.plateTop, bottom = -0.02, hole = 0.545, depth = 0.014, bevel = 0.004 } = {}): BufferGeometry =>
  kit.place(kit.extrude([[-half, bottom], [-half, top], [half, top], [half, bottom], ...archLine(hole, bottom).reverse()], { depth: depth + 0.012, bevel, segments: 1, rim: 0 }), { at: [0, 0, -0.012] });

/** Laibung: 35 cm tief, füllt das Loch bis zum lichten Bogen. Vorn ist sie der Anschlag des Blatts. */
export const lining = (kit: Kit, bevel = 0.004): BufferGeometry =>
  kit.refine(kit.place(kit.extrude([[-0.556, -0.06], [-0.556, 2.356], [0.556, 2.356], [0.556, -0.06], ...archLine(DOORWAY.stop, -0.06, 14).reverse()], { depth: DOORWAY.wall - 0.05, bevel, segments: 1, rim: 0 }), { at: [0, 0, -DOORWAY.wall + 0.004] }), 0.55);

/** Rahmen zur Rotunde: Platte mit Zwickeln, Bogen aus Steinen, Sockelblöcke, Schlussstein. Material `stein`. */
export function rotundaFrame(kit: Kit): BufferGeometry[] {
  const profile: V2[] = [[0, -0.045], [0, 0.024], [0.004, 0.028], [0.044, 0.028], [0.06, 0.05], [0.074, 0.056], [0.128, 0.056], [0.144, 0.034], [0.16, 0]];
  const ring = archivolt(profile, DOORWAY.inner, { bottom: 0.4 }), chip = ([x, y]: V3) => 0.35 + 0.65 * kit.noise(x * 6, y * 6, 1);
  const plinths = [-1, 1].map((s) => kit.place(block(0.118, 0.44, 0.0715, 0.008), { at: [s * 0.639, 0.2, 0] })), jambs = [-1, 1].map((s) => kit.place(block(0.06, 0.44, 0.072), { at: [s * 0.56, 0.2, -0.045] }));
  const key = kit.place(kit.extrude([[-0.042, 2.334], [0.042, 2.334], [0.064, 2.555], [-0.064, 2.555]], { depth: 0.075, bevel: 0.007, segments: 1, rim: 0.012 }), { at: [0, 0, 0] });
  const panel = (s: number) => kit.place(kit.extrude([[s * 0.655, 2.13], [s * 0.655, 2.497], [s * 0.3, 2.497], [s * 0.44, 2.4], [s * 0.56, 2.27]], { depth: 0.012, bevel: 0.004, segments: 1, rim: 0 }), { at: [0, 0, 0.012] });
  return [
    ...[archPlate(kit), ...jambs].map((g) => kit.paint(g, { tone: -0.12 })),
    kit.paint(kit.paint(ring, { tone: -0.3 }), { wear: 0.6, where: (p, n) => (Math.abs(n[2]) < 0.85 && p[2] > 0.03 ? chip(p) : 0) }),
    ...plinths.map((g) => kit.paint(g, { tone: -0.4 })), kit.paint(key, { tone: 0.12 }), ...[-1, 1].map((s) => kit.paint(panel(s), { tone: -0.35 })),
  ].map(own);
}

/** Schwelle, 12 mm hoch, in der Mitte ausgetreten, mit Messingschiene unter dem Blatt. */
export function sill(kit: Kit): { stone: BufferGeometry; rail: BufferGeometry } {
  const plan: V2[] = [[-0.7, -0.13], [0.7, -0.13], [0.7, 0], [0.5, 0], [0.5, 0.4], [0.66, 0.4], [0.66, 0.46], [-0.66, 0.46], [-0.66, 0.4], [-0.5, 0.4], [-0.5, 0], [-0.7, 0]];
  const stone = kit.refine(kit.place(kit.extrude(plan, { depth: 0.05, bevel: 0.006, segments: 1, rim: 0 }), { at: [0, -0.038, 0], rotate: [-90, 0, 0] }), 0.34);
  kit.paint(stone, { tone: -0.3, dirt: 0.2 });
  return { stone: own(kit.paint(stone, { wear: 0.65, where: ([x, , z], n) => near(x, 0.05, 0.42) * (n[1] > 0.5 ? 1 : 0.8) * (0.4 + 0.6 * kit.noise(x * 5, 0, z * 5)) })), rail: kit.place(block(0.97, 0.026, 0.007, 0.002), { at: [0, 0.0115, -0.02], rotate: [-90, 0, 0] }) };
}

/** Medaillon über dem Schlussstein: ovaler Reif, dunkler Grund. Das Bildzeichen kommt von der Tür, Mitte (0, 0), Rücken z = 0. */
export const MEDALLION: V3 = [0, 2.74, 0.03];
export function medallion(kit: Kit): { rim: BufferGeometry; ground: BufferGeometry } {
  const oval = (g: BufferGeometry, z: number) => kit.place(kit.place(g, { rotate: [90, 0, 0] }), { at: [0, MEDALLION[1], z], scale: [1, 0.76, 1] });
  return {
    rim: oval(kit.lathe([[0.168, 0], [0.214, 0], [0.214, 0.018], [0.204, 0.034], [0.19, 0.036], [0.178, 0.022], [0.168, 0.022]], { segments: 30, bevel: 0 }), -0.006),
    ground: oval(kit.lathe([[0, 0], [0.18, 0], [0.18, 0.02], [0.1, 0.026], [0, 0.028]], { segments: 24, bevel: 0 }), 0),
  };
}

/** Kleine Schirmlampe über dem Medaillon. Licht: `light:<name>`, leuchtet nach unten auf Medaillon und Blatt. */
export function lamp(kit: Kit, name: string): Object3D[] {
  const y = 3.0, plate = kit.place(kit.lathe([[0, 0], [0.034, 0], [0.034, 0.008], [0.018, 0.016], [0, 0.018]], { segments: 16, bevel: 0 }), { at: [0, y, -0.004], rotate: [90, 0, 0] });
  const arm = kit.tube([[0, y, 0.005], [0, y + 0.02, 0.06], [0, y + 0.075, 0.12], [0, y + 0.07, 0.175], [0, y + 0.03, 0.19]], 0.007, { bend: 0, radial: 6 });
  const shade = kit.place(kit.lathe([[0.012, 0.05], [0.02, 0.046], [0.03, 0.02], [0.072, -0.022], [0.075, -0.03], [0.069, -0.028], [0.026, 0.014], [0.012, 0.04]], { segments: 18, bevel: 0 }), { at: [0, y, 0.19] });
  const bulb = kit.lathe([[0, -0.03], [0.016, -0.024], [0.024, -0.008], [0.02, 0.01], [0.01, 0.022], [0, 0.024]], { segments: 12, bevel: 0 });
  return [kit.mesh(kit.merge(plate, arm, shade), "messing"), kit.pivot("lampe", [0, y - 0.012, 0.19], kit.mesh(bulb, "leuchten-gold", { castShadow: false })), kit.marker("light", name, [0, y - 0.05, 0.2], [0, -1, -0.12])];
}

/** Klickkörper beider Seiten, fest am Rahmen: je 40 cm in den Raum, wie beim Graukasten. */
export const doorTargets = (kit: Kit, front: string, back: string): Object3D[] =>
  ([[front, 0.1], [back, -DOORWAY.wall - 0.1]] as const).map(([id, z]) => kit.hotspot(id, kit.place(kit.bevelBox(1.2, 2.45, 0.6, { bevel: 0 }), { at: [0, DOORWAY.top / 2, z] })));

/** Drehpunkt des Blatts. `parts` sind an der geschlossenen Tür gebaut. */
export function leafPivot(kit: Kit, name: string, side: Side, ...parts: Object3D[]): Object3D {
  const hinge: V3 = [-side * DOORWAY.half, 0, LEAF.pin], inner = kit.group(...parts);
  inner.position.set(-hinge[0], 0, -hinge[2]);
  return kit.pivot(name, hinge, inner);
}
/** Gewerbe auf der Achse: gehört zum Blatt und dreht sich auf der Stelle. Darunter der Stützkloben am Rahmen. */
export const knuckle = (kit: Kit, side: Side, y: number, tall = 0.11): BufferGeometry => kit.place(kit.lathe([[0, 0], [0.012, 0], [0.0135, 0.004], [0.0135, tall - 0.004], [0.012, tall], [0.006, tall], [0.006, tall + 0.008], [0, tall + 0.012]], { segments: 12, bevel: 0 }), { at: [-side * DOORWAY.half, y - tall / 2, LEAF.pin] });
export const pintle = (kit: Kit, side: Side, y: number, tall = 0.11): BufferGeometry => kit.merge(
  kit.place(kit.lathe([[0, 0], [0.0125, 0], [0.0135, 0.004], [0.0135, 0.03], [0, 0.03]], { segments: 12, bevel: 0 }), { at: [-side * DOORWAY.half, y - tall / 2 - 0.032, LEAF.pin] }),
  kit.place(block(0.05, 0.026, 0.02, 0.003), { at: [-side * (DOORWAY.half + 0.022), y - tall / 2 - 0.017, 0.026] }));
