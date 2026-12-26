// Wie groß erscheint ein Meter jeder Oberfläche auf dem Bildschirm? Rechnet alle Assets eines Raums aus world3d/ gegen die
// Standardansicht und die übrigen Kameras. Verdeckung zählt nicht: Auch die Wand hinter einem Schrank gilt als sichtbar.
import fs from "node:fs";
import path from "node:path";
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from "three";
import { readGlb } from "../check/glb.mjs";
import { composeRooms } from "../../src/world/room3d.ts";
import { assetPose, createRoomFrame } from "../../src/world/roomFrame.ts";
import type { Room3D } from "../../src/world/schema.ts";
import { standardView } from "../../src/world/standardView.ts";
import type { GameDirs } from "../lib/games.mjs";
import { readWorld } from "../world3d/readWorld.mjs";

export const SCREEN = { width: 1920, height: 1080 };
export type Tri = { a: Vector3; b: Vector3; c: Vector3 };
/** `texel`: Meter je Bildpunkt einer echten Bildtextur, wenn das Material eine trägt. */
export type Surface = { asset: string; material: string; area: number; texel?: number; node: number; tris: Tri[] };
export type Seen = { /** Bildpunkte je Meter, Median über die sichtbaren Bildpunkte */ density: number; /** Anteil am Bild */ share: number };
export type Row = { room: string; material: string; asset: string; area: number; texel?: number; standard: Seen; near: Seen & { camera: string } };

type Json = { nodes: { name?: string; mesh?: number; children?: number[]; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[]; meshes: { primitives: { attributes: Record<string, number>; indices?: number; material: number }[] }[]; materials: { name: string; pbrMetallicRoughness?: { baseColorTexture?: { index: number } } }[]; textures?: { source: number }[]; images?: { bufferView: number; mimeType: string }[]; bufferViews: { byteOffset?: number; byteLength: number }[]; scenes: { nodes: number[] }[]; scene?: number };

/** Breite und Höhe aus dem Kopf einer PNG- oder KTX2-Datei. */
function imageSize(b: Uint8Array, mime: string): [number, number] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (mime === "image/png") return [v.getUint32(16), v.getUint32(20)];
  if (mime === "image/ktx2") return [v.getUint32(20, true), v.getUint32(24, true)];
  throw new Error(`Bildgröße für ${mime} unbekannt`);
}

/** Alle sichtbaren Flächen einer GLB in ihren eigenen Metern. */
export function surfacesOf(asset: string, bytes: Uint8Array): Surface[] {
  const { json, read } = readGlb(bytes) as unknown as { json: Json; read(i: number): { data: ArrayLike<number> } }, out: Surface[] = [];
  const visit = (index: number, parent: Matrix4) => {
    const n = json.nodes[index]!, own = n.matrix ? new Matrix4().fromArray(n.matrix) : new Matrix4().compose(new Vector3(...(n.translation ?? [0, 0, 0])), new Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new Vector3(...(n.scale ?? [1, 1, 1]))), m = parent.clone().multiply(own);
    if (n.name?.startsWith("hotspot:")) return;
    for (const p of n.mesh === undefined ? [] : json.meshes[n.mesh]!.primitives) {
      if (p.indices === undefined) continue;
      const at = read(p.attributes.POSITION!).data, ids = read(p.indices).data, uv = p.attributes.TEXCOORD_0 === undefined ? undefined : read(p.attributes.TEXCOORD_0).data, spec = json.materials[p.material]!, image = spec.pbrMetallicRoughness?.baseColorTexture;
      const v = (i: number) => new Vector3(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]).applyMatrix4(m), tris: Tri[] = [];
      let area = 0, flat = 0;
      for (let i = 0; i < ids.length; i += 3) {
        const [x, y, z] = [ids[i]!, ids[i + 1]!, ids[i + 2]!], t = { a: v(x), b: v(y), c: v(z) };
        tris.push(t); area += t.b.clone().sub(t.a).cross(t.c.clone().sub(t.a)).length() / 2;
        if (uv) flat += Math.abs((uv[y * 2]! - uv[x * 2]!) * (uv[z * 2 + 1]! - uv[x * 2 + 1]!) - (uv[z * 2]! - uv[x * 2]!) * (uv[y * 2 + 1]! - uv[x * 2 + 1]!)) / 2;
      }
      let texel: number | undefined;
      if (image && uv) {
        const { bufferView, mimeType } = json.images![json.textures![image.index]!.source]!, view = json.bufferViews[bufferView]!, start = 28 + new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true) + (view.byteOffset ?? 0), [w, h] = imageSize(bytes.subarray(start, start + view.byteLength), mimeType);
        texel = Math.sqrt(area / Math.max(1e-9, flat * w * h));
      }
      out.push({ asset, material: spec.name.replace("mat:", ""), area, node: index, tris, ...(texel === undefined ? {} : { texel }) });
    }
    for (const c of n.children ?? []) visit(c, m);
  };
  for (const i of json.scenes[json.scene ?? 0]!.nodes) visit(i, new Matrix4());
  return out;
}

