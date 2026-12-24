// Hängender Stoff mit senkrechten Falten: Vorhang, Loge, Portiere. Eine Bahn läuft von einer festen Kante (`fixed`) zu
// einer losen (`lead`), rafft sich zur festen hin, kann in der Taille gebunden sein und steht am Boden auf.
// Hier entsteht die Form in Ruhe. Bewegt wird sie in curtain.ts. Beschreibung: docs/assets-stoff.md, „Stoff“.
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { cloth } from "./cloth.ts";
import { keyed } from "./clip.ts";
import { noise, rng } from "./paint.ts";
import { finish, merge, orient, type V3 } from "./solid.ts";
import { cord, fringe } from "./trimmings.ts";
import type { KitExtension } from "./types.ts";

export type DrapeSpec = {
  /** X der festen Kante (Wand, Portal) und der losen Kante bei geschlossenem Stoff. Die Richtung ist frei. */
  fixed: number; lead: number;
  /** Höhe der Schiene (Mitte) und des Bodens. */
  top: number; floor?: number;
  /** Tiefe der Schiene. Die Falten liegen etwa von `z` − `depth` bis `z`. */
  z?: number;
  /** Zahl der Falten, Vorgabe eine je 15 cm. Zu jeder gehört ein Ring. */
  folds?: number;
  /** Tiefe der Falten von vorn bis hinten. */
  depth?: number;
  /** Abstand der Falten, wenn der Stoff ganz gerafft ist. Unter 3,5 cm stoßen sie aneinander. */
  packed?: number;
  /** 0 zu, 1 ganz gerafft. Nur für stillen Stoff, ein Vorhang beginnt immer zu. */
  open?: number;
  /** Raffhalter: Höhe, Breite des Stoffs dort und am Boden. */
  tie?: { y: number; width: number; below?: number };
  /** Stoff, der zu viel ist und am Boden aufsteht, in Metern. 0 = hängt frei und endet kurz über dem Boden. */
  puddle?: number;
  /** Länge der Fransen, 0 = keine. */
  fringe?: number;
  /** Borte am Saum und an der losen Kante. */
  braid?: boolean;
  rings?: boolean;
  /** Teile je Falte und Reihen von der Schiene bis zum Knick am Boden, Vorgabe 8 und 7. Mit Raffhalter liegen sie an der Taille dichter, 12 wirken dort rund. */
  segments?: 8 | 10; rows?: number;
  seed?: string;
  /** Grundton des Stoffs, −1 bis 1. Bei `samt` ist das die Farbe: 0 Weinrot, 1 Vorhangrot. */
  tone?: number;
  materials?: { cloth?: MaterialName; lining?: MaterialName; trim?: MaterialName; ring?: MaterialName };
};
export type DrapePart = [geometry: BufferGeometry, material: MaterialName];
/** Abstand einer Falte von der festen Kante, je nach Höhe. `n` zählt Falten ab der festen Kante, ganze Zahlen sind Ringe. */
export type Stand = (n: number, y: number) => number;

export const RAIL = 0.012, THICK = 0.005;
const RING = { radius: 0.022, wire: 0.003 }, HANG = RING.radius * 2 - RAIL - 0.006, EDGE = 0.3, HEADING = 0.62, TIE = 0.07, TAU = Math.PI * 2;
/** Lage der Teilung in einer Falte (Anteil): vorn feiner als hinten, die geraden Flanken bleiben leer. */
const STOPS = { 8: [0, 0.1, 0.217, 0.383, 0.5, 0.617, 0.783, 0.9], 10: [0, 0.094, 0.194, 0.306, 0.406, 0.5, 0.594, 0.694, 0.806, 0.906] };

export type Layout = ReturnType<typeof layout>;

/** Alles, was sich aus den Angaben ergibt. */
export function layout(spec: DrapeSpec) {
  const width = Math.abs(spec.lead - spec.fixed), side = Math.sign(spec.lead - spec.fixed), folds = spec.folds ?? Math.max(3, Math.round(width / 0.15)), last = folds - 1;
  if (!(width > 0) || folds < 3) throw new Error("Stoff braucht eine Breite und mindestens drei Falten");
  const pitch = width / (last + 2 * EDGE), packed = spec.packed ?? 0.044, floor = spec.floor ?? 0, tassels = spec.fringe ?? 0.055, puddle = spec.puddle ?? 0.1;
  if (packed > pitch) throw new Error(`Falten liegen zu (${pitch.toFixed(3)} m) enger als gerafft (${packed} m): weniger Falten oder kleineres packed`);
  const edge = EDGE * pitch, amplitude = ((spec.depth ?? 0.11) - THICK) / 2, seed = Math.floor(rng(`drape/${spec.seed ?? ""}`)() * 60000), top = spec.top - HANG;
  return { ...spec, width, side, folds, last, pitch, packed, floor, puddle, edge, amplitude, seed, fringe: tassels, braid: spec.braid ?? true, heading: top, rail: spec.top, height: top - floor, middle: (spec.z ?? 0) - amplitude * HEADING };
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };

