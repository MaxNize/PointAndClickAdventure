// Zeichen von Leben im Tal: zwei Höfe mit Licht in den Stuben, ein Feldweg mit Zaun, Heuhaufen, eine Laterne am Hoftor.
import { BufferAttribute, BufferGeometry, SphereGeometry } from "three/webgpu";
import { house, LIGHT, pane } from "./academy/kit.ts";
import { clamp, heightAt, type V3 } from "./plan.ts";
import { box, DISTANT, dress } from "./shapes.ts";
import { dice } from "./soil/fields.ts";

const WALL = "#2a1a1a", BARN = "#22140f", ROOF = "#170d11", HAY = "#6b4526", TRACK = "#7a5638", WOOD = "#1c1110";
type Spot = readonly [number, number];
const MIST = 0.045;

/** Haus ohne Keller auf unebenem Boden: Die Wand reicht einen Meter hinab. */
function cottage(x: number, z: number, [w, h, d]: V3, rise: number, color: string, along: "x" | "z"): BufferGeometry[] {
  const y = heightAt(x, z), parts = house([w, h + 1, d], [x, y - 1, z], rise, color, along);
  for (const { attributes: { look, position } } of parts) for (let i = 0; i < position!.count; i++) look!.setXY(i, DISTANT, MIST + 0.24 * clamp(1 - (position!.getY(i) - y) / 2.4));
  return parts;
}
const stub = (x: number, z: number, y: number, tall: number) => dress(box([0.9, tall, 0.9], [x, heightAt(x, z) + y + tall / 2, z], ROOF), ROOF, DISTANT, MIST);
/** Fenster zum Platz hin: warm und klein, mit dunklem Kreuz */
const light = (x: number, z: number, up: number, bright: number, size = 0.95) => { const y = heightAt(x, z) + up; return [pane([size, size * 1.15], [x, y, z], bright, LIGHT.candle), dress(box([0.09, size * 1.15, 0.04], [x, y, z + 0.05], ROOF), ROOF, DISTANT, MIST), dress(box([size, 0.09, 0.04], [x, y + 0.1, z + 0.05], ROOF), ROOF, DISTANT, MIST)]; };

