// Kleinteile: Knopf, flache Platten mit runder Kante und alles, was starr an einem Gelenk hängt.
import { Matrix4, type Vector3 } from "three";
import type { Source } from "../kit/import/read.ts";
import type { Net } from "../kit/figur/mesh.ts";
import { keyed, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";

/** Knopf mit Rand und flacher Mulde */
export function button(net: Net, at: Vector3, n: Vector3, r: number, high: number): void {
  const x = v3(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x), shape = keyed([[0, 1], [0.2, 1.02], [0.4, 0.92], [0.55, 0.72], [1, 0]]), rise = keyed([[0, 0], [0.2, 0.7], [0.4, 1], [0.55, 0.78], [1, 0.72]]);
  net.grid(12, 5, (u, v) => { const a = u * Math.PI * 2, k = shape(v) * r; return at.clone().addScaledVector(x, Math.cos(a) * k).addScaledVector(y, Math.sin(a) * k).addScaledVector(n, rise(v) * high); }, { closed: true, wear: (_, v) => (v < 0.45 ? 0.5 : 0.1) });
}

/** Umriss eines Rechtecks mit runden Ecken, `u` einmal rundum, von +z gesehen gegen den Uhrzeigersinn */
export function rounded(w: number, h: number, r: number): (u: number) => readonly [number, number] {
  const arc = (Math.PI / 2) * r, sides = [h - 2 * r, arc, w - 2 * r, arc, h - 2 * r, arc, w - 2 * r, arc], whole = sides.reduce((s, x) => s + x, 0);
  return (u) => {
    let d = (((u % 1) + 1) % 1) * whole, i = 0;
    while (i < 7 && d > sides[i]!) d -= sides[i++]!;
    const quarter = i >> 1, [sx, sy] = ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const)[quarter]!, [cx, cy] = [w / 2 - r, h / 2 - r];
    if (i % 2) { const a = d / r + quarter * (Math.PI / 2); return [sx * cx + Math.cos(a) * r, sy * cy + Math.sin(a) * r]; }
    return ([[w / 2, -cy + d], [cx - d, h / 2], [-w / 2, cy - d], [-cx + d, -h / 2]] as const)[quarter]!;
  };
}
export type Plate = { outline: (u: number) => readonly [number, number]; steps: number; /** Unter- und Oberseite */ low: number; high: number; bevel: number; color?: RGB; lift?: (x: number, y: number) => number };
/** Platte in der Ebene x, y mit gefaster Kante. UV in Metern, ohne Verzerrung. */
export function plate(net: Net, { outline, steps, low, high, bevel, color = net.paint, lift = () => 0 }: Plate): void {
  const rings: readonly (readonly [number, number, readonly [number, number]])[] = [[1, high, [0, 1]], [bevel, high, [0, 1]], [bevel, high, [0.5, 0.86]], [0, high - bevel, [0.94, 0.34]], [0, high - bevel, [1, 0]], [0, low + bevel, [1, 0]], [bevel, low, [0.6, -0.8]], [bevel, low, [0, -1]], [1, low, [0, -1]]];
  const base = net.count;
  for (const [inset, z, [side, up]] of rings) for (let i = 0; i < steps; i++) {
    const [x, y] = outline(i / steps), [a, b] = [outline((i - 0.5) / steps), outline((i + 0.5) / steps)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
    const [px, py] = inset === 1 ? [0, y * 0.8] : [x - nx * inset, y - ny * inset], edge = side > 0.9 ? 0.6 : 0;
    net.point(v3(px, py, z + lift(px, py)), v3(nx * side, ny * side, up).normalize(), side === 1 ? [x + y, z] : [px, py], [edge, 0.5], color);
  }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < steps; i++) { const a = base + r * steps + i, b = base + r * steps + ((i + 1) % steps); net.index.push(a, a + steps, b, b, a + steps, b + steps); }
}

/** Setzt ein flach gebautes Teil an seinen Platz */
export function placed(to: Net, flat: Net, at: Matrix4): void {
  const base = to.count, p = v3(0, 0, 0), n = v3(0, 0, 0);
  for (let i = 0; i < flat.count; i++) to.point(p.fromArray(flat.position, i * 3).applyMatrix4(at).clone(), n.fromArray(flat.normal, i * 3).transformDirection(at).clone(), [flat.uv[i * 2]!, flat.uv[i * 2 + 1]!], [flat.second[i * 2]!, flat.second[i * 2 + 1]!], [flat.color[i * 3]!, flat.color[i * 3 + 1]!, flat.color[i * 3 + 2]!]);
  to.index.push(...flat.index.map((i) => i + base));
}

/** Teil aus dem eigenen Raum eines Gelenks in die Bindehaltung, ganz an diesem Gelenk */
export function rigid(net: Net, source: Source, joint: string, color?: RGB): FreshPart {
  const at = source.bones.findIndex((b) => b.name === joint), part = net.part([], () => [[at, 1]]), out = new Matrix4().copy(source.inverses[at]!).invert(), p = v3(0, 0, 0);
  for (let i = 0; i < part.position.length; i += 3) { p.fromArray(part.position, i).applyMatrix4(out).toArray(part.position, i); p.fromArray(part.normal, i).transformDirection(out).toArray(part.normal, i); }
  if (color) for (let i = 0; i < part.color.length; i++) part.color[i] = color[i % 3]!;
  return part;
}
