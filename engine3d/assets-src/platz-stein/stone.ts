// Der Stein aus der Nähe. Die Oberfläche besteht aus Bruchflächen in drei Größen (facets.ts): große Schollen, darin Abschläge, und wo die
// Kanten der Schollen ausgebrochen sind, kleine Splitterflächen. Jede hat eigene Ecken, so springt die Farbe genau auf dem Grat.
// Das Korn kommt aus dem Material `bild-fels`, nicht aus den Ecken: Auf großen Dreiecken würde es zu Schlieren.
import { BufferAttribute, BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { clamp, MID, smooth, STONE } from "../platz-huelle/plan.ts";
import { cracks, CUT, profile } from "./cracks.ts";
import { contour, type Dot } from "./cut.ts";
import { along, cells, type Cells, type Flake, overlay, pieces, refine } from "./facets.ts";
import { skyOver } from "./light.ts";
import { bank } from "../platz-mulde/bank.ts";
import { bytes, chip, molten, NIGHT_TOP, type Place, ridge, rock, type Slope, wall } from "./skin.ts";
import { veins } from "./veins.ts";

/** Farbe des dunklen Grunds hinter dem Netz */
export const GROUND: readonly number[] = bytes([0.008, 0.01, 0.016], 0);
const AREA = [-58, -9, 58, 62] as const;
/** Kein Abschlag reicht tiefer als `DEEPEST`, sonst läge der Stein dort hinter der Sicht der Kamera. Grate bleiben, wo sie sind. */
const DEEPEST = 7, held = (v: number) => (v < 0 ? DEEPEST * (Math.exp(v / DEEPEST) - 1) : v), share = (v: number) => (v < 0 ? Math.exp(v / DEEPEST) : 1);
/** Wie weit eine Stelle neben dem Blickfeld liegt (m). Dort genügen grobe Maschen. */
const aside = (x: number, y: number) => Math.max(0, -22 - x, x - 25, -3 - y, y - 30);

/** Form ohne Risse: Höhe, Neigung und wo die Oberfläche ausgebrochen ist */
function shape(kit: Kit, big: Cells, small: Cells, tiny: Cells) {
  const [hx, hy, hz] = STONE.half, [, cy, cz] = STONE.at, e = 0.05;
  const round = (x: number, y: number) => cz + hz * Math.sqrt(Math.max(0.0004, 1 - (x / hx) ** 2 - ((y - cy) / hy) ** 2));
  /** 1, wo die Kante einer Scholle abgeschlagen ist, 0 auf ihrer glatten Fläche. Läuft überall weich aus, damit keine Lücken entstehen. */
  const broken = (x: number, y: number) => {
    if (aside(x, y) > 4) return 0;
    const edge = smooth(1.5, 0.25, big.gap(x, y)) * smooth(0.36, 0.52, kit.noise(x * 0.3, y * 0.3, 33)), patch = smooth(0.56, 0.66, kit.noise(x * 0.17, y * 0.17, 21));
    return Math.max(edge, patch);
  };
  const height = (x: number, y: number) => { const b = broken(x, y); return round(x, y) + held(big.at(x, y)) + small.at(x, y) + (b ? b * tiny.at(x, y) : 0); };
  const normal = (x: number, y: number, one: Flake, two: Flake, three: Flake | undefined, b: number): Slope => {
    const [ax, ay] = one.slope(x, y), [bx, by] = two.slope(x, y), [tx, ty] = three?.slope(x, y) ?? [0, 0], k = 0.35 + 0.65 * share(big.at(x, y));
    const nx = (round(x - e, y) - round(x + e, y)) / (2 * e) - ax * k - bx - tx * b, ny = (round(x, y - e) - round(x, y + e)) / (2 * e) - ay * k - by - ty * b, l = Math.hypot(nx, ny, 1);
    return [nx / l, ny / l, 1 / l];
  };
  return { broken, height, normal, inside: (x: number, y: number) => (x / hx) ** 2 + ((y - cy) / hy) ** 2 < 0.97 };
}

/**
 * Verschiebt eine Stelle seitlich um höchstens rund 40 cm. Grate zwischen zwei Zellen sind sonst schnurgerade, so laufen sie in kurzen
 * Knicken. Das gilt für jedes Netz gleich, deshalb bleibt alles geschlossen. An den Rissen ist die Verschiebung null: Ihr Verlauf steht fest.
 */
export function bend(kit: Kit, near: (x: number, y: number) => { d: number; w: number }): (x: number, y: number) => Dot {
  const off = (x: number, y: number, seed: number) => 0.8 * (kit.noise(x * 0.55, y * 0.55, seed) - 0.5) + 0.2 * (kit.noise(x * 1.6, y * 1.6, seed + 7) - 0.5);
  return (x, y) => {
    if (aside(x, y) > 4) return [x, y];
    const { d, w } = near(x, y), k = smooth(0.2, 2.2, d - w) * smooth(4, 1, aside(x, y));
    return k ? [x + k * off(x, y, 81), y + k * off(x, y, 91)] : [x, y];
  };
}

/** Sammelt Ecken und Dreiecke eines Netzes */
class Net {
  readonly place: (x: number, y: number) => Dot;
  constructor(place: (x: number, y: number) => Dot) { this.place = place; }
  readonly at: number[] = []; readonly color: number[] = []; readonly normal: number[] = []; readonly index: number[] = [];
  readonly night: number[] = [];
  put([x, y, z]: Slope, n: Slope, color: readonly number[], night = color): number { const [u, v] = this.place(x, y); this.at.push(MID + u, v, z); this.normal.push(...n); this.color.push(...color); this.night.push(...night); return this.at.length / 3 - 1; }
  /** Nur die Dreiecke, deren höchste Ecke `keep` erfüllt, in derselben Reihenfolge, mit den Farben von Tag oder Nacht */
  done(keep: (top: number) => boolean = () => true, color = this.color): BufferGeometry {
    const g = new BufferGeometry(), known = new Map<number, number>(), old: number[] = [], index: number[] = [], { at } = this;
    for (let i = 0; i < this.index.length; i += 3) {
      const t = this.index.slice(i, i + 3);
      if (keep(Math.max(...t.map((k) => at[k * 3 + 1])))) for (const k of t) { let n = known.get(k); if (n === undefined) { n = old.push(k) - 1; known.set(k, n); } index.push(n); }
    }
    const pick = (from: readonly number[], size: number) => old.flatMap((k) => from.slice(k * size, k * size + size));
    g.setAttribute("position", new BufferAttribute(Float32Array.from(pick(at, 3)), 3));
    g.setAttribute("normal", new BufferAttribute(Float32Array.from(pick(this.normal, 3)), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(old.length * 2), 2));
    g.setAttribute("color", new BufferAttribute(Uint8Array.from(pick(color, 4)), 4, true));
    g.setIndex(index);
    g.userData.painted = true;
    return g;
  }
}

/** Alle Zellen und Risse. Risse zuerst: Sie und die zwei großen Zellen ziehen aus demselben Würfel, daran hängt die abgenommene Form. */
function layout(kit: Kit) {
  const roll = kit.rng("incendium-nah"), { lines, near } = cracks(kit, roll), big = cells(roll, AREA, 8, 0.74, 5, along(0.05, [0.9, -0.44], 0.35)), small = cells(roll, AREA, 2.7, 0.4, 1.1, along(0.09, [0.95, 0.3], 0.4)), tiny = cells(kit.rng("splitter-flaechen"), AREA, 0.62, 0.62, 0.3, along(0.42, [0.93, -0.36], 0.5));
  return { lines, near, big, small, tiny, form: shape(kit, big, small, tiny) };
}
/** Vorderkante des Steins am Fuß, z für jedes x im Raum. Die Mulde schließt daran an. `kit` muss das Werkzeug von `platz-stein` sein. */
export function footOf(kit: Kit): (x: number) => number {
  const { form } = layout(kit), step = 0.5, row = Array.from({ length: 117 }, (_, i) => Math.max(...[-3, -2, -1, 0].map((y) => form.height(-29 + i * step, y))));
  return (x) => { const u = clamp((x - MID + 29) / step, 0, 115.99), i = Math.floor(u); return row[i] + (row[i + 1] - row[i]) * (u - i); };
}

/** `top` gilt immer, vom Fuß gibt es zwei Fassungen: Nachts bekommt er weniger Himmel. Die Glut ist nur einmal da. */
export function stone(kit: Kit): Record<"top" | "day" | "night" | "glow", BufferGeometry> {
  const { lines, near, big, small, tiny, form } = layout(kit), crusts = cells(kit.rng("kruste"), AREA, 0.42, 0.3, 0.3, along(1, [1, 0], 1));
  const sky = skyOver((x, y) => form.height(x, y), AREA), place = bend(kit, near), net = new Net(place), core = new Net(place);
  const mesh = (x: number, y: number) => near(x, y).mesh + aside(x, y) * 0.16;
  const surface = (corners: Dot[], one: Flake, two: Flake, three?: Flake) => {
    const { points, triangles } = refine(corners, mesh), spots = points.map(([x, y]) => near(x, y).n), cut = contour(points, spots, triangles, [CUT.chip, CUT.rim, CUT.foot, CUT.core]), known = new Map<string, number>(), own = three ? 0.35 * one.own + 0.3 * two.own + 0.35 * three.own : 0.68 * one.own + 0.32 * two.own;
    const corner = (i: number, zone: number): number => {
      const key = `${i} ${zone}`, old = known.get(key);
      if (old !== undefined) return old;
      const [x, y] = points[i], spot = { ...near(x, y), n: spots[i] }, broken = form.broken(x, y), normal = form.normal(x, y, one, two, three, broken), p: Place = { y, normal, spot, own, broken, above: y - bank(kit.noise, x + MID), sky: zone < 2 ? sky.at(x, y, normal) : 0 };
      const shade = (night: boolean) => zone === 0 ? rock(p, night) : zone === 1 ? chip(p, night) : zone === 2 ? wall(p) : molten(p, smooth(0.05, 0.13, crusts.gap(x, y)) * smooth(0.3, 0.5, spot.w)), rough = zone === 0 ? 0.12 + 0.75 * broken + 0.25 * (own - 0.5) : zone === 1 ? 0.8 : zone === 2 ? 0.9 : 0.35 * clamp(spot.n * 2);
      const at = (zone === 4 ? core : net).put([x, y, form.height(x, y) - profile(spot.n, spot.w)], normal, bytes(shade(false), rough), bytes(shade(true), rough * 0.6));
      known.set(key, at);
      return at;
    };
    for (let i = 0; i < cut.length; i += 3) {
      const t = [cut[i], cut[i + 1], cut[i + 2]], n = (spots[t[0]] + spots[t[1]] + spots[t[2]]) / 3, zone = [CUT.chip, CUT.rim, CUT.foot, CUT.core].filter((level) => n < level).length;
      (zone === 4 ? core : net).index.push(...t.map((k) => corner(k, zone)));
    }
  };
  /**
   * Dunkler Grund hinter dem Netz, tiefer als jede Glut: Durch Nähte von weniger als einem Bildpunkt sähe man sonst ins Leere. Er kommt
   * ganz ans Ende des Netzes. Zuerst gezeichnet, würde jeder Bildpunkt des Steins doppelt gerechnet.
   */
  const under: number[] = [];
  const back = (corners: readonly Dot[]) => corners.forEach(([x, y], i) => { const at = net.put([x, y, form.height(x, y) - 3], [0, 0, 1], GROUND); if (i > 1) under.push(at - i, at - 1, at); });
  /** Abgeriebene Grate rund um eine Bruchfläche, mal breiter, mal unterbrochen. Kanten entlang der Achsen sind nur Nähte des Rasters. */
  const ridges = (corners: readonly Dot[], one: Flake, two: Flake, three?: Flake) => {
    const mid: Dot = [corners.reduce((s, p) => s + p[0], 0) / corners.length, corners.reduce((s, p) => s + p[1], 0) / corners.length], own = 0.68 * one.own + 0.32 * two.own;
    if (aside(...mid) > 0) return;
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]), many = Math.max(1, Math.round(long / 0.3)), nx = -(b[1] - a[1]) / long, ny = (b[0] - a[0]) / long;
      if (long < 0.12 || Math.abs(nx) < 1e-6 || Math.abs(ny) < 1e-6) return;
      let last = -1;
      for (let k = 0; k <= many; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / many, y = a[1] + ((b[1] - a[1]) * k) / many, spot = near(x, y), wide = (three ? 0.05 * smooth(0.25, 0.7, form.broken(x, y)) : 0.075) * smooth(0.4, 0.75, kit.noise(x * 1.3, y * 1.3, 51)) * smooth(0, 0.3, Math.min(k, many - k) * 0.3 + 0.04);
        if (spot.n < CUT.chip + 0.35 || wide < 0.006) { last = -1; continue; }
        const broken = form.broken(x, y), normal = form.normal(x, y, one, two, three, broken), p: Place = { y, normal, spot, own, broken, above: y - bank(kit.noise, x + MID), sky: sky.at(x, y, normal) }, day = bytes(ridge(p), 0.5), night = bytes(ridge(p, true), 0.3), at = net.put([x, y, form.height(x, y) + 0.015], normal, day, night), [px, py] = [x + nx * wide, y + ny * wide];
        net.put([px, py, form.height(px, py) + 0.015], normal, day, night);
        if (last >= 0) net.index.push(last, at, at + 1, last, at + 1, last + 1);
        last = at;
      }
    });
  };
  for (const { corners, one, two } of overlay(big, small)) {
    if (!corners.some(([x, y]) => form.inside(x, y))) continue;
    if (corners.every(([x, y]) => form.inside(x, y) && aside(x, y) < 1)) back(corners);
    if (corners.some(([x, y]) => aside(x, y) < 4) && spread(corners).some(([x, y]) => form.broken(x, y) > 0)) for (const p of pieces(corners, tiny)) { surface(p.corners, one, two, p.flake); ridges(p.corners, one, two, p.flake); } else { surface(corners, one, two); ridges(corners, one, two); }
  }
  veins(kit, lines, near, (x, y) => form.height(x, y), (at, n, color, first) => { const k = net.put(at, n, color); if (first !== undefined) net.index.push(...first.map((i) => i + k)); });
  for (const k of under) net.index.push(k);
  const low = (top: number) => top < NIGHT_TOP;
  return { top: net.done((top) => !low(top)), day: net.done(low), night: net.done(low, net.night), glow: core.done() };
}
/** Ecken, Mitten der Kanten und dazwischen: Stellen, an denen ein Vieleck geprüft wird */
function spread(corners: readonly Dot[]): Dot[] {
  const mid: Dot = [corners.reduce((s, p) => s + p[0], 0) / corners.length, corners.reduce((s, p) => s + p[1], 0) / corners.length];
  return [mid, ...corners.flatMap((a, i): Dot[] => { const b = corners[(i + 1) % corners.length], m: Dot = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return [a, m, [(m[0] + mid[0]) / 2, (m[1] + mid[1]) / 2], [(a[0] + mid[0]) / 2, (a[1] + mid[1]) / 2]]; })];
}