/** Median der Bildpunkte je Meter, gewichtet nach der Fläche im Bild. Große Dreiecke zählen an vier Stellen. */
export function look(tris: readonly Tri[], camera: PerspectiveCamera): Seen {
  camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const eye = new Vector3().setFromMatrixPosition(camera.matrixWorld), full = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), focal = SCREEN.height / 2 / Math.tan((camera.fov * Math.PI) / 360);
  const seen: [density: number, pixels: number][] = [], n = new Vector3(), side = new Vector3(), at = new Vector3(), clip = new Vector3(), forward = camera.getWorldDirection(new Vector3());
  for (const { a, b, c } of tris) {
    n.copy(b).sub(a).cross(side.copy(c).sub(a));
    const area = n.length() / 2;
    if (!area) continue;
    n.divideScalar(area * 2);
    for (const [u, v] of [[1 / 3, 1 / 3], [2 / 3, 1 / 6], [1 / 6, 2 / 3], [1 / 6, 1 / 6]] as const) {
      at.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v);
      const depth = side.copy(at).sub(eye).dot(forward), distance = side.length(), facing = -side.dot(n) / distance;
      if (depth < 0.1 || facing <= 0) continue;
      clip.copy(at).applyMatrix4(full);
      if (Math.abs(clip.x) > 1 || Math.abs(clip.y) > 1) continue;
      const density = focal / depth;
      seen.push([density, (area / 4) * density ** 2 * facing]);
    }
  }
  const total = seen.reduce((s, [, p]) => s + p, 0);
  let sum = 0;
  for (const [density, pixels] of seen.sort((p, q) => p[0] - q[0])) if ((sum += pixels) >= total / 2) return { density, share: total / (SCREEN.width * SCREEN.height) };
  return { density: 0, share: 0 };
}

const cameraOf = (frame: ReturnType<typeof createRoomFrame>, { position, target, fov }: { position: readonly [number, number, number]; target: readonly [number, number, number]; fov: number }): PerspectiveCamera => {
  const camera = new PerspectiveCamera(fov, SCREEN.width / SCREEN.height, 0.05, 100), world = ([x, y, z]: readonly [number, number, number]) => frame.toWorld([x / 0.005, z / 0.005], y);
  camera.position.copy(world(position)); camera.lookAt(world(target));
  return camera;
};

type World = ReturnType<typeof readWorld>;
/** In Räumen des Grundspiels zählt für eine Schicht nur, was sie hineinstellt. */
const counted = ({ own, extras }: World, { id, assets }: Room3D) => (own.has(id) ? assets : assets.filter((a) => extras.get(id)?.has(a.id)));

/** Je Raum eines Spiels und Material das Asset, das es am größten zeigt. Fehlende Assets stehen in `missing`. Bei einer Schicht zählen in den Räumen des Grundspiels nur ihre Beigaben. */
export function lookAtRooms(root: string, folder = "assets-out", game: Partial<GameDirs> = {}): { rows: Row[]; missing: string[]; surfaces: Map<string, Surface[]> } {
  const world = readWorld(root, game), { rooms } = composeRooms(world.files), rows: Row[] = [], missing = new Set<string>(), surfaces = new Map<string, Surface[]>();
  const load = (id: string): Surface[] => {
    const known = surfaces.get(id), file = path.join(root, folder, `${id}.glb`);
    if (known) return known;
    const made = fs.existsSync(file) ? surfacesOf(id, fs.readFileSync(file)) : [];
    if (!made.length) missing.add(id);
    surfaces.set(id, made);
    return made;
  };
  for (const [id, { room }] of rooms) {
    const frame = createRoomFrame(room.frame), cameras = Object.entries(room.cameras as Room3D["cameras"]).filter(([name]) => name !== "standard").map(([name, c]) => [name, cameraOf(frame, c!)] as const), standard = cameraOf(frame, standardView(room));
    for (const placed of counted(world, room)) {
      const { position, rotationY } = assetPose(room.frame, placed), m = new Matrix4().makeRotationY(rotationY).setPosition(position), byMaterial = new Map<string, Surface[]>();
      for (const s of load(placed.id)) byMaterial.set(s.material, [...(byMaterial.get(s.material) ?? []), s]);
      for (const [material, parts] of byMaterial) {
        const tris = parts.flatMap((p) => p.tris.map(({ a, b, c }) => ({ a: a.clone().applyMatrix4(m), b: b.clone().applyMatrix4(m), c: c.clone().applyMatrix4(m) }))), texel = Math.max(0, ...parts.map((p) => p.texel ?? 0));
        const near = cameras.map(([camera, c]) => ({ camera, ...look(tris, c) })).filter((s) => s.share > 0.002).sort((p, q) => q.density - p.density)[0] ?? { camera: "", density: 0, share: 0 };
        rows.push({ room: id, material, asset: placed.id, area: parts.reduce((s, p) => s + p.area, 0), standard: look(tris, standard), near, ...(texel ? { texel } : {}) });
      }
    }
  }
  return { rows, missing: [...missing], surfaces };
}
