// Netze des Vorplatzes: Boden, Himmelskuppel, Kulisse als Umriss. Alle tragen dieselben Angaben je Ecke,
// deshalb genügt ein Programm (land.ts). `look`: x = Art (0 fest, 0,25 Glut im Incendium, 1 Boden, 2 Himmel), y = Leuchten.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, IcosahedronGeometry, SphereGeometry } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FAR, heightAt, SCHOOL, STONE, type V3 } from "./plan.ts";

export const SOLID = 0, EMBER = 0.25, GROUND = 1, SKY = 2;

export function dress(source: BufferGeometry, color: string, kind = SOLID, glow = 0): BufferGeometry {
  const g = source.index && kind < GROUND ? source.toNonIndexed() : source, n = g.attributes.position!.count, c = new Color(color), colors = new Float32Array(n * 3), looks = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { colors.set([c.r, c.g, c.b], i * 3); looks.set([kind, glow], i * 2); }
  for (const name of ["uv", "color"]) g.deleteAttribute(name);
  g.setAttribute("color", new BufferAttribute(colors, 3));
  g.setAttribute("look", new BufferAttribute(looks, 2));
  return g;
}
export const join = (parts: BufferGeometry[]) => mergeGeometries(parts);
export const box = (size: V3, at: V3, color: string, glow = 0) => dress(new BoxGeometry(...size).translate(...at), color, SOLID, glow);

/** Linien von der Mitte aus, erst gleichmäßig, dann immer weiter */
function lines(from: number, to: number, step: (v: number) => number, end: number): number[] {
  const out = [from];
  while (out.at(-1)! < to) out.push(out.at(-1)! + step(out.at(-1)!));
  for (let d = 5; out.at(-1)! < end; d *= 1.16) out.push(out.at(-1)! + d);
  for (let d = 5; out[0]! > -end; d *= 1.16) out.unshift(out[0]! - d);
  return out;
}

export function terrain(): BufferGeometry {
  const xs = lines(-130, 90, () => 2, FAR), zs = lines(-60, 225, (z) => (z > -18 && z < 30 ? 0.5 : 2.5), FAR), w = xs.length, points = new Float32Array(w * zs.length * 3), index: number[] = [];
  zs.forEach((z, j) => xs.forEach((x, i) => points.set([x, heightAt(x, z), z], (j * w + i) * 3)));
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(points, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return dress(g, "#2a1b14", GROUND);
}

/** Von innen zu sehen, wandert mit der Kamera mit */
export const dome = () => dress(new SphereGeometry(FAR * 0.93, 48, 32).scale(-1, 1, 1), "#000000", SKY);

export function stone(): BufferGeometry {
  const g = new IcosahedronGeometry(STONE.radius, 9), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / STONE.radius, y = p.getY(i) / STONE.radius, z = p.getZ(i) / STONE.radius, k = 1 + 0.022 * Math.sin(5 * x + 3 * z) + 0.02 * Math.sin(9 * y + 6 * x) + 0.013 * Math.sin(23 * x - 17 * y);
    p.setXYZ(i, x * k * STONE.radius * 1.12, y * k * STONE.radius * 0.96, z * k * STONE.radius);
  }
  g.computeVertexNormals();
  const cracks = [[[-6, 45], [-9, 36], [-2, 28], [-8, 18], [-1, 6]], [[14, 42], [19, 33], [12, 26], [20, 15]], [[-27, 30], [-22, 22], [-30, 12]]] as const;
  const seams = cracks.flatMap((line) => line.slice(1).map((b, i) => { const a = line[i]!, dx = b[0] - a[0], dy = b[1] - a[1], h = Math.hypot(dx, dy); return dress(new BoxGeometry(0.8, h + 0.6, 0.8).rotateZ(-Math.atan2(dx, dy)).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 44 - Math.abs(b[1] - 14) * 0.42), "#ffb040", EMBER, 2.2); }));
  return join([dress(g, "#1c1116"), ...seams]).translate(...STONE.at);
}

/** Umriss der Akademie nach dem Storyboard, 48 m breit, 47 m hoch */
export function school(): BufferGeometry {
  const wall = "#1a0f15", tower = (x: number, w: number, h: number, roof: number) => [box([w, h, w], [x, h / 2, 0], wall), dress(new ConeGeometry(w * 0.78, roof, 4).rotateY(Math.PI / 4).translate(x, h + roof / 2, 0), wall)];
  const windows = ([[-15, 32], [-15, 18], [-3, 23], [2.5, 13], [10.5, 26], [17.5, 16]] as const).map(([x, y]) => box([1.5, 3, 0.6], [x, y, 9.3], "#ffbe5a", 1.5));
  return join([box([26, 29, 17], [-11, 14.5, 0], wall), box([24, 25, 17], [12, 12.5, 0], wall), ...tower(-15, 7.5, 36, 11), ...tower(4, 7.5, 34, 9), ...tower(18, 6, 29, 8), ...windows]).rotateY(-0.32).translate(...SCHOOL.at);
}