/** Haufen Heu: unten breit, oben rund, mit einer Stange in der Mitte */
function stack(x: number, z: number, tall: number): BufferGeometry[] {
  const g = new SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 0.5 * (1 - 0.35 * y ** 3) * (1 + 0.05 * Math.sin(p.getX(i) * 9 + x) + 0.04 * Math.sin(y * 13 + z)); p.setXYZ(i, p.getX(i) * k * tall, y * tall, p.getZ(i) * k * tall); }
  g.computeVertexNormals();
  const y = heightAt(x, z) - 0.15;
  return [dress(g.translate(x, y, z), HAY, DISTANT, MIST), dress(box([0.12, 0.7, 0.12], [x, y + tall + 0.2, z], WOOD), WOOD, DISTANT, MIST)];
}
/** Glatter Bogen durch Stützpunkte (Catmull-Rom) */
function bend(line: readonly Spot[], t: number): Spot {
  const s = clamp(t) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(s)), k = s - i, at = (n: number) => line[Math.min(line.length - 1, Math.max(0, n))]!, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const mix = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * k + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * k * k + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * k ** 3);
  return [mix(0), mix(1)];
}
/** Feldweg: ein helles Band knapp über dem Boden */
function track(line: readonly Spot[], wide: number): BufferGeometry {
  const points: number[] = [], index: number[] = [], count = 60;
  for (let i = 0; i <= count; i++) {
    const [x, z] = bend(line, i / count), [nx, nz] = bend(line, (i + 0.5) / count), [bx, bz] = bend(line, (i - 0.5) / count), long = Math.hypot(nx - bx, nz - bz), sx = -(nz - bz) / long, sz = (nx - bx) / long, half = wide * (0.5 + 0.08 * Math.sin(i * 1.7));
    for (const side of [-half, half]) points.push(x + sx * side, heightAt(x + sx * side, z + sz * side) + 0.2, z + sz * side);
    if (i) { const a = i * 2; index.push(a - 2, a - 1, a, a, a - 1, a + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(index); g.computeVertexNormals();
  return dress(g, TRACK, DISTANT, MIST);
}
/** Weidezaun, von Hand gesetzt: Pfosten ungleich hoch, zwei Stangen, hier und da fehlt eine */
function fence(line: readonly Spot[], count: number, roll: () => number): BufferGeometry[] {
  const feet = Array.from({ length: count }, (_, i): V3 => { const [x, z] = bend(line, i / (count - 1)); return [x, heightAt(x, z), z]; }), dim = (g: BufferGeometry) => dress(g, WOOD, DISTANT, MIST);
  return feet.flatMap(([x, y, z], i) => {
    const tall = 1.15 + 0.25 * roll(), post = dim(box([0.17, tall + 0.3, 0.17], [x, y + tall / 2 - 0.15, z], WOOD)), next = feet[i + 1];
    if (!next) return [post];
    const [dx, dy, dz] = [next[0] - x, next[1] - y, next[2] - z], long = Math.hypot(dx, dy, dz);
    return [post, ...[0.95, 0.5].filter(() => roll() > 0.12).map((up) => dim(box([long, 0.11, 0.09], [0, 0, 0], WOOD).rotateZ(Math.asin(dy / long)).rotateY(-Math.atan2(dz, dx)).translate(x + dx / 2, y + dy / 2 + up + 0.08 * (roll() - 0.5), z + dz / 2)))];
  });
}

const LANE: readonly Spot[] = [[-14, -40], [-27, -58], [-34, -80], [-50, -99], [-62, -110], [-67, -123]], DROVE: readonly Spot[] = [[60, -34], [92, -50], [118, -70], [146, -80]];
/** Hof links: Wohnhaus, Scheune quer dazu, Schuppen. Hof rechts: kleiner, auf dem Hang */
export function farms(): BufferGeometry[] {
  const roll = dice(417);
  const left = [...cottage(-69, -130, [10, 3.2, 6], 3, WALL, "x"), ...cottage(-79, -133, [7, 3.8, 11], 3.6, BARN, "z"), ...cottage(-60.5, -128, [4, 2, 3.6], 1.3, BARN, "x"), stub(-66.4, -130.4, 4.6, 2), ...light(-71, -126.9, 1.9, 2.4), ...light(-68.6, -126.9, 1.9, 1.7), ...light(-65.6, -126.9, 1.9, 2.8), ...light(-69.2, -126.6, 4.2, 1.4, 0.7)];
  const right = [...cottage(150, -86, [9, 3, 6], 2.8, WALL, "x"), ...cottage(141, -89, [6, 3.4, 9], 3.2, BARN, "z"), stub(152.6, -86.4, 4.2, 1.9), ...light(148, -82.9, 1.8, 2.4), ...light(150.4, -82.9, 1.8, 2.9), ...light(153, -82.9, 1.8, 1.6), ...light(141, -84.3, 4.5, 2.3, 0.8), ...light(151, -83.4, 3.9, 2.7, 0.8)];
  const gate = [[-64, -119], [144, -78]].map(([x, z]) => { const y = heightAt(x!, z!); return [dress(box([0.16, 2.2, 0.16], [x!, y + 1.1, z!], WOOD), WOOD, DISTANT, MIST), box([0.42, 0.5, 0.42], [x!, y + 2.35, z!], LIGHT.lamp, 2.8)]; }).flat();
  const hay = ([[-46.5, -84, 1.5], [-52, -90, 1.8], [-54.8, -90.5, 1.4], [-64, -87, 1.7], [-70, -94, 1.8], [104, -62, 1.9], [110, -66, 1.7]] as const).flatMap(([x, z, tall]) => stack(x, z, tall));
  const beside = (line: readonly Spot[], off: number) => line.map(([x, z]): Spot => [x - off, z - off * 0.6]);
  return [...left, ...right, ...gate, ...hay, track(LANE, 3.2), track(DROVE, 3), ...fence(beside(LANE.slice(1), 3.4), 26, roll), ...fence(beside(DROVE, -3), 22, roll)];
}
