// Tischlerarbeit: Leisten auf Gehrung um einen Grundriss, gestemmte Füllungen, gedrechselte und kannelierte Teile.
// Kein Teil von `kit`, wird direkt importiert. Jede Seite einer Leiste ist ein eigenes Stück: Die Faser läuft mit und
// stößt in der Ecke auf Gehrung, wie im echten Rahmen.
import type { BufferGeometry } from "three";
import type { Kit } from "./types.ts";
import { colorOf, finish, type Soup, type V2, type V3 } from "./solid.ts";

/** Grundriss, Mitte im Ursprung. `cut` schrägt die Ecken unter 45 Grad ab. */
export type Plan = { w: number; d: number; cut?: number };
/** Eine Seite des Grundrisses, gegen den Uhrzeigersinn ab vorn links. `turn` dreht +Z einer Form nach außen. */
export type Side = { a: V2; b: V2; dir: V2; out: V2; length: number; turn: number };

/** Seiten des Grundrisses, um `inset` nach innen versetzt. */
export function sides({ w, d, cut = 0 }: Plan, inset = 0): Side[] {
  const a = w / 2 - inset, b = d / 2 - inset, c = Math.max(0, cut - inset * (2 - Math.SQRT2));
  const p: V2[] = cut > 0 ? [[-a + c, b], [a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c]] : [[-a, b], [a, b], [a, -b], [-a, -b]];
  return p.map((from, i) => {
    const to = p[(i + 1) % p.length], length = Math.hypot(to[0] - from[0], to[1] - from[1]), dir: V2 = [(to[0] - from[0]) / length, (to[1] - from[1]) / length], out: V2 = [-dir[1], dir[0]];
    return { a: from, b: to, dir, out, length, turn: (Math.atan2(out[0], out[1]) * 180) / Math.PI };
  });
}

/** Stellt eine Form, die in XY liegt und nach +Z schaut, vor eine Seite: `along` ab Mitte, `y`, `out` vor der Seite. */
export const onSide = (kit: Kit, s: Side, g: BufferGeometry, along: number, y: number, out = 0): BufferGeometry =>
  kit.place(g, { rotate: [0, s.turn, 0], at: [(s.a[0] + s.b[0]) / 2 + s.dir[0] * along + s.out[0] * out, y, (s.a[1] + s.b[1]) / 2 + s.dir[1] * along + s.out[1] * out] });

export type MouldingOptions = { /** Teilung in der Länge, an ihr hängt die Abnutzung. */ step?: number; /** Zusatzhöhe je Ort, für geneigte Deckel. */ lift?: (x: number, z: number) => number; seed?: string };

/**
 * Leiste um den Grundriss. Profil [Einzug, Höhe] an der Sichtseite entlang von unten nach oben, der Rücken schließt sich von
 * selbst. Gibt je Seite ein Stück zurück.
 */
export function moulding(kit: Kit, plan: Plan, profile: readonly V2[], { step = 0.28, lift = () => 0, seed = "leiste" }: MouldingOptions = {}): BufferGeometry[] {
  const random = kit.rng(seed), lines = profile.map(([inset]) => sides(plan, inset)), run = [0];
  for (let k = 1; k < profile.length; k++) run.push(run[k - 1] + Math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]));
  return lines[0].map((side, i) => {
    const n = Math.max(1, Math.round(side.length / step)), m = profile.length, offset: V2 = [random() * 7, random() * 5], soup: Soup = { points: [], index: [], uv: [] }, uv: V2[] = [];
    for (let j = 0; j <= n; j++) profile.forEach(([, y], k) => {
      const { a, b } = lines[k][i], x = a[0] + ((b[0] - a[0]) * j) / n, z = a[1] + ((b[1] - a[1]) * j) / n;
      soup.points.push(x, y + lift(x, z), z);
      uv.push([x * side.dir[0] + z * side.dir[1] + offset[0], run[k] + offset[1]]);
    });
    const quad = (a: number, b: number, c: number, d: number) => { for (const v of [a, b, c, a, c, d]) { soup.index.push(v); soup.uv!.push(...uv[v]); } };
    for (let j = 0; j < n; j++) for (let k = 0; k < m - 1; k++) quad(j * m + k, (j + 1) * m + k, (j + 1) * m + k + 1, j * m + k + 1);
    quad(m - 1, n * m + m - 1, n * m, 0);
    const g = finish(soup, { crease: 38 });
    g.userData.uv = "grain";
    return g;
  });
}

