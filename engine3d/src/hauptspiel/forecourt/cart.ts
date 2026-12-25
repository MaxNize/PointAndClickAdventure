// Das Gefährt trägt 340.000 Dreiecke. Aus der Ferne und in der Schattenkarte sind die meisten kleiner als ein Bildpunkt. Hinter dem
// ganzen Netz liegt deshalb ein grobes aus denselben Ecken: Ecken in derselben Zelle zählen als eine, was dabei zusammenfällt, fehlt.
// Umgeschaltet wird nur, welcher Teil der Liste gezeichnet wird. So entsteht mitten in der Fahrt nichts Neues.
import { BufferAttribute, FrontSide, Vector3, type Material, type Mesh, type Object3D, type PerspectiveCamera } from "three/webgpu";
import { SUN } from "./plan.ts";

/** Zelle des groben Netzes (m), rund ein Bildpunkt der Schattenkarte (shade.ts) */
export const CELL = 0.01;
/** Unter so vielen Bildpunkten je Meter (Ausgabe 1440p) genügt das grobe Netz: Eine Zelle ist dann höchstens einen halben breit. */
const COARSE = 0.5 / CELL, HEIGHT = 1440;
/** Der Rumpf neigt sich im Gehen höchstens um 12°. Flächen, die der Sonne deutlicher zugewandt sind, zeichnet die Schattenkarte nie, sie liest Rückseiten. */
const TOWARD_SUN = 0.34;

/** Erste Ecke jeder Zelle, je Ecke des Netzes */
function welded(p: ArrayLike<number>, cell: number): Uint32Array {
  const first = new Map<number, number>(), key = (v: number) => Math.round(v / cell) + 4096;
  return Uint32Array.from({ length: p.length / 3 }, (_, i) => {
    const at = (key(p[i * 3]!) * 8192 + key(p[i * 3 + 1]!)) * 8192 + key(p[i * 3 + 2]!), known = first.get(at);
    if (known !== undefined) return known;
    first.set(at, i);
    return i;
  });
}
export type Ranges = { full: number; /** Grobes Netz, vorn der Teil, der Schatten wirft */ shadow: number; coarse: number };
/** Liste aus ganzem und grobem Netz. `sun`: Richtung zur Sonne im Netz. Fehlt sie, dreht es sich frei und alles wirft Schatten */
export function layered(p: ArrayLike<number>, index: ArrayLike<number>, sun?: Vector3): { index: Uint32Array; ranges: Ranges } {
  const same = welded(p, CELL), casts: number[] = [], lit: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const a = same[index[i]!]!, b = same[index[i + 1]!]!, c = same[index[i + 2]!]!;
    if (a === b || b === c || a === c) continue;
    (sun && towards(p, a * 3, b * 3, c * 3, sun) > TOWARD_SUN ? lit : casts).push(a, b, c);
  }
  const all = new Uint32Array(index.length + casts.length + lit.length);
  all.set(index); all.set(casts, index.length); all.set(lit, index.length + casts.length);
  return { index: all, ranges: { full: index.length, shadow: casts.length, coarse: casts.length + lit.length } };
}
/** Kosinus zwischen Fläche und Richtung */
function towards(p: ArrayLike<number>, a: number, b: number, c: number, way: Vector3): number {
  const x = p[a]!, y = p[a + 1]!, z = p[a + 2]!, ux = p[b]! - x, uy = p[b + 1]! - y, uz = p[b + 2]! - z, vx = p[c]! - x, vy = p[c + 1]! - y, vz = p[c + 2]! - z;
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  return (nx * way.x + ny * way.y + nz * way.z) / Math.sqrt(nx * nx + ny * ny + nz * nz || 1);
}

const jointOf = (o: Object3D): string => { for (let at: Object3D | null = o; at; at = at.parent) if (at.name.startsWith("pivot:")) return at.name; return ""; };
/** Feste, undurchsichtige Netze mit Index */
const plain = (o: Object3D): o is Mesh<Mesh["geometry"], Material> => { const { isMesh, isSkinnedMesh, castShadow, geometry, material } = o as Mesh & { isSkinnedMesh?: boolean }; return isMesh === true && !isSkinnedMesh && castShadow && !Array.isArray(material) && material.side === FrontSide && !material.transparent && Boolean(geometry.index) && geometry.groups.length === 0 && geometry.attributes.position instanceof BufferAttribute; };

/** `root`: Wurzel des Gefährts, `body`: Gelenk des Rumpfs */
export function createCartDetail(root: Object3D, body: string) {
  root.updateWorldMatrix(true, true);
  const all: { mesh: Mesh; ranges: Ranges }[] = [], sun = new Vector3(), at = new Vector3();
  root.traverse((o) => {
    if (!plain(o)) return;
    const { geometry } = o, turned = sun.set(...SUN).transformDirection(o.matrixWorld.clone().invert()), { index, ranges } = layered(geometry.attributes.position!.array, geometry.index!.array, jointOf(o) === body ? turned : undefined);
    geometry.setIndex(new BufferAttribute(index, 1));
    // three nimmt den Ausschnitt erst nach diesem Haken, je Durchgang neu.
    let kept = { start: 0, count: ranges.full };
    o.onBeforeShadow = () => { kept = { ...geometry.drawRange }; geometry.setDrawRange(ranges.full, ranges.shadow); };
    o.onAfterShadow = () => geometry.setDrawRange(kept.start, kept.count);
    all.push({ mesh: o, ranges });
  });
  return {
    /** Nach der fertigen Kamera */
    look(camera: PerspectiveCamera) {
      const far = HEIGHT / (2 * camera.position.distanceTo(root.getWorldPosition(at)) * Math.tan((camera.fov * Math.PI) / 360)) < COARSE;
      for (const { mesh: { geometry }, ranges } of all) geometry.setDrawRange(far ? ranges.full : 0, far ? ranges.coarse : ranges.full);
    },
  };
}
