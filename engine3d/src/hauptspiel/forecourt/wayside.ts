// Der Weg zur Akademie: Trittplatten bis über die Kante, ein Wegstein, ein Geländer und eine Kette kleiner Laternen durch die Senke bis
// zum Fuß der Bogenbrücke. Dazu lose Steine auf dem Platz. Alles im Material der Kulisse.
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry, type BufferGeometry } from "three/webgpu";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { LIGHT } from "./academy/kit.ts";
import { boulder } from "./boulder.ts";
import { made } from "./craft.ts";
import { portions } from "../../world/steps.ts";
import { clamp, heightAt, type V3 } from "./plan.ts";
import { BOULDER, dress, GROUND, join } from "./shapes.ts";
import { dice } from "./soil/fields.ts";
import { pebbles, WAY, type Pebble } from "./soil/yard.ts";

const WOOD = "#43382f", IRON = "#272122", ROCK = "#3a2d29", SLAB = "#6f5a4d";
/** Punkt am Weg, `side` Meter rechts der Mitte, dazu die Richtung des Wegs um y */
export function onWay(along: number, side = 0): { at: V3; turn: number } {
  let left = along;
  for (let i = 1; i < WAY.length; i++) {
    const [ax, az] = WAY[i - 1]!, [bx, bz] = WAY[i]!, long = Math.hypot(bx - ax, bz - az);
    if (left > long && i < WAY.length - 1) { left -= long; continue; }
    const dx = (bx - ax) / long, dz = (bz - az) / long, x = ax + dx * left - dz * side, z = az + dz * left + dx * side;
    return { at: [x, heightAt(x, z), z], turn: Math.atan2(-dx, -dz) };
  }
  throw new Error("Der Weg hat keine Strecke.");
}
/** Laternen: die ersten dicht, dann immer weiter auseinander, abwechselnd links und rechts */
const POSTS = Array.from({ length: 15 }, (_, i) => ({ along: 9 + 8.5 * i + 0.17 * i * i, side: i % 2 ? -1.35 : 1.35, tall: 1.55 }));
const headOf = ({ along, side, tall }: (typeof POSTS)[number]): V3 => { const { at: [x, y, z] } = onWay(along, side); return [x, y + tall, z]; };
export const LAMPS: readonly V3[] = POSTS.map(headOf);

function lantern([x, y, z]: V3, far: boolean): BufferGeometry[] {
  // Fern zählt nur noch der helle Punkt, deshalb wächst er etwas.
  const s = far ? 1.7 : 1;
  const flame: V3 = [x, y - 0.04, z], iron = (g: BufferGeometry, size: readonly [number, number]) => made(g, IRON, "eisen", size, flame, x);
  return [made(new BoxGeometry(0.13 * s, 0.17 * s, 0.13 * s).translate(x, y - 0.02, z), LIGHT.lamp, "glas", [1, 1]), iron(new BoxGeometry(0.18, 0.025, 0.18).translate(x, y - 0.12, z), [0.18, 0.05]), iron(new ConeGeometry(0.15, 0.13, 4).rotateY(Math.PI / 4).translate(x, y + 0.135, z), [0.8, 0.2]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => iron(new BoxGeometry(0.014, 0.2, 0.014).translate(x + a! * 0.07, y - 0.02, z + b! * 0.07), [0.014, 0.2]))];
}
/** Schaft aus Gusseisen, in Ringe geteilt, damit der Schein der Flamme nach unten ausläuft. Um drei Seiten gedreht liegt die Naht hinten. */
const shaft = ([x, y, z]: V3, tall: number, head: number) => made(new CylinderGeometry(0.035, 0.05, tall, 7, 14).rotateY((6 * Math.PI) / 7).translate(x, y + tall / 2, z), IRON, "eisen", [0.27, tall], [x, head - 0.04, z], x);
const posts = () => POSTS.flatMap((p, i) => { const [x, y, z] = headOf(p); return [shaft([x, y - p.tall - 0.08, z], p.tall - 0.05, y), ...lantern([x, y, z], i > 3)]; });