/** Ort der Falte `n`, wenn die lose Kante um den Anteil `open` gerafft ist: Die Raffung schiebt eine Falte nach der anderen auf. */
export function gathered(l: Layout, n: number, open: number): number {
  const free = n * l.pitch, lead = l.last * (l.pitch + (l.packed - l.pitch) * open), pushed = lead - (l.last - n) * l.packed, k = 0.24 * open * (1 - open);
  return l.edge + (free + pushed - Math.hypot(free - pushed, k)) / 2;
}

/** Anteil der Breite, den der Raffhalter je Höhe übrig lässt. `reach` ist die Breite ohne ihn. */
export function waist(l: Layout, y: number, reach: number): number {
  if (!l.tie) return 1;
  const { y: at, width, below = width * 1.45 } = l.tie, k = Math.min(1, width / reach), foot = Math.min(1.05, below / reach), away = Math.hypot(y - at, TIE) - TIE; // die Kordel rundet den Knick
  if (y >= at) return k + (1 - k) * (1 - clamp(1 - away / (l.heading - at - TIE)) ** 2.1);
  return k + (foot - k) * (1 - (1 - clamp(away / (at - l.floor - TIE))) ** 2.6);
}

const restStand = (l: Layout): Stand => {
  const open = l.open ?? 0, reach = gathered(l, l.last, open) + l.edge;
  return (n, y) => gathered(l, n, open) * waist(l, y, reach);
};

/** Querschnitt und Fall des Stoffs. `n` darf um EDGE über die äußeren Falten hinausgehen, dort biegen die Kanten nach hinten. */
export function surface(l: Layout, stand: Stand) {
  const rows = l.rows ?? 7, q = Math.min(1.4, l.puddle / 0.1), rest = l.puddle > 0;
  // Fall in der Senkrechten: [Reihe, Höhe über dem Boden, Weg nach außen]. Am Boden knickt der Stoff ein und legt sich nach außen.
  const start = rest ? 0.17 + 0.1 * q : Math.min(0.3, l.height * 0.2), end = rest ? 0.03 : (l.fringe || 0.012) + 0.004;
  const foot: V3[] = rest ? [[0, start, 0], [1, start * 0.52, 0.042 * q], [2, 0.03 + start * 0.13, 0.03 * q], [3, end, 0.044 * q]] : [[0, start, 0], [1, end, 0]];
  const tie = l.tie && l.tie.y - l.floor - start > 0.1 ? l.tie.y - l.floor : 0, above = Math.ceil(rows * 0.55), dense = rows > 9 ? 1.7 : 1.25;
  const level = (i: number) => (!tie ? l.height + ((start - l.height) * i) / rows : i <= above ? tie + (l.height - tie) * (1 - i / above) ** dense : tie - (tie - start) * ((i - above) / (rows - above)) ** dense);
  const fall: V3[] = [...Array.from({ length: rows }, (_, i): V3 => [i, level(i), 0]), ...foot.map(([i, y, out]): V3 => [i + rows, y, out])], total = fall.length - 1;
  const heights = fall.map((f) => [f[0], f[1]] as const), outs = fall.map((f) => [f[0], f[2]] as const);
  const at = (n: number, v: number): V3 => {
    const row = v * total, up = keyed(row, heights), out = keyed(row, outs), down = 1 - up / l.height, inner = clamp(Math.min(n + EDGE, l.last + EDGE - n) / 0.8);
    // Falten wandern auf dem Weg nach unten etwas zur Seite, keine ist wie die andere. Die Summe bleibt streng steigend.
    const wander = smooth(inner) * (0.1 * Math.sin(TAU * 0.37 * n + l.seed + down * 1.7) + 0.055 * Math.sin(TAU * 0.61 * n + l.seed * 1.3 - down * 2.3)) * (0.35 + 0.65 * down);
    const phase = TAU * n, wave = Math.cos(phase), body = smooth(down * 3);
    const own = noise(n * 0.8 + 40, down * 1.6, 0, l.seed), depth = l.amplitude * (HEADING + (1 - HEADING) * body) * (1 + body * (own - 0.6) * 0.85);
    const m = n + wander + (0.35 * Math.sin(2 * phase)) / TAU, k = clamp(m, 0, l.last), y = l.floor + up;
    const tied = l.tie ? 1 - 0.3 * Math.exp(-(((y - l.tie.y) / 0.16) ** 2)) * smooth((l.open ?? 0) * 3 + (stand(l.last, l.tie.y) < stand(l.last, l.heading) * 0.95 ? 1 : 0)) : 1;
    const bulge = out * Math.tanh(wave * 2.2) * (0.6 + 0.8 * noise(n * 1.1, 3, 0, l.seed + 5));
    // Zwischen zwei Ringen hängt die Oberkante durch.
    const sag = 0.012 * (1 - wave) * (1 - body);
    return [l.fixed + l.side * (stand(k, y) + (m - k) * l.pitch), y - sag, l.middle + depth * tied * wave + bulge];
  };
  return { at, rows: total, end };
}
export type Surface = ReturnType<typeof surface>;

