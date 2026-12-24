// Liest eine fertige Figur (GLB) in lose, entpackte Felder: je Material ein Teil, ein gemeinsames Skelett, die Clips unverändert.
// Bilder überspringt der Leser, im Spiel gibt es keine Texturen. Die Farbe ist schon Grundfarbe mal Vertexfarbe.
import type { AnimationClip, Bone, BufferAttribute, Matrix4, MeshStandardMaterial, Object3D, SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export type SourcePart<N extends string = string> = {
  name: N;
  /** Bindehaltung, x y z je Punkt */ position: Float32Array;
  /** Normalen der Quelle, im Gesicht oft Ersatznormalen. Nie neu rechnen. */ normal: Float32Array;
  /** Null, wo die Quelle keine hat (uv.ts erzeugt sie) */ uv: Float32Array;
  /** Echte Farbe, linear, r g b je Punkt */ color: Float32Array;
  /** Vier Gelenke je Punkt, Nummern in `bones` */ joint: Uint16Array;
  weight: Float32Array;
  index: Uint32Array;
};
export type Source<N extends string = string> = { parts: ReadonlyMap<N, SourcePart<N>>; /** Knoten mit dem Skelett, ohne Netze */ root: Object3D; bones: Bone[]; inverses: Matrix4[]; clips: AnimationClip[] };

/** Bricht mit einem Fehlercode ab, etwa `figure.skin-mismatch: Gelenk …`. */
export const fail = (code: string, text: string): never => { throw new Error(`${code}: ${text}`); };

type GlbJson = Record<string, unknown> & { materials: Record<string, unknown>[]; extensionsUsed?: string[]; extensionsRequired?: string[] };

/** Nimmt Bilder und Texturen aus der GLB. Node hat keinen Bilderleser, und gebraucht werden sie nicht. */
function withoutImages(bytes: Uint8Array): ArrayBuffer {
  const length = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(12, true), json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length))) as GlbJson;
  for (const key of ["images", "textures", "samplers"]) delete json[key];
  for (const m of json.materials) delete m.normalTexture;
  for (const key of ["extensionsUsed", "extensionsRequired"] as const) { const list = json[key]?.filter((e) => e !== "KHR_texture_transform"); if (list) json[key] = list; }
  let text = JSON.stringify(json);
  while (text.length % 4) text += " ";
  const head = new TextEncoder().encode(text), rest = bytes.subarray(20 + length), out = new Uint8Array(20 + head.length + rest.length), to = new DataView(out.buffer);
  out.set(bytes.subarray(0, 20)); to.setUint32(8, out.length, true); to.setUint32(12, head.length, true); out.set(head, 20); out.set(rest, 20 + head.length);
  return out.buffer;
}

/** Fehlercodes des Lesers. Ausgeschrieben, damit man sie im Quelltext findet. */
export type ReadCodes = { skin: string; twice: string };
const CODES: ReadCodes = { skin: "figure.skin-mismatch", twice: "figure.part-twice" };

type Skeleton = { ids: ReadonlyMap<string, number>; inverses: Matrix4[] };

/** Nummer jedes Gelenks dieses Netzes im gemeinsamen Skelett. */
function jointsOf(mesh: SkinnedMesh, { ids, inverses }: Skeleton, code: string): number[] {
  const name = (mesh.material as MeshStandardMaterial).name;
  return mesh.skeleton.bones.map((b, i) => {
    const id = ids.get(b.name) ?? fail(code, `Gelenk ${b.name} fehlt im gemeinsamen Skelett`);
    if (mesh.skeleton.boneInverses[i].elements.some((v, k) => Math.abs(v - inverses[id].elements[k]) > 1e-6)) fail(code, `${name}: ${b.name} ist anders gebunden`);
    return id;
  });
}

function partOf(mesh: SkinnedMesh, joints: readonly number[]): SourcePart {
  const { name, color } = mesh.material as MeshStandardMaterial, { attributes, index } = mesh.geometry, a = attributes as Record<string, BufferAttribute | undefined>, position = a.position!, normal = a.normal!, count = position.count;
  const part: SourcePart = { name, position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), color: new Float32Array(count * 3), joint: new Uint16Array(count * 4), weight: new Float32Array(count * 4), index: Uint32Array.from(index!.array) };
  for (let i = 0; i < count; i++) {
    const at = i * 3, n = [normal.getX(i), normal.getY(i), normal.getZ(i)], length = Math.hypot(...n), w = [0, 1, 2, 3].map((k) => a.skinWeight!.getComponent(i, k)), sum = w[0] + w[1] + w[2] + w[3];
    part.position.set([position.getX(i), position.getY(i), position.getZ(i)], at);
    part.normal.set(n.map((v) => v / length), at);
    if (a.uv) part.uv.set([a.uv.getX(i), a.uv.getY(i)], i * 2);
    part.color.set([a.color!.getX(i) * color.r, a.color!.getY(i) * color.g, a.color!.getZ(i) * color.b], at);
    for (let k = 0; k < 4; k++) if (w[k] > 0) { part.joint[i * 4 + k] = joints[a.skinIndex!.getComponent(i, k)]; part.weight[i * 4 + k] = w[k] / sum; }
  }
  return part;
}

/** Jedes Teil heißt wie sein Material, in der Quelle gibt es jedes Material einmal. */
export async function readFigure(bytes: Uint8Array, codes = CODES): Promise<Source> {
  const { scene, animations } = await new GLTFLoader().parseAsync(withoutImages(bytes), ""), meshes: SkinnedMesh[] = [], parts = new Map<string, SourcePart>();
  scene.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh); });
  if (!meshes.length) fail(codes.skin, "kein Netz mit Skelett");
  // Die Netze nennen dieselben Gelenke, nicht immer in derselben Reihenfolge. Das vollste Skelett gibt sie vor.
  const main = meshes.reduce((a, b) => (b.skeleton.bones.length > a.skeleton.bones.length ? b : a)).skeleton, skeleton = { ids: new Map(main.bones.map((b, i) => [b.name, i])), inverses: main.boneInverses };
  for (const mesh of meshes) {
    const part = partOf(mesh, jointsOf(mesh, skeleton, codes.skin));
    if (parts.has(part.name)) fail(codes.twice, `Material „${part.name}“ an zwei Netzen`);
    parts.set(part.name, part);
  }
  for (const mesh of meshes) mesh.removeFromParent();
  const top = main.bones[0].parent ?? fail(codes.skin, "Gelenk ohne Elternknoten");
  return { parts, root: top, bones: main.bones, inverses: main.boneInverses, clips: animations };
}
