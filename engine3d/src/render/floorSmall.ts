// Welche Teile im Spiegelbild des Bodens fehlen dürfen, weil sie dort nur ein paar Bildpunkte groß wären (`floor.least` in quality.ts). Jedes gesparte
// Netz ist ein Zeichenaufruf weniger. Was auffiele, bleibt immer: Figuren samt allem in ihrer Hand, Leuchtendes und alles, was sich bewegt.
import type { BufferGeometry, Material, Mesh, Object3D, PerspectiveCamera, SkinnedMesh } from "three/webgpu";

/** Wer fehlt, kommt erst ab dem So-viel-Fachen der Grenze zurück. Sonst sprängen Teile hin und her, sobald die Kamera leicht schwankt. */
const BACK = 1.3;
/** So viele Bilder muss ein Teil ruhen, bevor es fehlen darf. */
const STILL = 60;

type Part = { mesh: Mesh; geometry: BufferGeometry; at: Float64Array; x: number; y: number; z: number; /** Halbmesser in der Welt */ radius: number; quiet: number; out: boolean };

const glows = ({ userData, material }: Mesh): boolean => userData.glow !== undefined || userData.liquid !== undefined || [material].flat().some((m: Material) => /^leuchten|splitter/.test(m.name));
/** Nur ein einfaches Netz ohne Kinder. Viele Stücke in einem Aufruf (`InstancedMesh`) sparen nichts und liegen weit verstreut. */
const mayMiss = (o: Object3D): o is Mesh => (o as Partial<Mesh>).isMesh === true && !o.children.length && !(o as Partial<SkinnedMesh>).isSkinnedMesh && !("instanceMatrix" in o) && !glows(o as Mesh);

function collect(o: Object3D, found: Mesh[]): void {
  if (!o.visible || "isBone" in o) return;
  if (mayMiss(o)) found.push(o);
  for (const child of o.children) collect(child, found);
}

/** Übernimmt Lage und Größe, wenn sie anders sind als im vorigen Bild. */
function follow(part: Part): void {
  const { mesh, at } = part, { geometry } = mesh, { elements: e } = mesh.matrixWorld;
  if (geometry === part.geometry && e.every((v, i) => v === at[i])) { part.quiet++; return; }
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere!;
  part.geometry = geometry;
  at.set(e);
  part.x = e[0] * center.x + e[4] * center.y + e[8] * center.z + e[12];
  part.y = e[1] * center.x + e[5] * center.y + e[9] * center.z + e[13];
  part.z = e[2] * center.x + e[6] * center.y + e[10] * center.z + e[14];
  part.radius = radius * mesh.matrixWorld.getMaxScaleOnAxis();
  part.quiet = 0;
}

function partOf(mesh: Mesh): Part {
  const part = { mesh, geometry: mesh.geometry, at: new Float64Array(16), x: 0, y: 0, z: 0, radius: 0, quiet: 0, out: false };
  follow(part);
  part.quiet = STILL; // Neu heißt nicht bewegt, das zeigt erst das nächste Bild.
  return part;
}

/** `eye`: das Auge unter dem Boden, `height`: Bildpunkte seines Bildes */
type View = { scene: Object3D; eye: PerspectiveCamera; height: number; least: number; /** Alles zeichnen, für das Aufwärmen */ all?: boolean };

export class SmallParts {
  private parts = new Map<Mesh, Part>();
  private round: unknown;

  /**
   * `skip` und dazu, was im Spiegelbild unter `least` Bildpunkten breit und hoch wäre. Ist `skip` eine andere Liste als beim vorigen Mal, sucht es die Netze
   * neu, sonst rechnet es nur ihre Größe. So hält es nie länger eines fest als der Aufrufer.
   */
  add(skip: readonly Object3D[], { scene, eye, height, least, all }: View): readonly Object3D[] {
    if (all || least <= 0) { this.forget(); return skip; }
    if (this.round !== skip) this.search(scene, skip);
    const { elements: v } = eye.matrixWorldInverse, zoom = Math.abs(eye.projectionMatrix.elements[5]!) * height, missing = [...skip];
    for (const part of this.parts.values()) {
      follow(part);
      const far = -(v[2] * part.x + v[6] * part.y + v[10] * part.z + v[14]);
      part.out = part.quiet >= STILL && far > part.radius && (part.radius * zoom) / far < least * (part.out ? BACK : 1);
      if (part.out) missing.push(part.mesh);
    }
    return missing;
  }

  forget(): void { this.parts.clear(); this.round = undefined; }

  private search(scene: Object3D, round: unknown): void {
    const found: Mesh[] = [];
    collect(scene, found);
    this.parts = new Map(found.map((mesh) => [mesh, this.parts.get(mesh) ?? partOf(mesh)]));
    this.round = round;
  }
}