/** Stangen laufen fast in Blickrichtung. Der Saum des Gegenlichts (craft.ts) nähme deshalb ihre ganze Seite ein und sie sähen wie helle Würmer aus. Ihre Seiten blicken zum Platz, nur die Oberkante fängt Licht. */
function shadeSides(g: BufferGeometry): BufferGeometry {
  const n = g.attributes.normal!;
  for (let i = 0; i < n.count; i++) { const top = clamp((n.getY(i) - 0.6) / 0.35), x = n.getX(i) * 0.3, y = n.getY(i) * (0.3 + 0.7 * top), z = (1 - top) * 0.9 + 0.1, long = Math.hypot(x, y, z); n.setXYZ(i, x / long, y / long, z / long); }
  return g;
}
/** Holzgeländer links des Wegs, von Hand gezimmert: Pfosten nie ganz gerade, die Stangen hängen etwas durch */
function railing(): BufferGeometry[] {
  const roll = dice(29), feet = Array.from({ length: 11 }, (_, i) => onWay(7.4 + i * 1.9, -1.62 - 0.08 * roll()).at), tops = feet.map(([x, y, z]): V3 => [x + 0.05 * (roll() - 0.5), y + 0.82 + 0.07 * roll(), z]);
  const bar = (a: V3, b: V3, r: number) => { const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(dx, dy, dz); return made(new CylinderGeometry(r, r * 1.15, long + 0.05, 10).rotateY(Math.PI).rotateX(Math.PI / 2).rotateX(-Math.asin(dy / long)).rotateY(Math.atan2(dx, dz)).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), WOOD, "holz", [6.3 * r, long], undefined, a[0] * 3.1 + b[1]); };
  return [...feet.map((f, i) => bar([f[0], f[1] - 0.1, f[2]], [tops[i]![0], tops[i]![1] + 0.07, tops[i]![2]], 0.042)), ...tops.slice(1).flatMap((t, i) => [0, -0.36].map((low) => shadeSides(bar([tops[i]![0], tops[i]![1] + low - 0.03 * roll(), tops[i]![2]], [t[0], t[1] + low - 0.03 * roll(), t[2]], 0.03))))];
}

/** Feldstein: unten hängt Erde an ihm, deshalb kennt jede Ecke ihre Höhe über dem Boden. `tall`: ab hier ist er sauber (m) */
function bedded(source: BufferGeometry, color: string, ground: number, tall: number): BufferGeometry {
  const g = dress(source, color, BOULDER), { position, look } = g.attributes;
  for (let i = 0; i < position!.count; i++) look!.setY(i, clamp((position!.getY(i) - ground) / tall));
  return g;
}
/** Block mit abgewetzten Kanten und gewölbtem Kopf */
function hewn(): BufferGeometry {
  const g = new CylinderGeometry(0.2, 0.27, 0.74, 40, 26).translate(0, 0.37, 0), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + 0.05 * Math.sin(y * 13 + x * 11) * Math.cos(z * 9 + y * 5) + 0.022 * Math.sin(y * 41 + x * 29) + 0.012 * Math.sin(x * 83 - y * 71), top = clamp((y - 0.5) / 0.24); p.setXYZ(i, x * k * (1 - 0.22 * top ** 3), y - 1.3 * top * (x * x + z * z) + 0.02 * x, z * 0.62 * k); }
  g.computeVertexNormals();
  const out = bedded(g, ROCK, 0.1, 0.3), { position, color } = out.attributes, moss = new Color("#1f1d0e"), tint = new Color();
  for (let i = 0; i < position!.count; i++) { const y = position!.getY(i), wet = clamp((0.34 - y) / 0.2 + 0.7 * Math.sin(position!.getX(i) * 31 + y * 23)) * 0.85; tint.fromBufferAttribute(color as never, i).lerp(moss, wet); color!.setXYZ(i, tint.r, tint.g, tint.b); }
  return out;
}
/** Wegstein am Rand des Platzes: ein grob behauener Block, darin das Zeichen der Akademie, ein Kreis im Dreieck, und ein Pfeil geradeaus */
function waystone(): BufferGeometry[] {
  const place = (g: BufferGeometry) => g.rotateZ(-0.05).rotateY(-0.3).translate(7.5, -0.15, -0.3), carved = (g: BufferGeometry) => dress(place(g), "#160c0c");
  const roll = dice(83), body = hewn(), front = 0.172, bar = (long: number, x: number, y: number, a: number) => carved(new BoxGeometry(long, 0.014, 0.05).rotateZ(a).translate(x, y, front));
  const sign = [bar(0.19, 0, 0.4, 0), bar(0.19, -0.048, 0.482, Math.PI / 3), bar(0.19, 0.048, 0.482, -Math.PI / 3), carved(new TorusGeometry(0.036, 0.006, 5, 18).scale(1, 1, 3).translate(0, 0.452, front)), bar(0.17, 0, 0.26, Math.PI / 2), bar(0.08, -0.026, 0.32, Math.PI / 4), bar(0.08, 0.026, 0.32, -Math.PI / 4)];
  return [place(body), ...[[-0.27, 0.13, 0.09], [0.24, 0.17, 0.07], [0.31, 0, 0.1], [-0.06, 0.21, 0.06]].map(([x, z, r]) => bedded(place(boulder(12, 0.08, roll).scale(1.4 * r!, 0.65 * r!, r!).translate(x!, 0.14, z!)), "#33271f", 0, 0.05)), ...sign];
}