/** Ringe je Falte. Die Mitte liegt auf der Schiene, damit sie sich mit dem Stoff um sie neigen. */
function ring(l: Layout, x: number): BufferGeometry {
  const P: number[] = [], index: number[] = [], big = 8, small = 3, y = l.rail - (RING.radius - RING.wire - RAIL);
  for (let i = 0; i < big; i++) for (let k = 0; k < small; k++) { const a = (i / big) * TAU, b = (k / small) * TAU, r = RING.radius + Math.cos(b) * RING.wire; P.push(x + Math.sin(b) * RING.wire * 1.3, y - Math.cos(a) * r, (l.z ?? 0) + Math.sin(a) * r); }
  for (let i = 0; i < big; i++) for (let k = 0; k < small; k++) { const a = i * small + k, b = i * small + ((k + 1) % small), c = ((i + 1) % big) * small; index.push(a, c + k, b, b, c + k, c + ((k + 1) % small)); }
  return finish(orient({ points: P, index }), { crease: 130 });
}

/** Schmales Band auf dem Stoff, im Querschnitt gewölbt. `line` läuft längs, `lift` hebt es von der Fläche ab. */
function braid(count: number, point: (i: number, across: number) => V3, across: readonly number[], lift: number): BufferGeometry {
  const g = new BufferGeometry(), P: number[] = [], N: number[] = [], UV: number[] = [], index: number[] = [], p = (i: number, a: number) => new Vector3(...point(i, a));
  for (let i = 0; i < count; i++) across.forEach((a, k) => {
    const w = across[across.length - 1] - across[0], along = p(Math.min(count - 1, i + 0.05), a).sub(p(Math.max(0, i - 0.05), a)), over = p(i, a + w * 0.05).sub(p(i, a - w * 0.05)), n = over.cross(along).normalize(), rise = k === 0 || k === across.length - 1 ? 0.0015 : lift;
    const q = p(i, a).addScaledVector(n, THICK / 2 + rise), tilt = k === 0 ? -0.7 : k === across.length - 1 ? 0.7 : 0, m = n.clone().addScaledVector(p(i, a + w * 0.05).sub(p(i, a - w * 0.05)).normalize(), tilt).normalize();
    P.push(q.x, q.y, q.z); N.push(m.x, m.y, m.z); UV.push(q.x + q.z, q.y);
    if (i && k) { const c = across.length, a0 = (i - 1) * c + k - 1; index.push(a0, a0 + 1, a0 + c, a0 + 1, a0 + c + 1, a0 + c); }
  });
  g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(N), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(UV), 2));
  g.setIndex(index);
  return g;
}

export const columnsOf = (l: Layout): number[] => {
  const inner = STOPS[l.segments ?? 8], all: number[] = [-EDGE];
  for (let f = -1; f <= l.last; f++) for (const s of inner) if (f + s > -EDGE + 0.12 && f + s < l.last + EDGE - 0.12) all.push(f + s);
  return [...all, l.last + EDGE];
};

