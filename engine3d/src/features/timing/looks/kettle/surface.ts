// Oberfläche des Suds für die nahe Ansicht (FA-E-63): eine glatte Haut und darauf feine Schlieren, die beim Rühren nachziehen. Die des Assets
// ist für die Totale gebaut, von Nahem sieht man ihre Ecken. Alle Normalen kippen wie dort von der tiefen Sonne weg, sonst wird der Sud weiß.
import { BufferAttribute, BufferGeometry, Mesh, type Material } from "three/webgpu";
import { LEVEL } from "./level.ts";

const WIDE = 0.311, RINGS = 34, AROUND = 96, ARMS = 13, STEPS = 44, TILT = (36 * Math.PI) / 180, AWAY = Math.atan2(0.958, 0.287);
type V3 = readonly [number, number, number];
/** Normale mit flacher Welle. Ohne `x` und `z` die mittlere */
function normalAt(x = 0, z = 0, wave = 0): V3 {
  const lean = TILT + wave * 0.14 * (Math.sin(x * 31 + z * 17) + 0.6 * Math.sin(z * 53 - x * 23 + 1.7)), turn = AWAY + wave * 0.3 * Math.sin(x * 21 - z * 29 + 0.6);
  return [Math.sin(lean) * Math.cos(turn), Math.cos(lean), Math.sin(lean) * Math.sin(turn)];
}
/** Netz mit allem, was das Material liest. Die Bemalung kommt von einer Ecke des Vorbilds. */
export function dress(geometry: BufferGeometry, like: BufferGeometry): BufferGeometry {
  const color = like.getAttribute("color"), { count } = geometry.getAttribute("position");
  if (color) { const { itemSize } = color, one = Array.from({ length: itemSize }, (_, c) => color.getComponent(0, c)); geometry.setAttribute("color", new BufferAttribute(new Float32Array(Array.from({ length: count * itemSize }, (_, i) => one[i % itemSize]!)), itemSize)); }
  return geometry;
}
function build(points: readonly V3[], normals: readonly V3[], index: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points.flat()), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normals.flat()), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(points.flatMap(([x, , z]) => [x, z])), 2));
  g.setIndex(index);
  return g;
}
/** Zwei Dreiecke je Feld eines Gitters, nach oben gewandt */
const quads = (rows: number, cols: number, from = 0) => Array.from({ length: rows * cols }, (_, n) => { const i = Math.floor(n / cols), j = n % cols, a = from + i * (cols + 1) + j, c = a + cols + 1; return [a, a + 1, c, a + 1, c + 1, c]; }).flat();

function disc(): BufferGeometry {
  const points: V3[] = [], normals: V3[] = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= AROUND; j++) { const q = (WIDE * i) / RINGS, a = (2 * Math.PI * j) / AROUND, x = Math.cos(a) * q, z = Math.sin(a) * q; points.push([x, LEVEL + 0.0035, z]); normals.push(normalAt(x, z, 1)); }
  return build(points, normals, quads(RINGS, AROUND));
}
/** Adern auf einer Spirale um die Mitte, jede schwillt an und läuft spitz aus */
function veins(): BufferGeometry {
  const points: V3[] = [], index: number[] = [], part = (n: number) => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
  for (let k = 0; k < ARMS; k++) {
    const from = 0.045 + 0.13 * part(k), to = Math.min(0.285, from + 0.07 + 0.12 * part(k + 40)), turn = ((k + 0.7 * part(k + 80)) / ARMS) * 2 * Math.PI, wide = 0.0035 + 0.006 * part(k + 120);
    index.push(...quads(STEPS, 1, points.length));
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS, q = from + (to - from) * t, a = turn - 8.5 * q + 0.09 * Math.sin(q * 60 + k), w = wide * Math.sin(Math.PI * t) ** 0.8 * (0.8 + 0.2 * Math.sin(q * 90 + 2 * k));
      for (const side of [-1, 1]) points.push([Math.cos(a) * (q + side * w), LEVEL + 0.0055, Math.sin(a) * (q + side * w)]);
    }
  }
  return build(points, points.map(() => normalAt()), index);
}

export function createSurface(blue: Mesh, pale: Mesh) {
  const skin = new Mesh(dress(disc(), blue.geometry), blue.material as Material), streaks = new Mesh(dress(veins(), pale.geometry), pale.material as Material), normal = streaks.geometry.getAttribute("normal") as BufferAttribute;
  for (const m of [skin, streaks]) { m.castShadow = false; m.receiveShadow = true; }
  let shown = false;
  skin.visible = streaks.visible = false;
  return {
    meshes: [skin, streaks],
    show(on: boolean) { if (on === shown) return; shown = on; skin.visible = streaks.visible = on; blue.visible = pale.visible = !on; },
    /** `glow`: Leuchten des Suds, `angle`: wie weit die Schlieren gezogen sind (rad) */
    update(glow: number, angle: number) {
      skin.userData.glow = glow; streaks.userData.glow = glow * 1.7;
      if (streaks.rotation.y === angle) return;
      streaks.rotation.y = angle;
      // Das Netz dreht sich, die Neigung bleibt, wo sie ist.
      const [x, y, z] = normalAt(), c = Math.cos(angle), s = Math.sin(angle);
      for (let i = 0; i < normal.count; i++) normal.setXYZ(i, x * c - z * s, y, x * s + z * c);
      normal.needsUpdate = true;
    },
    dispose() { this.show(false); for (const m of [skin, streaks]) { m.geometry.dispose(); m.removeFromParent(); } },
  };
}
