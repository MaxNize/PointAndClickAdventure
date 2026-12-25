// Häuser der Pilgerstadt: Giebel zur Straße, Traufe zur Straße, Stufengiebel, Walmdach, Turmhaus. Jedes mit eigenem Dach, eigener
// Farbe, Schornstein und wenigen Fenstern. Ursprung: Mitte am Boden, vorn ist +z, Meter.
import type { V3 } from "../kit/solid.ts";
import { mix, rgb, type Tone } from "./painting.ts";
import { dawnOf, lamp, lit, type Place, type Scenery, type Tint } from "./scenery.ts";

const WALLS: readonly Tone[] = [0x7a3f36, 0x8a5240, 0x6a3638, 0x7e4a46, 0x5e3034, 0x94604a].map(rgb), ROOFS: readonly Tone[] = [0x4a2024, 0x5a2826, 0x3a2230, 0x33242e, 0x4e2c28, 0x35302e].map(rgb), EDGE = rgb(0xffc890);
export type House = { w: number; h: number; d: number; rise: number; fog: number; random: () => number; /** weit außen: nur, was man dort sieht */ plain?: boolean };
type Shell = House & { wall: (n: V3, p: V3) => Tint; roof: (n: V3, p: V3) => Tint; eave: number };

const pick = <T,>(list: readonly T[], u: number): T => list[Math.min(list.length - 1, Math.floor(u * list.length))];
/** Heller Strich, wo das Gegenlicht über den First kommt */
const crest = (s: Scenery, at: Place, a: V3, b: V3, o: House, thick = 0.014): void => s.face(at, [a, b, [b[0], b[1] + thick, b[2]], [a[0], a[1] + thick, a[2]]], lit(EDGE, [0.4, 0.4, -0.8], o.fog * 0.8));

