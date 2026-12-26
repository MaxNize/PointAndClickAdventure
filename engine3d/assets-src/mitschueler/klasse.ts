// Wer in der Klasse wo sitzt, und wie aus der Figur ein festes, leichtes Netz wird: hinsetzen, Stoff fallen lassen, einfrieren, kürzen.
import fs from "node:fs";
import { BufferAttribute, BufferGeometry, Vector3, type SkinnedMesh } from "three";
import { createCharacterRig, figureSchema } from "../../src/world/characterRig.ts";
import { LISTENING, type Posture, type Rest } from "../../src/world/restPose.ts";
import { DESK, SEAT } from "../kit/benches.ts";
import { decimate } from "../kit/decimate.ts";
import { placeholderFigure } from "../kit/import/placeholder.ts";
import type { Kit } from "../kit/types.ts";

/** `at`: Meter neben der Mitte des Raums, von hinten gesehen nach rechts. `look`: Blickziel ab der Sitzmitte, links (+X), oben, vorn */
export type Pupil = { name: string; at: number; posture: Posture; look?: readonly [number, number, number]; turn?: number };
const WRITING: Posture = { lean: 15, nod: 17, tilt: -3, l: { out: 0.13, in: 0.12, turn: 52, curl: 7 }, r: { out: 0.1, in: 0.1, turn: 26, roll: 48, curl: 36 }, feet: [-0.06, 0.02] };
const LEANING: Posture = { lean: 26, nod: -3, tilt: -9, l: { out: 0.02, in: 0.1, turn: 70, curl: 10 }, r: "wange", feet: [0.05, -0.08] };
const RELAXED: Posture = { lean: -2, nod: -2, tilt: 4, l: "schoss", r: { out: 0.13, in: 0.05, turn: 34, curl: 14 }, feet: [-0.04, 0.05] };
export const CLASS: readonly Pupil[] = [
  { name: "links-aussen", at: -3.425, posture: WRITING },
  { name: "rechts-innen", at: 1.35, posture: LISTENING, look: [1.5, 1.35, 3.1] },
  { name: "rechts-mitte", at: 2.3, posture: LEANING, look: [2.4, 1.3, 3.1] },
  { name: "rechts-aussen", at: 3.375, posture: RELAXED, look: [2.2, 1.35, 2.6] },
];
export const REST: Rest = { height: SEAT.top, clear: 0.55, desk: { height: DESK.top, edge: SEAT.away - DESK.depth / 2 } };
/** Höhe des Schnitts zwischen Kopf und Körper über dem Halsgelenk (m) */
export const NECK = 0.015;
const TRIANGLES = 7600, FRAMES = 240;

type Net = { points: number[]; normals: number[]; index: number[] };
/** Alle Teile der Figur in ihrer jetzigen Haltung als ein Netz. Punkte am selben Ort werden einer, sonst reißt es beim Kürzen */
function weld(meshes: readonly SkinnedMesh[]): Net {
  const out: Net = { points: [], normals: [], index: [] }, known = new Map<string, number>(), v = new Vector3();
  for (const mesh of meshes) {
    const { position } = mesh.geometry.attributes, ids = Array.from({ length: position!.count }, (_, i) => {
      mesh.applyBoneTransform(i, v.fromBufferAttribute(position!, i)); mesh.localToWorld(v);
      const key = v.toArray().map((n) => Math.round(n * 2e4)).join();
      if (!known.has(key)) { known.set(key, out.points.length / 3); out.points.push(v.x, v.y, v.z); }
      return known.get(key)!;
    }), index = mesh.geometry.index!;
    for (let i = 0; i < index.count; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => ids[index.getX(i + k)]!); if (a !== b && b !== c && c !== a) out.index.push(a!, b!, c!); }
  }
  out.normals = [...geometryOf(out.points, out.index).attributes.normal!.array];
  return out;
}
function geometryOf(points: readonly number[], index: readonly number[]): BufferGeometry {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3)); g.setIndex([...index]); g.computeVertexNormals();
  return g;
}

export async function frozen(kit: Kit, { posture, look, turn }: Pupil, cut: number): Promise<{ body: BufferGeometry; head: BufferGeometry; neck: [number, number, number] }> {
  const def = await placeholderFigure("mitschueler"), root = await def.build(kit), spec = figureSchema.parse(JSON.parse(fs.readFileSync(new URL("../../world3d/figuren/unbekannte-person.json", import.meta.url), "utf8")));
  const rig = createCharacterRig(root, def.clips!(root, kit), spec), meshes: SkinnedMesh[] = [];
  rig.rest({ ...REST, ...(turn === undefined ? {} : { turn }) }, posture); rig.play("idle", { fade: 0 }); rig.settle(); rig.lookAt(look && new Vector3(...look));
  for (let f = 0; f < FRAMES; f++) rig.update(1 / 60);
  root.updateMatrixWorld(true);
  // Ohne die leuchtenden Augen: Die Klasse bleibt im Hintergrund
  root.traverse((o) => { const mesh = o as SkinnedMesh; if (mesh.isSkinnedMesh && (mesh.material as { name: string }).name !== "mat:figur-glanz") meshes.push(mesh); });
  const { points, normals, index } = weld(meshes), small = decimate(points, index, normals, TRIANGLES), neck = rig.bones.get("neck")!.getWorldPosition(new Vector3()), up = rig.bones.get("head")!.getWorldPosition(new Vector3()).sub(neck).normalize();
  rig.dispose();
  const above = (i: number) => up.dot(new Vector3().fromArray(small.points, i * 3).sub(neck)) > cut, whole = geometryOf(small.points, small.index), parts: [number[], number[]] = [[], []];
  for (let i = 0; i < small.index.length; i += 3) { const face = small.index.slice(i, i + 3); parts[face.filter(above).length >= 2 ? 1 : 0].push(...face); }
  const piece = (list: number[]) => { const g = whole.clone(); g.setIndex(list); return kit.uv(g.toNonIndexed(), "grain", { along: "y" }); };
  return { body: piece(parts[0]), head: piece(parts[1]).translate(-neck.x, -neck.y, -neck.z), neck: neck.toArray() };
}