/** Baut alle Teile zu einem Stand. Ringe getrennt, weil sie steif sind. */
export function buildDrape(l: Layout, stand: Stand): { parts: DrapePart[]; rings: BufferGeometry[]; ringMaterial: MaterialName } {
  const { at, rows, end } = surface(l, stand), from = -EDGE, span = l.last + 2 * EDGE, m = { cloth: "samt", trim: "gold", ring: "gold", ...l.materials } as const, columns = columnsOf(l);
  // Von vorn gesehen läuft u nach rechts, bei fester Kante rechts also gegen die Zählung der Falten.
  const n = (u: number) => from + span * (l.side > 0 ? u : 1 - u), us = columns.map((c) => (c - from) / span).map((u) => (l.side > 0 ? u : 1 - u)).sort((a, b) => a - b);
  const sheet = cloth({ at: (u, v) => at(n(u), v), u: us, v: rows, thick: THICK, skin: () => ({}), tone: (u, v) => (l.tone ?? 0) + 0.16 * (noise(n(u) * 0.8, v * 5, 1, l.seed) - 0.5) });
  const parts: DrapePart[] = [[sheet.outer, m.cloth], [sheet.inner, l.materials?.lining ?? m.cloth]], trims: BufferGeometry[] = [];
  if (l.braid) {
    const low = 1 - 0.75 / rows;
    trims.push(braid(us.length, (i, a) => { const k = Math.floor(i), u = us[k] + (i - k) * ((us[k + 1] ?? 1) - us[k]); return at(n(clamp(u)), Math.min(1, a)); }, [low, (low + 1) / 2, 1], 0.004));
    const face = l.side > 0 ? [0.15, 0.1, 0.05] : [0.05, 0.1, 0.15];
    trims.push(braid(rows + 1, (i, a) => at(l.last + a, i / rows), face, 0.004));
  }
  if (l.fringe) {
    const fine: V3[] = [], out: V3[] = [];
    for (let i = 0; i <= l.folds * 24; i++) {
      const c = from + (span * i) / (l.folds * 24), a = at(c, 1), side = at(Math.min(c + 0.01, l.last + EDGE), 1), back = at(Math.max(c - 0.01, from), 1), t = [side[0] - back[0], side[2] - back[2]], len = Math.hypot(...t) || 1, face = l.side;
      fine.push([a[0], l.floor + end + 0.006, a[2]]); out.push([(-t[1] / len) * face * 0.35, 0, (t[0] / len) * face]);
    }
    trims.push(fringe(fine, { length: l.fringe, width: 0.0095, out: (i) => out[i], floor: l.puddle > 0 ? l.floor : undefined, seed: `${l.seed}` }));
  }
  if (trims.length) parts.push([merge(trims), m.trim]);
  const rings = l.rings === false ? [] : Array.from({ length: l.folds }, (_, k) => ring(l, l.fixed + l.side * stand(k, l.rail)));
  return { parts, rings, ringMaterial: m.ring };
}

/** Stiller Stoff als Geometrien mit Material, z. B. um sie noch zu verformen. */
export function drape(spec: DrapeSpec): DrapePart[] {
  const l = layout(spec), { parts, rings, ringMaterial } = buildDrape(l, restStand(l));
  return rings.length ? [...parts, [merge(rings), ringMaterial]] : parts;
}

/** Raffhalter passend zu `spec.tie`: Kordel vom Haken an der festen Kante vorn und hinten um den Stoff, dazu der Platz der Quaste. */
export function tieback(spec: DrapeSpec, { radius = 0.011, rise = 0.12, sag = 0.05 }: { radius?: number; /** Haken über der Taille. */ rise?: number; sag?: number } = {}): { cord: BufferGeometry; tassel: V3; hook: V3 } {
  const l = layout(spec), tie = l.tie;
  if (!tie) throw new Error("Raffhalter: spec.tie fehlt");
  const at = (part: number, y: number, z: number): V3 => [l.fixed + l.side * tie.width * part, tie.y + y, l.middle + z], deep = l.amplitude * 0.98 + radius;
  const hook = at(0, rise, 0), path = [hook, at(0.22, rise * 0.45 - sag * 0.2, deep * 0.9), at(0.5, -sag * 0.5, deep), at(0.78, -sag * 0.7, deep), at(1.0, -sag * 0.3, deep * 0.8), at(1.07, 0, 0), at(1.0, 0, -deep * 0.8), at(0.7, 0.01, -deep), at(0.3, rise * 0.5, -deep), at(0, rise, -radius * 1.5)];
  return { cord: cord(path, { radius }), tassel: at(0.7, -sag * 0.7 - radius * 0.4, deep + radius * 1.2), hook };
}

declare module "./types.ts" {
  interface KitExtensions {
    /** Hängender Stoff mit Falten, Fransen und Borte, still. Je Eintrag `kit.mesh(geometrie, material)`. */
    drape: typeof drape;
    tieback: typeof tieback;
  }
}
export const extend: KitExtension = () => ({ drape, tieback });