function gabled(s: Scenery, at: Place, o: Shell): void {
  const { w, h, d, rise, eave: e } = o, x = w / 2, f = d / 2, top = h + rise, low = h - e * 0.7;
  s.face(at, [[-x, 0, f], [x, 0, f], [x, h, f], [0, top, f], [-x, h, f]], o.wall);
  s.face(at, [[x, 0, f], [x, 0, -f], [x, h, -f], [x, h, f]], o.wall);
  s.face(at, [[-x, 0, -f], [-x, 0, f], [-x, h, f], [-x, h, -f]], o.wall);
  s.face(at, [[0, top + 0.012, f + e], [x + e, low, f + e], [x + e, low, -f], [0, top + 0.012, -f]], o.roof);
  s.face(at, [[-x - e, low, f + e], [0, top + 0.012, f + e], [0, top + 0.012, -f], [-x - e, low, -f]], o.roof);
  // Ortgang: Dachkante vor dem Giebel
  s.face(at, [[x + e, low - 0.02, f + e], [x + e, low + 0.004, f + e], [0, top + 0.02, f + e], [0, top - 0.02, f + e]], lit(EDGE, [0.6, 0.5, -0.5], o.fog + 0.1, 0.6));
  s.face(at, [[-x - e, low + 0.004, f + e], [-x - e, low - 0.02, f + e], [0, top - 0.02, f + e], [0, top + 0.02, f + e]], o.roof);
}
function long(s: Scenery, at: Place, o: Shell): void {
  const { w, h, d, rise, eave: e } = o, x = w / 2, f = d / 2, top = h + rise, in_ = o.rise * (o.random() < 0.5 ? 0.7 : 0);
  s.box(at, [0, 0, 0], [w, h, d], o.wall);
  s.face(at, [[-x - e, h - 0.02, f + e], [x + e, h - 0.02, f + e], [x + e - in_, top, 0], [-x - e + in_, top, 0]], o.roof);
  s.face(at, [[x + e, h - 0.02, f + e], [x + e, h - 0.02, -f - e], [x + e - in_, top, 0]], o.roof);
  s.face(at, [[-x - e, h - 0.02, -f - e], [-x - e, h - 0.02, f + e], [-x - e + in_, top, 0]], o.roof);
  crest(s, at, [-x - e + in_, top, 0], [x + e - in_, top, 0], o);
  if (!o.plain && o.random() < 0.5) dormer(s, at, o);
}
function dormer(s: Scenery, at: Place, o: Shell): void {
  const x = (o.random() - 0.5) * o.w * 0.5, y = o.h + o.rise * 0.22, z = o.d * 0.36, w = 0.045;
  s.face(at, [[x - w, y, z], [x + w, y, z], [x + w, y + 0.06, z], [x, y + 0.1, z], [x - w, y + 0.06, z]], o.wall);
  s.face(at, [[x, y + 0.105, z + 0.01], [x + w + 0.012, y + 0.055, z + 0.01], [x + w + 0.012, y + 0.055, z - 0.12], [x, y + 0.105, z - 0.12]], o.roof);
  s.pane(at, x, y + 0.012, z + 0.006, 0.036, 0.044, lamp(dawnOf(o.random(), 0.6), 0.8, o.fog));
}
/** Stufengiebel vor dem Satteldach */
function stepped(s: Scenery, at: Place, o: Shell): void {
  gabled(s, at, o);
  const n = 4, z = o.d / 2 + o.eave + 0.012;
  for (let i = 0; i < n; i++) { const half = (o.w / 2 + 0.012) * (1 - i / n), y = o.h + (o.rise * i) / n; s.box(at, [0, y - 0.01, z], [half * 2, o.rise / n + 0.035, 0.03], o.wall); }
}
/** Schmales, hohes Haus mit spitzem Helm */
function towered(s: Scenery, at: Place, o: Shell): void {
  const w = Math.min(o.w, 0.2), h = o.h * 1.75, top = h + o.rise * 1.7, e = o.eave, x = w / 2 + e;
  s.box(at, [0, 0, 0], [w, h, w], o.wall);
  s.box(at, [0, h - 0.02, 0], [w + 0.03, 0.025, w + 0.03], o.wall);
  const corner = [[-x, h, x], [x, h, x], [x, h, -x], [-x, h, -x]] as const;
  for (const i of [0, 1, 3]) s.face(at, [corner[i], corner[(i + 1) % 4], [0, top, 0]], o.roof);
  s.pane(at, 0, top - 0.02, 0, 0.008, 0.1, o.roof);
}
function windows(s: Scenery, at: Place, o: Shell, h = o.h): void {
  const across = Math.max(1, Math.round(o.w / 0.11)), up = Math.max(1, Math.round(h / 0.15));
  for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) {
    if (o.random() < 0.3) continue;
    s.pane(at, ((i + 0.5) / across - 0.5) * o.w * 0.86, (h * (j + 0.42)) / up, o.d / 2 + 0.006, 0.034, 0.052, lamp(dawnOf(o.random()), 0.45 + o.random() * 0.55, o.fog));
  }
}

export function house(s: Scenery, at: Place, o: House): void {
  const wall = mix(pick(WALLS, o.random()), rgb(0x2c1822), o.random() * 0.4), roof = mix(pick(ROOFS, o.random()), rgb(0x20141c), o.random() * 0.35), kind = o.random(), gleam = 0.45 + 0.4 * o.random(), high = o.h + o.rise;
  // Unten steht Dunst in den Gassen
  const shell: Shell = { ...o, eave: 0.02, wall: (n, p) => lit(wall, n, Math.min(0.9, o.fog + 0.16 * (1 - Math.min(1, p[1] / high)))), roof: (n, p) => lit(roof, n, o.fog * (1.05 - (0.1 * p[1]) / high), o.plain ? 0.3 : gleam) };
  if (o.plain) { long(s, at, shell); return; }
  if (kind < 0.4) gabled(s, at, shell);
  else if (kind < 0.75) long(s, at, shell);
  else if (kind < 0.88) stepped(s, at, shell);
  else { towered(s, at, shell); windows(s, at, { ...shell, w: 0.16, d: Math.min(o.w, 0.2) }, o.h * 1.7); return; }
  windows(s, at, shell);
  if (o.random() < 0.7) { const x = (o.random() - 0.5) * o.w * 0.7, y = o.h + o.rise * 0.35; s.box(at, [x, y, -o.d * 0.12], [0.04, o.rise * 0.7 + 0.05, 0.04], shell.wall); s.box(at, [x, y + o.rise * 0.7 + 0.05, -o.d * 0.12], [0.052, 0.014, 0.052], shell.roof); }
}