/** Rechteckige Ringe [Einzug, Tiefe] in XY, Blick nach +Z, von außen nach innen, am Ende die Fläche. `side`: jede Seite mit eigener Faser. */
function rings(w: number, h: number, loops: readonly V2[], { grain, cap, step, offset }: { grain: "side" | "x" | "y"; cap: boolean; step: number; offset: V2 }): BufferGeometry {
  const nx = Math.max(1, Math.round(w / step)), ny = Math.max(1, Math.round(h / step)), soup: Soup = { points: [], index: [], uv: [] };
  const uvOf = (p: V3, across: boolean): V2 => (across ? [p[1] + offset[0], p[0] + p[2] + offset[1]] : [p[0] + offset[0] + 3, p[1] + p[2] + offset[1]]);
  const quad = (list: V3[], across: boolean) => { const at = soup.points.length / 3; for (const p of list) soup.points.push(...p); for (const k of [0, 1, 2, 0, 2, 3]) { soup.index.push(at + k); soup.uv!.push(...uvOf(list[k], across)); } };
  const corner = ([inset, z]: V2, sx: number, sy: number): V3 => [sx * (w / 2 - inset), sy * (h / 2 - inset), z], mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2]];
  for (let l = 0; l < loops.length - 1; l++) for (const [s, from, to, n] of [[0, [-1, -1], [1, -1], nx], [1, [1, -1], [1, 1], ny], [2, [1, 1], [-1, 1], nx], [3, [-1, 1], [-1, -1], ny]] as const) {
    const [a, b, c, d] = [corner(loops[l], from[0], from[1]), corner(loops[l], to[0], to[1]), corner(loops[l + 1], to[0], to[1]), corner(loops[l + 1], from[0], from[1])];
    for (let i = 0; i < n; i++) quad([mix(a, b, i / n), mix(a, b, (i + 1) / n), mix(d, c, (i + 1) / n), mix(d, c, i / n)], grain === "side" ? s % 2 === 1 : grain === "y");
  }
  if (cap) { const last = loops[loops.length - 1], a = corner(last, -1, -1), b = corner(last, 1, 1); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const at = (u: number, v: number): V3 => [a[0] + ((b[0] - a[0]) * u) / nx, a[1] + ((b[1] - a[1]) * v) / ny, a[2]]; quad([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], grain === "y"); } }
  const g = finish(soup, { crease: 30 });
  g.userData.uv = "grain";
  return g;
}

/** Gestemmte Füllung: Kehlstoß ringsum, dahinter die abgeplattete Füllung. Außenkante bei z = 0, alles andere liegt tiefer. */
export function panel(kit: Kit, w: number, h: number, { deep = 0.013, grain = "x" as "x" | "y", step = 0.2, seed = "" } = {}): { frame: BufferGeometry; field: BufferGeometry } {
  const random = kit.rng(`fuellung/${seed}`), offset = (): V2 => [random() * 7, random() * 5], slope = Math.min(0.034, h * 0.2);
  return {
    frame: rings(w, h, [[0, 0], [0.002, 0.0025], [0.006, 0.0025], [0.0085, -0.003], [0.013, -deep * 0.75], [0.0145, -deep]], { grain: "side", cap: false, step, offset: offset() }),
    field: rings(w - 0.029, h - 0.029, [[0, -deep], [0.004, -deep], [slope, -deep + 0.0085], [slope + 0.0012, -deep + 0.0105]], { grain, cap: true, step, offset: offset() }),
  };
}

/** Leiste als flaches Rechteck auf einer Fläche: Messingfaden, Rahmen, Wulst. Außenmaß w × h, Blick nach +Z. */
export const border = (w: number, h: number, wide: number, high: number, step = 1): BufferGeometry => rings(w, h, [[0, 0], [wide * 0.2, high], [wide * 0.8, high], [wide, 0]], { grain: "side", cap: false, step, offset: [0, 0] });

/** Rahmenholz mit gebrochenen Vorderkanten, Faser entlang der längeren Seite. Blick nach +Z, 20 Dreiecke, hinten offen. */
export function plank(kit: Kit, w: number, h: number, thick: number, seed: string, bevel = 0.0025): BufferGeometry {
  const random = kit.rng(`holz/${seed}`);
  return rings(w, h, [[0, thick / 2 - thick], [0, thick / 2 - bevel], [bevel, thick / 2]], { grain: w > h ? "x" : "y", cap: true, step: 9, offset: [random() * 7, random() * 5] });
}

/** Drechselteil um Y mit Faser entlang der Achse. */
export const spindle = (kit: Kit, profile: readonly V2[], segments = 16): BufferGeometry => kit.lathe(profile, { segments, bevel: 0, along: "y", crease: 44 });

/** Kannelierte Säule um Y, von 0 bis `h`: `flutes` Hohlkehlen, an beiden Enden läuft der Schaft glatt aus. */
export function fluted(r: number, h: number, { flutes = 10, depth = 0.16 } = {}): BufferGeometry {
  const soup: Soup = { points: [], index: [], uv: [] }, uv: V2[] = [], n = flutes * 2, rows = [0, 0.05, 0.12, 0.88, 0.95, 1];
  rows.forEach((t, j) => { for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * Math.PI * 2, q = r * (1 - (i % 2 && j > 1 && j < 4 ? depth : 0) + 0.05 * Math.sin(t * Math.PI)); soup.points.push(Math.sin(a) * q, t * h, Math.cos(a) * q); uv.push([t * h, (i / n) * r * 6]); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; for (const v of [a, a + 1, b + 1, a, b + 1, b]) { soup.index.push(v); soup.uv!.push(...uv[v]); } }
  const g = finish(soup, { crease: 34 });
  g.userData.uv = "grain";
  return g;
}

/** Nussbaum: Grundton je Stück leicht anders, Kanten bestoßen, Politur in den Kehlen nachgedunkelt. */
export function walnut(kit: Kit, g: BufferGeometry, tone = 0, { wear = 0.42, dirt = 0.5, spread = 0.16, seed = "nussbaum" } = {}): BufferGeometry {
  let own = woods.get(kit);
  if (!own) woods.set(kit, (own = kit.rng(seed)));
  colorOf(g);
  return kit.paintWear(kit.paint(g, { tone: tone + spread * (own() - 0.5) }), { amount: wear, dirt, radius: 0.014 });
}
const woods = new WeakMap<Kit, () => number>();
