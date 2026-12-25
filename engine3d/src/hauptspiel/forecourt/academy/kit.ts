// Bausteine der Akademie: gedrehte Körper, Bögen, Dächer, Fenster. Meter, y ab dem Fuß des Hügels, vorn ist +z.
import { BoxGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry, Path, PlaneGeometry, Shape, ShapeGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry } from "three/webgpu";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { V3 } from "../plan.ts";
import { box, dress, SMOKE, SOLID } from "../shapes.ts";

export type Part = BufferGeometry;
type Pair = readonly [number, number];
/** Stein je Bauzeit. Weiter hinten steht mehr Abendluft davor. */
export const STONE = { keep: "#24161b", gothic: "#1b1015", copper: "#2f1a17", brick: "#2b1613", roof: "#150c11", rock: "#160d10", second: "#38222a", third: "#573432", last: "#7a4a3e" } as const;
/** Licht hinter den Fenstern: Kerzen, Lampen, Schmelzofen */
export const LIGHT = { candle: "#ffab52", lamp: "#ffbe5a", fire: "#ff7a2e" } as const;

export const post = (low: number, high: number, tall: number, [x, y, z]: V3, color: string, sides = 14): Part => dress(new CylinderGeometry(high, low, tall, sides).translate(x, y + tall / 2, z), color);
/** Drehkörper aus Halbmesser und Höhe, von unten nach oben */
export const turned = (line: readonly Pair[], at: V3, color: string, sides = 20): Part => dress(new LatheGeometry(line.map(([r, y]) => new Vector2(r, y)), sides).translate(...at), color);
/** Helm mit geschwungenem Fuß */
export const spire = (r: number, tall: number, at: V3, color: string = STONE.roof, sides = 8): Part => turned([[r * 0.9, -0.3], [r * 1.24, 0], [r * 0.92, tall * 0.07], [r * 0.56, tall * 0.28], [r * 0.27, tall * 0.6], [0.07, tall], [0.07, tall * 1.12]], at, color, sides);
export const ring = (r: number, thick: number, at: V3, tilt: Pair, color: string): Part => dress(new TorusGeometry(r, thick, 6, 28).rotateX(tilt[0]).rotateZ(tilt[1]).translate(...at), color);
export const pipe = (points: readonly V3[], r: number, color: string): Part => dress(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 40, r, 10), color);
export const cone = (r: number, tall: number, [x, y, z]: V3, color: string, sides = 4): Part => dress(new ConeGeometry(r, tall, sides).rotateY(Math.PI / sides).translate(x, y + tall / 2, z), color);

/** Haus mit Satteldach, `along`: Richtung des Firsts */
export function house([w, h, d]: V3, [x, y, z]: V3, rise: number, color: string, along: "x" | "z" = "x"): Part[] {
  const wide = (along === "x" ? d : w) / 2 + 0.5, deep = (along === "x" ? w : d) + 0.8, slope = new Shape([new Vector2(-wide, 0), new Vector2(wide, 0), new Vector2(0, rise)]);
  const roof = new ExtrudeGeometry(slope, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2);
  if (along === "x") roof.rotateY(Math.PI / 2);
  return [box([w, h, d], [x, y + h / 2, z], color), dress(roof.translate(x, y + h - 0.1, z), STONE.roof)];
}
/** Mauer mit Bögen, durch die man den Himmel sieht. `from` und `to`: Enden der Oberkante am Boden, `foot`: Fuß der Pfeiler */
export function arches(from: V3, to: V3, foot: number, count: number, deep: number, color: string): Part {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]), rise = to[1] - from[1], wall = new Shape([new Vector2(0, foot), new Vector2(long, foot), new Vector2(long, to[1]), new Vector2(0, from[1])]), bay = long / count;
  for (let i = 0; i < count; i++) {
    const r = bay * 0.39, mid = bay * (i + 0.5), spring = from[1] + (rise * (i + 0.5)) / count - r - Math.max(1, bay * 0.16);
    const hole = new Path();
    hole.moveTo(mid - r, Math.min(foot + 0.02, spring)); hole.lineTo(mid + r, Math.min(foot + 0.02, spring)); hole.lineTo(mid + r, spring);
    hole.absarc(mid, spring, r, 0, Math.PI, false);
    wall.holes.push(hole);
  }
  return dress(new ExtrudeGeometry(wall, { depth: deep, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -deep / 2).rotateY(-Math.atan2(to[2] - from[2], to[0] - from[0])).translate(from[0], 0, from[2]), color);
}
/** Zinnenkranz */
export const crown = (r: number, [x, y, z]: V3, color: string, count = 12): Part[] => Array.from({ length: count }, (_, i) => { const a = (i / count) * 2 * Math.PI; return dress(new BoxGeometry(r * 0.3, 1.1, 0.5).rotateY(a).translate(x + r * Math.sin(a), y + 0.5, z + r * Math.cos(a)), color); });

