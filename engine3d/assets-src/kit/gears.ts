// Mechanik-Baukasten: Stirnrad, Kegelrad, Schnecke, Gewindespindel, dazu Paare mit Achsabstand, Zahnversatz und
// Übersetzung. Alles dreht um die lokale Z-Achse, wie der `pivot:`, in dem es sitzt. Anleitung: docs/assets-bauen.md
import { Euler, Matrix4, Vector3, type BufferGeometry } from "three";
import { deform, extrude, lathe, tube } from "./geom.ts";
import { bevelOutline, bevelPoint, bevelTooth, gearOutline, gearPair, tooth, wrap, type BevelSpec, type ToothSpec } from "./involute.ts";
import { triangulate } from "./manifold.ts";
import { circle } from "./outline.ts";
import { finish, merge, orient, place, type Soup, type V2, type V3 } from "./solid.ts";
import type { GearSpec, KitExtension } from "./types.ts";

export { bevelOutline, bevelTooth, gearOutline, gearPair, tooth } from "./involute.ts";
export type { BevelSpec, GearPair, ToothSpec } from "./involute.ts";

export type GearOptions = GearSpec & ToothSpec & {
  /** Dicke der Scheibe zwischen Kranz und Nabe als Anteil der Breite. Ohne `web` und `spokes` ist das Rad voll. */
  web?: number;
  /** Nabe [Radius, Breite]. Vorgabe: 1,8 × Bohrung, etwas breiter als das Rad. */
  hub?: V2;
  /** Dicke des Kranzes unter dem Zahnfuß in Modul, Vorgabe 1,6. */
  rim?: number;
  bevel?: number;
};

const RAD = Math.PI / 180, clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const around = (r: number) => Math.round(clamp(12 + r * 160, 16, 56));
/** Drehkörper um Z statt um Y, Profil [Radius, z]. */
const turned = (profile: V2[], bevel: number, bevelSegments = 1, segments = around(Math.max(...profile.map((p) => p[0])))) => place(lathe(profile, { segments, bevel, bevelSegments }), { rotate: [90, 0, 0] });

/** Stirnrad, mittig um z = 0, ein Zahn steht auf +X. `helix` in Grad, positiv = rechtsgängig. */
export function gear(spec: GearOptions): BufferGeometry {
  const { module: m, width: w, bore, spokes = 0, helix = 0, rim = 1.6, bevel = Math.min(0.0025, m * 0.09) } = spec, t = tooth(spec), solid = !spokes && spec.web === undefined;
  if (bore >= t.root - m * 0.5) throw new Error(`gear.bore: Bohrung ${bore} lässt am Fußkreis ${t.root.toFixed(4)} kein Fleisch`);
  const inner = solid ? bore : t.root - rim * m, toothed = extrude({ outline: gearOutline(spec), holes: inner > 0 ? [circle(inner, around(inner))] : [] }, { depth: w, bevel, segments: 1, rim: 0, center: true });
  const parts = [toothed];
  if (!solid) {
    const [hubR, hubW] = spec.hub ?? [Math.min(bore * 1.8 + 0.002, inner * 0.7), w * 1.2], h = hubW / 2, flat = ((spokes ? 0.5 : (spec.web ?? 0.4)) * w) / 2, into = inner + 0.4 * m;
    if (hubR >= inner) throw new Error("gear.hub: Die Nabe reicht bis in den Kranz. Nabe kleiner oder ganz ohne web");
    if (spokes) {
      parts.push(turned([[bore, -h], [hubR, -h], [hubR, h], [bore, h]], bevel));
      const half = clamp((hubR * Math.PI) / spokes, 0.25 * w, 0.8 * w) * 0.75, oval = circle(1, 10).map(([x, y]): V2 => [x * half, y * flat]);
      for (let i = 0; i < spokes; i++) { const a = ((i + 0.5) / spokes) * 2 * Math.PI, d = (r: number): V3 => [Math.cos(a) * r, Math.sin(a) * r, 0]; parts.push(tube([d(hubR * 0.85), d(into)], 0, { profile: oval, normal: [0, 0, 1], taper: (s) => 1 - 0.28 * s })); }
    } else parts.push(turned([[bore, -h], [hubR, -h], [hubR, -flat], [into, -flat], [into, flat], [hubR, flat], [hubR, h], [bore, h]], bevel));
  }
  if (!helix) return merge(parts);
  const twist = Math.tan(helix * RAD) / t.pitch;
  if (Math.abs(twist * w) > 0.3) throw new Error("gear.helix: Mehr als 17 Grad Verdrehung über die Breite. Schmaler bauen oder screw benutzen");
  parts[0] = deform(toothed, (p) => { p.applyAxisAngle(new Vector3(0, 0, 1), p.z * twist); });
  return merge(parts);
}

