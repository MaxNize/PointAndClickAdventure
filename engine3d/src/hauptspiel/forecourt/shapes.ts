// Netze des Vorplatzes: Boden, Himmelskuppel, Bausteine der Kulisse. Alle tragen dieselben Angaben je Ecke,
// deshalb genügt ein Programm (land.ts). `look`: x = Art (0 fest, 0,03 Feldstein, 0,08 Laub der Ferne, 0,1 Laub vor der Akademie, 0,12 Ferne, 0,16 Ring um das Incendium, 0,25 Incendium, ab 0,3 Mauern und Fels der Akademie (academy/skin.ts), ab 0,35 Holz, Eisen und Laternenglas (craft.ts), 0,6 Rauch, 1 Boden, 2 Himmel), y = Leuchten, beim Feldstein die Höhe über der Erde (0 bis 1), bei Rauch die Dichte, in der Ferne und an der Akademie der Dunst. z, w = Lage im Muster, nur bei diesen Stoffen.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, SphereGeometry } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FAR, heightAt, type V3 } from "./plan.ts";

export const SOLID = 0, BOULDER = 0.03, FOLIAGE = 0.08, SHADED = 0.1, DISTANT = 0.12, RING = 0.16, EMBER = 0.25, WALL = 0.3, SMOKE = 0.6, GROUND = 1, SKY = 2;

export function dress(source: BufferGeometry, color: string, kind = SOLID, glow = 0): BufferGeometry {
  const g = source.index && kind < GROUND ? source.toNonIndexed() : source, n = g.attributes.position!.count, c = new Color(color), colors = new Float32Array(n * 3), looks = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; looks[i * 4] = kind; looks[i * 4 + 1] = glow; }
  for (const name of ["uv", "color"]) g.deleteAttribute(name);
  g.setAttribute("color", new BufferAttribute(colors, 3));
  g.setAttribute("look", new BufferAttribute(looks, 4));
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