/** Spitzbogenfenster. `turn`: Drehung um y */
export function lancet([w, h]: Pair, at: V3, glow: number, color: string = LIGHT.lamp, turn = 0): Part {
  const s = new Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w * 0.8); s.quadraticCurveTo(w / 2, h - w * 0.25, 0, h); s.quadraticCurveTo(-w / 2, h - w * 0.25, -w / 2, h - w * 0.8);
  return dress(new ShapeGeometry(s, 5).rotateY(turn).translate(...at), color, SOLID, glow);
}
export const pane = ([w, h]: Pair, at: V3, glow: number, color: string = LIGHT.candle, turn = 0): Part => dress(new PlaneGeometry(w, h).rotateY(turn).translate(...at), color, SOLID, glow);
/** Fenster an einer runden Wand, `a`: Winkel ab +z nach +x */
export const onRound = (r: number, [x, , z]: V3, y: number, a: number): V3 => [x + r * Math.sin(a), y, z + r * Math.cos(a)];
/** Rundfenster mit Speichen */
export function rose(r: number, [x, y, z]: V3, glow: number): Part[] {
  const spokes = [0, 1, 2, 3].map((i) => dress(new BoxGeometry(2 * r, 0.17, 0.12).rotateZ((i * Math.PI) / 4).translate(x, y, z + 0.1), STONE.gothic));
  return [dress(new CylinderGeometry(r, r, 0.1, 28).rotateX(Math.PI / 2).translate(x, y, z), LIGHT.lamp, SOLID, glow), dress(new TorusGeometry(r, 0.24, 6, 28).translate(x, y, z), STONE.gothic), dress(new TorusGeometry(r * 0.42, 0.1, 5, 20).translate(x, y, z + 0.1), STONE.gothic), ...spokes];
}

/** Fels, jedes Mal derselbe */
export function rock([w, h, d]: V3, at: V3, color: string, seed: number): Part {
  const ball = new IcosahedronGeometry(1, 4);
  for (const name of ["uv", "normal"]) ball.deleteAttribute(name);
  const g = mergeVertices(ball), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + 0.16 * Math.sin(5 * x + seed * 3.1) * Math.cos(4 * z + seed) + 0.1 * Math.sin(9 * y + 7 * x + seed); p.setXYZ(i, x * k * w, Math.max(-0.2, y) * k * h, z * k * d); }
  g.computeVertexNormals();
  return dress(g.translate(...at), color);
}
/** Rauchfahne: ein Band, das sich mit dem Wind neigt. `look.y` ist die Dichte, der Rand läuft aus. */
export function smoke([x, y, z]: V3, tall: number, lean: number, dense = 1): Part {
  const g = new PlaneGeometry(2, 1, 2, 12), p = g.attributes.position!, fade: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const side = p.getX(i), k = p.getY(i) + 0.5, half = 0.9 + 0.2 * tall * k ** 0.75;
    fade.push((side === 0 ? 1 : 0) * dense * Math.min(1, k * 9 + 0.5) * (1 - k) ** 0.6);
    p.setXYZ(i, x + lean * k ** 1.5 + side * half, y + tall * k, z);
  }
  g.computeVertexNormals();
  const flat = g.toNonIndexed(), source = g.index!, out = dress(flat, "#4a2a30", SMOKE), look = out.attributes.look!;
  for (let i = 0; i < source.count; i++) look.setY(i, fade[source.getX(i)]!);
  return out;
}
