// Bausteine der Akademie: gedrehte Körper, Bögen, Dächer, Fenster. Meter, y ab dem Fuß des Hügels, vorn ist +z.
import { BoxGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry, Path, PlaneGeometry, Shape, ShapeGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry } from "three/webgpu";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { V3 } from "../plan.ts";
import { dress, SMOKE, SOLID } from "../shapes.ts";
import { AFAR } from "../tones.ts";
import { dice } from "../soil/fields.ts";
import { around, clad, flat, STONE, type Lay } from "./skin.ts";

export type Part = BufferGeometry;
type Pair = readonly [number, number];
export { STONE };
/** Licht hinter den Fenstern: Kerzen, Lampen, Schmelzofen */
export const LIGHT = { candle: "#ffab52", lamp: "#ffbe5a", fire: "#ff7a2e" } as const;

export const post = (low: number, high: number, tall: number, [x, y, z]: V3, color: string, sides = 14): Part => clad(new CylinderGeometry(high, low, tall, sides).translate(x, y + tall / 2, z), color, around([x, y, z]));
/** Quader */
export const block = (size: V3, at: V3, color: string): Part => clad(new BoxGeometry(...size).translate(...at), color, flat);
/** Drehkörper aus Halbmesser und Höhe, von unten nach oben */
export const turned = (line: readonly Pair[], at: V3, color: string, sides = 20, roof = false): Part => clad(new LatheGeometry(line.map(([r, y]) => new Vector2(r, y)), sides).translate(...at), color, around(at), roof);
/** Helm mit geschwungenem Fuß */
export const spire = (r: number, tall: number, at: V3, color: string = STONE.roof, sides = 8): Part => turned([[r * 0.9, -0.3], [r * 1.24, 0], [r * 0.92, tall * 0.07], [r * 0.56, tall * 0.28], [r * 0.27, tall * 0.6], [0.07, tall], [0.07, tall * 1.12]], at, color, sides, true);
export const ring = (r: number, thick: number, at: V3, tilt: Pair, color: string): Part => clad(new TorusGeometry(r, thick, 6, 28).rotateX(tilt[0]).rotateZ(tilt[1]).translate(...at), color, flat);
export const pipe = (points: readonly V3[], r: number, color: string): Part => clad(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 40, r, 10), color, flat);
export const cone = (r: number, tall: number, [x, y, z]: V3, color: string, sides = 4): Part => clad(new ConeGeometry(r, tall, sides).rotateY(Math.PI / sides).translate(x, y + tall / 2, z), color, sides > 5 ? around([x, y, z]) : flat, true);

/** Haus mit Satteldach, `along`: Richtung des Firsts, `tiles`: Farbe des Dachs */
export function house([w, h, d]: V3, [x, y, z]: V3, rise: number, color: string, along: "x" | "z" = "x", tiles: string = STONE.roof): Part[] {
  const wide = (along === "x" ? d : w) / 2 + 0.5, deep = (along === "x" ? w : d) + 0.8, slope = new Shape([new Vector2(-wide, 0), new Vector2(wide, 0), new Vector2(0, rise)]);
  const roof = new ExtrudeGeometry(slope, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2);
  if (along === "x") roof.rotateY(Math.PI / 2);
  return [block([w, h, d], [x, y + h / 2, z], color), clad(roof.translate(x, y + h - 0.1, z), tiles, flat, true)];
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
  return clad(new ExtrudeGeometry(wall, { depth: deep, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -deep / 2).rotateY(-Math.atan2(to[2] - from[2], to[0] - from[0])).translate(from[0], 0, from[2]), color, flat);
}
/** Zinnenkranz */
export const crown = (r: number, [x, y, z]: V3, color: string, count = 12): Part[] => Array.from({ length: count }, (_, i) => { const a = (i / count) * 2 * Math.PI; return clad(new BoxGeometry(r * 0.3, 1.1, 0.5).rotateY(a).translate(x + r * Math.sin(a), y + 0.5, z + r * Math.cos(a)), color, flat); });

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

/** Bruchebenen eines Felsens: Halbmesser in eine Richtung. So hat er Kanten und Flächen statt einer gekneteten Haut. */
function broken(roll: () => number, many: number, low: number): (x: number, y: number, z: number) => number {
  const all = Float64Array.from(Array.from({ length: many }, (_, i) => { const up = 1 - (2 * (i + roll())) / many, a = i * 2.4 + roll(), k = Math.sqrt(1 - up * up); return [k * Math.cos(a), up, k * Math.sin(a), low + (1 - low) * roll()]; }).flat());
  return (x, y, z) => {
    let least = 1.12;
    for (let i = 0; i < all.length; i += 4) { const toward = all[i]! * x + all[i + 1]! * y + all[i + 2]! * z; if (toward > 0.3) least = Math.min(least, all[i + 3]! / toward); }
    return least;
  };
}
/** Fels, jedes Mal derselbe. Der Umriss folgt weichen Wellen, darin sitzen gebrochene Flächen. */
export function rock([w, h, d]: V3, at: V3, color: string, seed: number): Part {
  const ball = new IcosahedronGeometry(1, 16), roll = dice(900 + seed), coarse = broken(roll, 60, 0.87), fine = broken(roll, 260, 0.96);
  for (const name of ["uv", "normal"]) ball.deleteAttribute(name);
  const g = mergeVertices(ball), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = (1 + 0.16 * Math.sin(5 * x + seed * 3.1) * Math.cos(4 * z + seed) + 0.1 * Math.sin(9 * y + 7 * x + seed)) * Math.min(coarse(x, y, z), fine(x, y, z)); p.setXYZ(i, x * k * w, Math.max(-0.2, y) * k * h, z * k * d); }
  g.computeVertexNormals();
  // Schräg von vorn oben projiziert, zu den Seiten nach hinten umgelegt: So zieht sich das Muster nirgends lang.
  const lay: Lay = (corners) => corners.map(({ x, y, z }) => { const back = z - at[2], off = x - at[0]; return [off - 0.8 * back * Math.max(-1, Math.min(1, off / w)) + seed * 3.7, y - 0.6 * back] as const; });
  return clad(g.translate(...at), color, lay);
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
  const flat = g.toNonIndexed(), source = g.index!, out = dress(flat, AFAR.smoke, SMOKE), look = out.attributes.look!;
  for (let i = 0; i < source.count; i++) look.setY(i, fade[source.getX(i)]!);
  return out;
}
