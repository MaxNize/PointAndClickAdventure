// Das Incendium: ein Meteorit von 120 m Breite. Der Umriss bleibt der eines Kiesels, erst aus der Nähe zeigen sich Bruchflächen,
// schräge Schichten und Risse, in denen tief innen Glut steht. Sie ruht: kein Pulsieren, kein Gesicht.
import { IcosahedronGeometry, Vector3, type BufferGeometry, type DataTexture } from "three/webgpu";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { portions } from "../../world/steps.ts";
import { clamp, smooth, STONE } from "./plan.ts";
import { dress, EMBER } from "./shapes.ts";
import { tiled } from "./soil/crumb.ts";
import { addNoise, dice, field } from "./soil/fields.ts";

/** Ausschnitt der Vorderseite um die Mitte, darauf liegt die Karte. Meter bei einem Stein vom Halbmesser `radius`, land.ts dehnt sie auf den wirklichen. */
export const FACE = { x: -64, y: -8, width: 128, height: 64, radius: 50, w: 1024, h: 512 } as const;
/** Schichten liegen schräg, wie der Stein einst aufschlug */
const LAYER = new Vector3(0.34, 0.93, 0.12).normalize();

type P = readonly [number, number];
/** Risse: Linie und größte Breite (m). Kein Riss schließt eine Zelle, sonst sähe der Stein aus wie ein Panzer. */
const CRACKS: readonly { line: readonly P[]; wide: number }[] = [
  { line: [[-9, 46], [-14, 37], [-3, 30], [-13, 18], [-6, 9], [-10, -6]], wide: 1.05 }, { line: [[18, 41], [24, 33], [14, 26], [21, 16], [18, 11]], wide: 0.75 }, { line: [[-38, 22], [-29, 14], [-35, 5], [-31, -4]], wide: 0.5 },
  { line: [[-3, 30], [5, 27], [7, 20]], wide: 0.26 }, { line: [[-13, 18], [-21, 16], [-24, 20]], wide: 0.24 }, { line: [[33, 15], [40, 9], [37, 0]], wide: 0.34 }, { line: [[-6, 9], [2, 5]], wide: 0.2 },
];
/** Teilt jede Strecke mehrmals und schiebt die Mitte zur Seite: So bricht Stein. */
function shatter(line: readonly P[], roll: () => number, times = 4): P[] {
  let points = [...line];
  for (let n = 0; n < times; n++) points = points.flatMap((b, i) => { const a = points[i - 1]; if (!a) return [b]; const dx = b[0] - a[0], dy = b[1] - a[1], off = (roll() - 0.5) * 0.56; return [[(a[0] + b[0]) / 2 - dy * off, (a[1] + b[1]) / 2 + dx * off] as const, b]; });
  return points;
}

/** Rot Glut, Grün Ton des Steins, Blau Bruchkante im Schatten */
export function* faceMap(): Generator<string, DataTexture> {
  const { w, h } = FACE, cell = FACE.width / w, glow = new Float32Array(w * h), edge = new Float32Array(w * h), tone = field(w, h, cell, false), data = new Uint8Array(w * h * 4), roll = dice(7);
  for (const [nx, ny, amount] of [[9, 5, 0.12], [26, 15, 0.12], [80, 44, 0.09], [240, 130, 0.07]] as const) { addNoise(tone, nx, ny, amount, nx + 2); yield "Fels"; }
  const stamp = (x: number, y: number, wide: number) => {
    const ci = (x - FACE.x) / cell, cj = (y - FACE.y) / cell, reach = Math.ceil((wide * 2 + 1.6) / cell);
    for (let j = Math.max(0, Math.floor(cj - reach)); j < Math.min(h, cj + reach); j++) for (let i = Math.max(0, Math.floor(ci - reach)); i < Math.min(w, ci + reach); i++) {
      const at = j * w + i, dx = (i - ci) * cell, dy = (j - cj) * cell, d = Math.sqrt(dx * dx + dy * dy);
      // Man blickt von unten hinein: Die Glut liegt tiefer als der Rand und beleuchtet vor allem die obere Wand.
      glow[at] = Math.max(glow[at]!, Math.exp(-((d / (wide * 0.42)) ** 2)), 0.42 * Math.exp(-((Math.hypot(dx, dy - wide * 0.7) / wide) ** 2)), 0.07 * Math.exp(-d / 1.2));
      edge[at] = Math.max(edge[at]!, Math.exp(-((d / (wide * 1.5)) ** 2)));
    }
  };
  for (const { line, wide } of CRACKS) {
    const points = shatter(line, roll);
    yield* portions("Risse", points.length - 1, 4, (i) => { const b = points[i + 1]!, a = points[i]!, k = i / (points.length - 1), size = wide * (0.35 + 0.65 * Math.sin(Math.PI * clamp(0.12 + 0.8 * k))) * (0.7 + 0.6 * roll()), many = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3); for (let n = 0; n < many; n++) stamp(a[0] + ((b[0] - a[0]) * n) / many, a[1] + ((b[1] - a[1]) * n) / many, size); });
  }
  yield* portions("Fels", h, 64, (j) => { for (let i = 0; i < w; i++) {
    const at = j * w + i, x = FACE.x + i * cell, y = FACE.y + j * cell, band = (x * LAYER.x + y * LAYER.y) * 0.42 + tone.v[at]! * 5, layer = Math.abs((band % 1) - 0.5) * 0.4 + 0.3 * Math.abs(((band * 2.7) % 1) - 0.5);
    data.set([Math.min(1, glow[at]!) * 255, clamp(0.35 + tone.v[at]! + layer) * 255, edge[at]! * 255, 255], at * 4);
  } });
  return tiled(data, w, h, false);
}

/** Körper: ein Vieleck aus vielen Bruchebenen, darin Stufen der Schichten. Die Rückseite und was im Boden steckt, fehlt. */
export function* stone(): Generator<string, BufferGeometry> {
  const ball = new IcosahedronGeometry(1, 44), roll = dice(1905);
  for (const name of ["uv", "normal"]) ball.deleteAttribute(name);
  const g = mergeVertices(ball), p = g.attributes.position!, way = new Vector3(), planes = Array.from({ length: 95 }, () => ({ n: new Vector3(roll() - 0.5, roll() * 0.8 - 0.15, roll() - 0.42).normalize(), d: 0.925 + 0.075 * roll() }));
  yield "Incendium";
  const size = (v: Vector3) => {
    const cut = planes.reduce((least, { n, d }) => { const c = n.dot(v); return c > 0.6 ? Math.min(least, d / c) : least; }, 1.02), t = v.dot(LAYER) * 11 + 0.7 * Math.sin(v.x * 6 + v.z * 4), step = t - Math.floor(t);
    return cut + 0.011 * smooth(0.1, 0.85, step) - 0.011 * smooth(0.85, 1, step) + 0.006 * Math.sin(23 * v.x - 17 * v.y + 9 * v.z);
  };
  yield* portions("Incendium", p.count, 4000, (i) => { way.fromBufferAttribute(p as never, i); const k = size(way) * STONE.radius; p.setXYZ(i, way.x * k * 1.12, way.y * k * 0.96, way.z * k); });
  const kept: number[] = [], index = g.index!;
  for (let i = 0; i < index.count; i += 3) { const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (Math.max(p.getY(a), p.getY(b), p.getY(c)) > -10 && Math.max(p.getZ(a), p.getZ(b), p.getZ(c)) > -14) kept.push(a, b, c); }
  g.setIndex(kept);
  g.computeVertexNormals();
  return dress(g, "#2b1b22", EMBER).translate(...STONE.at);
}