/** Trittplatten im Weg, jede anders gebrochen, halb in die Erde gesunken und nach unten hin lückenhaft */
function slabs(): BufferGeometry[] {
  const roll = dice(77);
  return Array.from({ length: 30 }, (_, i) => {
    const r = 0.2 + 0.17 * roll(), { at: [x, y, z] } = onWay(3.7 + i * 0.3 + 0.2 * roll(), (((i * 2) % 3) - 1) * 0.5 + 0.22 * (roll() - 0.5)), g = new CylinderGeometry(r * 0.94, r, 0.09, 5 + Math.floor(roll() * 3)).scale(1.15, 1, 0.8).rotateY(roll() * 6).rotateX(0.05 * (roll() - 0.5)).rotateZ(0.05 * (roll() - 0.5));
    return dress(g.translate(x, y - 0.03 - 0.012 * roll(), z).toNonIndexed(), i % 3 ? SLAB : "#5d4a40", GROUND, 1);
  });
}

/** Kiesel: Kugeln in zwei Feinheiten, einmal verschweißt: Je Stein genügt dann eine Kopie. */
const balls = () => [0, 1].map((detail) => { const ball = new IcosahedronGeometry(1, detail); for (const name of ["uv", "normal"]) ball.deleteAttribute(name); return mergeVertices(ball); });
function* loose(): Generator<string, BufferGeometry[]> {
  const shapes = balls(), roll = dice(31), crack = dice(67), tones = ["#3b2c25", "#2e221f", "#463630", "#352927"];
  const all = pebbles(), one = ({ x, z, r }: Pebble, n: number) => {
    const [a, b, c] = [roll(), roll(), roll()].map((v) => 0.75 + 0.5 * v) as [number, number, number], turn = roll() * 6.3, y = heightAt(x, z), k = 1 / r;
    // Größere Steine sind gebrochen, nicht rund geschliffen: Flache Seiten und Kanten nehmen dem Rund das Ei.
    if (r > 0.024) return bedded(boulder(r > 0.045 ? 14 : 9, 0.09, crack).scale(r * a, r * 0.66 * b, r * c).rotateY(turn).translate(x, y + r * 0.04, z), tones[n % 4]!, y, r * 0.35);
    const g = shapes[r > 0.018 ? 1 : 0]!.clone().scale(r, r, r), p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) { const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)], bump = 1 + 0.08 * Math.sin(px * k * 2.1 + n) * Math.cos(pz * k * 1.7 + py * k) + 0.025 * Math.sin(px * k * 7 + pz * k * 6); p.setXYZ(i, px * a * bump, py * 0.62 * b * bump, pz * c * bump); }
    g.rotateY(turn).translate(x, y + r * 0.04, z).computeVertexNormals();
    return bedded(g, tones[n % 4]!, y, r * 0.35);
  }, out: BufferGeometry[] = [];
  yield* portions("Steine", all.length, 100, (n) => void out.push(one(all[n]!, n)));
  return out;
}
export function* wayside(): Generator<string, BufferGeometry> {
  const parts: BufferGeometry[] = [];
  for (const make of [posts, railing, waystone, slabs]) parts.push(...make());
  yield "Weg";
  parts.push(...yield* loose());
  return join(parts);
}
