// Liest die Vorlage (quelle/vita-v4.glb) in lose, entpackte Felder: je Teil ein Netz, ein gemeinsames Skelett, die Clips
// unverändert. Bilder überspringt der Leser, in der Demo gibt es keine Texturen. Die Farbe ist schon Grundfarbe mal Vertexfarbe.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import type { AnimationClip, Bone, Matrix4, MeshStandardMaterial, Object3D, SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** Herkunft: quelle/HERKUNFT.md. Eine andere Datei bricht den Bau ab, damit niemand sie unbemerkt austauscht. */
export const SOURCE_FILE = fileURLToPath(new URL("./quelle/vita-v4.glb", import.meta.url));
export const SOURCE_SHA256 = "71047fbb84774ec1629c29a1d2bc2a31a206413bc5b1579ca33ec923186a046b";

export const SOURCE_NAMES = [
  "gesicht", "auge", "strich", "lidfalte", "braue", "mund", "augenlicht", "wangenlicht", "glanz", "linse", "haut", "haar",
  "muetze", "rock", "strumpf", "bluse", "rock-hell", "schnur", "kork", "leder-dunkel", "korsett", "stiefel", "leder", "korsett-hell", "stein",
  "messing", "schleppe", "glas", "trank", "blase", "trank-orange",
] as const;
export type SourceName = (typeof SOURCE_NAMES)[number];

export type SourcePart = {
  name: SourceName;
  /** Bindehaltung, x y z je Punkt */ position: Float32Array;
  /** Normalen der Vorlage, im Gesicht Ersatznormalen. Nie neu rechnen. */ normal: Float32Array;
  uv: Float32Array;
  /** Echte Farbe, linear, r g b je Punkt */ color: Float32Array;
  /** Vier Gelenke je Punkt, Nummern in `bones` */ joint: Uint16Array;
  weight: Float32Array;
  index: Uint32Array;
};
export type Source = { parts: ReadonlyMap<SourceName, SourcePart>; /** Knoten mit dem Skelett, ohne Netze */ root: Object3D; bones: Bone[]; inverses: Matrix4[]; clips: AnimationClip[] };

const fail = (code: string, text: string): never => { throw new Error(`${code}: ${text}`); };

/** Nimmt Bilder und Texturen aus der GLB. Node hat keinen Bilderleser, und gebraucht werden sie nicht. */
function withoutImages(bytes: Uint8Array): ArrayBuffer {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), length = view.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length))) as Record<string, unknown> & { materials: Record<string, unknown>[]; extensionsUsed: string[]; extensionsRequired: string[] };
  for (const key of ["images", "textures", "samplers"]) delete json[key];
  for (const m of json.materials) delete m.normalTexture;
  for (const key of ["extensionsUsed", "extensionsRequired"] as const) json[key] = json[key].filter((e) => e !== "KHR_texture_transform");
  let text = JSON.stringify(json);
  while (text.length % 4) text += " ";
  const head = new TextEncoder().encode(text), rest = bytes.subarray(20 + length), out = new Uint8Array(20 + head.length + rest.length), to = new DataView(out.buffer);
  out.set(bytes.subarray(0, 20)); to.setUint32(8, out.length, true); to.setUint32(12, head.length, true); out.set(head, 20); out.set(rest, 20 + head.length);
  return out.buffer;
}

export async function readSource(file = SOURCE_FILE): Promise<Source> {
  const bytes = fs.readFileSync(file), hash = createHash("sha256").update(bytes).digest("hex");
  if (file === SOURCE_FILE && hash !== SOURCE_SHA256) fail("vita.source-changed", `${file} hat die Prüfsumme ${hash}, erwartet ist ${SOURCE_SHA256}`);
  const { scene, animations } = await new GLTFLoader().parseAsync(withoutImages(bytes), ""), meshes: SkinnedMesh[] = [], parts = new Map<SourceName, SourcePart>();
  scene.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh); });
  // Die Skelette der Vorlage nennen dieselben Gelenke, nicht immer in derselben Reihenfolge. Das vollste gibt sie vor.
  const main = meshes.reduce((a, b) => (b.skeleton.bones.length > a.skeleton.bones.length ? b : a)).skeleton, ids = new Map(main.bones.map((b, i) => [b.name, i]));
  for (const mesh of meshes) {
    const material = mesh.material as MeshStandardMaterial, name = material.name as SourceName, { attributes: a, index } = mesh.geometry, count = a.position.count;
    if (!SOURCE_NAMES.includes(name)) fail("vita.part-unknown", `Teil „${name}“`);
    const map = mesh.skeleton.bones.map((b, i) => {
      const id = ids.get(b.name) ?? fail("vita.skin-mismatch", `Gelenk ${b.name} fehlt im gemeinsamen Skelett`);
      if (mesh.skeleton.boneInverses[i].elements.some((v, k) => Math.abs(v - main.boneInverses[id].elements[k]) > 1e-6)) fail("vita.skin-mismatch", `${name}: ${b.name} ist anders gebunden`);
      return id;
    });
    const part: SourcePart = { name, position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), color: new Float32Array(count * 3), joint: new Uint16Array(count * 4), weight: new Float32Array(count * 4), index: Uint32Array.from(index!.array) };
    for (let i = 0; i < count; i++) {
      const at = i * 3, n = [a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)], length = Math.hypot(...n), w = [0, 1, 2, 3].map((k) => a.skinWeight.getComponent(i, k)), sum = w[0] + w[1] + w[2] + w[3];
      part.position.set([a.position.getX(i), a.position.getY(i), a.position.getZ(i)], at);
      part.normal.set(n.map((v) => v / length), at);
      part.uv.set([a.uv.getX(i), a.uv.getY(i)], i * 2);
      part.color.set([a.color.getX(i) * material.color.r, a.color.getY(i) * material.color.g, a.color.getZ(i) * material.color.b], at);
      for (let k = 0; k < 4; k++) if (w[k] > 0) { part.joint[i * 4 + k] = map[a.skinIndex.getComponent(i, k)]; part.weight[i * 4 + k] = w[k] / sum; }
    }
    parts.set(name, part);
  }
  const lost = SOURCE_NAMES.filter((n) => !parts.has(n));
  if (lost.length) fail("vita.part-unknown", `es fehlen ${lost.join(", ")}`);
  for (const mesh of meshes) mesh.removeFromParent();
  const top = main.bones[0].parent ?? fail("vita.skin-mismatch", "Gelenk ohne Elternknoten");
  return { parts, root: top, bones: main.bones, inverses: main.boneInverses, clips: animations };
}