export type BevelOptions = BevelSpec & {
  /** Zahnlänge, höchstens 0,35 der Kegellänge. Vorgabe 0,3. */
  face?: number;
  bore: number;
  /** Nabe hinten [Radius, Länge]. */
  hub?: V2;
};

/** Kegelrad: Kegelspitze im Ursprung, Achse Z, das Rad sitzt bei z > 0 und zeigt mit den Zähnen zur Spitze. */
export function bevelGear(spec: BevelOptions): BufferGeometry {
  const t = bevelTooth(spec), m = spec.module, face = spec.face ?? t.cone * 0.3, outline = bevelOutline(spec), n = outline.length, [ri, ro] = [t.cone - face, t.cone];
  if (face > t.cone * 0.35 + 1e-9) throw new Error("gear.face: Zahnlänge höchstens 0,35 der Kegellänge, sonst werden die Zähne innen zu fein");
  const front: V2 = [Math.sin(t.root) * ri - 0.3 * m, Math.cos(t.root) * ri], back: V2 = [Math.sin(t.root) * ro - 0.5 * m, Math.cos(t.root) * ro + 0.8 * m];
  if (spec.bore >= front[0]) throw new Error(`gear.bore: Bohrung ${spec.bore} ist größer als der Fuß am kleinen Ende (${front[0].toFixed(4)}). Kürzere Zähne oder größerer Modul`);
  const soup: Soup = { points: [], index: [] }, ringAt = ([r, z]: V2) => { for (const [, a] of outline) soup.points.push(Math.cos(a) * r, Math.sin(a) * r, z); };
  for (const p of outline) soup.points.push(...bevelPoint(p, ri));
  for (const p of outline) soup.points.push(...bevelPoint(p, ro));
  ringAt(back); ringAt(front);
  for (let l = 0; l < 4; l++) for (let i = 0; i < n; i++) { const a = l * n + i, b = l * n + ((i + 1) % n), c = ((l + 1) % 4) * n; soup.index.push(a, b, c + ((i + 1) % n), a, c + ((i + 1) % n), c + i); }
  const [hubR, hubL] = spec.hub ?? [Math.min(spec.bore * 1.6, back[0]), m], e = 0.0004;
  return merge(finish(orient(soup)), turned([[spec.bore, front[1]], [front[0] + e, front[1]], [back[0] + e, back[1]], [hubR, back[1]], [hubR, back[1] + hubL], [spec.bore, back[1] + hubL]], 0));
}

const euler = (x: Vector3, z: Vector3, turn: number): V3 => {
  const e = new Euler().setFromRotationMatrix(new Matrix4().makeBasis(x, z.clone().cross(x), z).multiply(new Matrix4().makeRotationZ(turn * RAD)));
  return [e.x / RAD, e.y / RAD, e.z / RAD];
};

/** Zwei Kegelräder mit gemeinsamer Spitze. `axisA`, `axisB`: Richtung von der Spitze zum Rad, senkrecht zueinander. */
export function bevelPair(a: BevelSpec, { axisA, axisB }: { axisA: V3; axisB: V3 }): { b: BevelSpec; rotateA: V3; rotateB: V3; ratio: number } {
  const A = new Vector3(...axisA).normalize(), B = new Vector3(...axisB).normalize();
  if (Math.abs(A.dot(B)) > 1e-6) throw new Error("gear.axes: Die Achsen müssen senkrecht aufeinander stehen");
  return { b: { ...a, teeth: a.mate, mate: a.teeth }, rotateA: euler(B, A, 0), rotateB: euler(A, B, 180 / a.mate), ratio: -a.teeth / a.mate };
}

export type ScrewSpec = {
  /** Außenradius und Gangtiefe. */
  radius: number; depth: number;
  /** Weg je Umdrehung, negativ = linksgängig. Steigung der Gänge: atan(lead / Umfang). */
  lead: number;
  starts?: number; length: number;
  /** Breite von Gangspitze und Grund als Anteil der Teilung, der Rest sind Flanken. */
  crest?: number; root?: number;
  /** So weit läuft das Gewinde an beiden Enden aus. */
  fade?: number;
  /** Teile rundum und Drehung je Schicht in Grad. */
  segments?: number; step?: number;
};

/** Halbmesser des Gewindes in Richtung `deg` auf Höhe z. Bei z = 0 steht ein Gang auf +X. */
export function screwRadius({ radius, depth, lead, starts = 1, crest = 0.35, root = 0.35 }: ScrewSpec, deg: number, z: number): number {
  const x = Math.abs(wrap((z / lead - deg / 360) * starts, 1)), flank = (1 - crest - root) / 2;
  return radius - depth * clamp((x - crest / 2) / flank, 0, 1);
}

/** Gewindespindel von z = 0 bis `length`. Dreht sie sich um −360 Grad, rückt sie bei positivem `lead` in fester Mutter um `lead` nach −Z. */
export function screw(spec: ScrewSpec): BufferGeometry {
  const { radius, depth, lead, starts = 1, length, crest = 0.35, root = 0.35, fade = 0, segments = 28, step = 15 } = spec;
  // Querschnitt auf Höhe 0, eckengenau an Gangspitze und Grund. Jede Schicht ist derselbe Querschnitt, weitergedreht.
  const marks = [-crest / 2, crest / 2, 0.5 - root / 2, 0.5 + root / 2, 1 - crest / 2], ring: [deg: number, r: number][] = [];
  for (let s = 0; s < starts; s++) for (let i = 0; i < 4; i++) {
    const [from, to] = [marks[i], marks[i + 1]].map((v) => ((v + s) / starts) * 360), parts = Math.max(1, Math.round(((to - from) / 360) * segments));
    for (let k = 0; k < parts; k++) { const deg = from + ((to - from) * k) / parts; ring.push([deg, screwRadius(spec, deg, 0)]); }
  }
  const layers = Math.max(1, Math.ceil(Math.abs((length / lead) * 360) / step)), heights = Array.from({ length: layers + 1 }, (_, i) => (i / layers) * length), soup: Soup = { points: [], index: [] }, n = ring.length;
  for (const z of heights) for (const [deg, r] of ring) {
    const a = (deg + (z / lead) * 360) * RAD, open = fade > 0 ? clamp(Math.min(z, length - z) / fade, 0, 1) : 1, q = radius - depth + (r - radius + depth) * open;
    soup.points.push(Math.cos(a) * q, Math.sin(a) * q, z);
  }
  // Diagonale immer die kurze, entlang des Gangs, sonst wirken die Flanken zerhackt
  for (let l = 0; l < layers; l++) for (let i = 0; i < n; i++) { const a = l * n + i, b = l * n + ((i + 1) % n); soup.index.push(...(lead > 0 ? [a, b, a + n, b, b + n, a + n] : [a, b, b + n, a, b + n, a + n])); }
  const top = layers * n, cap = (at: number) => triangulate([Array.from({ length: n }, (_, i): V2 => [soup.points[(at + i) * 3], soup.points[(at + i) * 3 + 1]])]);
  for (const [p, q, r] of cap(0)) soup.index.push(p, r, q);
  for (const [p, q, r] of cap(top)) soup.index.push(top + p, top + q, top + r);
  return finish(orient(soup), { along: "z" });
}

export type WormSpec = { module: number; /** Mittenradius */ radius: number; length: number; starts?: number; pressure?: number; backlash?: number };
const wormScrew = ({ module: m, radius, length, starts = 1, pressure = 20, backlash = 0.12 }: WormSpec): ScrewSpec => {
  const tan = Math.tan(pressure * RAD), half = Math.PI / 4 - backlash / 4;
  return { radius: radius + m, depth: 2.25 * m, lead: Math.PI * m * starts, starts, length, crest: (2 * (half - tan)) / Math.PI, root: 1 - (2 * (half + 1.25 * tan)) / Math.PI, fade: m, segments: 30 };
};

/** Schnecke, mittig um z = 0, rechtsgängig. Das Gegenrad beschreibt `wormPair`. */
export const worm = (spec: WormSpec): BufferGeometry => place(screw(wormScrew(spec)), { at: [0, 0, -spec.length / 2], rotate: [0, 0, (-spec.length / 2 / wormScrew(spec).lead) * 360] });

/** Schneckenrad mit Achse Z im Ursprung, Schnecke darüber (+Y) entlang +X, gedreht mit `rotateWorm`. */
export function wormPair(spec: WormSpec, teeth: number): { wheel: ToothSpec & { helix: number }; distance: number; turn: number; rotateWorm: V3; ratio: number } {
  const { module: m, radius, starts = 1, pressure = 20 } = spec, wheel = { teeth, module: m, pressure, backlash: 0.12, helix: Math.atan((m * starts) / (2 * radius)) / RAD };
  return { wheel, distance: radius + (m * teeth) / 2 + m * tooth(wheel).shift, turn: wrap(90 + (90 * starts) / teeth - 180 / teeth, 360 / teeth), rotateWorm: [0, 90, 0], ratio: starts / teeth };
}
export const wormProfile = wormScrew;

declare module "./types.ts" {
  interface KitExtensions {
    gear: typeof gear; gearOutline: typeof gearOutline; gearPair: typeof gearPair; gearTooth: typeof tooth;
    bevelGear: typeof bevelGear; bevelPair: typeof bevelPair;
    screw: typeof screw; worm: typeof worm; wormPair: typeof wormPair;
  }
}
export const extend: KitExtension = () => ({ gear, gearOutline, gearPair, gearTooth: tooth, bevelGear, bevelPair, screw, worm, wormPair });
