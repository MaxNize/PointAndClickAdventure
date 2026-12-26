// Wer in der Klasse wo sitzt, und wie aus der Figur ein festes, leichtes Netz wird: hinsetzen, Stoff fallen lassen, einfrieren, kürzen.
import fs from "node:fs";
import { BufferAttribute, BufferGeometry, Vector3, type SkinnedMesh } from "three";
import { createCharacterRig, figureSchema } from "../../src/world/characterRig.ts";
import { LISTENING, type Posture, type Rest } from "../../src/world/restPose.ts";
import { DESK, SEAT } from "../kit/benches.ts";
import { decimate } from "../kit/decimate.ts";
import { placeholderFigure } from "../kit/import/placeholder.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** `at`: Meter neben der Mitte des Raums, von hinten gesehen nach rechts. `look`: Blickziel ab der Sitzmitte, links (+X), oben, vorn */
export type Pupil = { name: string; at: number; row?: keyof typeof ROWS; posture: Posture; look?: readonly [number, number, number]; turn?: number };
const WRITING: Posture = { lean: 15, nod: 17, tilt: -3, l: { out: 0.13, in: 0.12, turn: 52, curl: 7 }, r: { out: 0.1, in: 0.1, turn: 26, roll: 48, curl: 36 }, feet: [-0.06, 0.02] };
const LEANING: Posture = { lean: 26, nod: -3, tilt: -9, l: { out: 0.02, in: 0.1, turn: 70, curl: 10 }, r: "wange", feet: [0.05, -0.08] };
const RELAXED: Posture = { lean: -2, nod: -2, tilt: 4, l: "schoss", r: { out: 0.13, in: 0.05, turn: 34, curl: 14 }, feet: [-0.04, 0.05] };
/** Zwei stecken die Köpfe zusammen: Einer erzählt, der andere hält das Ohr hin und schreibt nicht weiter */
const WHISPERING: Posture = { lean: 17, nod: 4, tilt: -8, l: { out: 0.05, in: 0.02, turn: 40, curl: 12 }, r: { out: 0.02, in: 0.1, turn: 74, curl: 16 }, feet: [0.02, -0.07] };
const OVERHEARING: Posture = { lean: 11, nod: 9, tilt: 13, l: "schoss", r: { out: 0.09, in: 0.08, turn: 40, roll: 40, curl: 32 }, feet: [-0.09, 0.03] };
const DOZING: Posture = { lean: 33, nod: 24, tilt: 7, l: { out: 0.05, in: 0.16, turn: 80, curl: 8 }, r: { out: 0.1, in: 0.12, turn: 74, curl: 10 }, feet: [0.08, -0.02] };
const GAZING: Posture = { lean: -4, nod: -16, tilt: -5, l: { out: 0.09, in: 0.02, turn: 20, curl: 10 }, r: "schoss", feet: [-0.02, 0.09] };
/** Höhe des Podests und Abstand hinter der ersten Reihe (m), wie die Bänke in `lehrsaal/base.json` */
export const ROWS = { 1: [0, 0], 2: [0.2, 1.575] } as const;
/** In Reihe 2 sitzt niemand in der Blickrichtung der Standardkamera vor Audacia, Fides, Salus oder Venia */
export const CLASS: readonly Pupil[] = [
  { name: "links-aussen", at: -3.425, posture: WRITING },
  { name: "rechts-innen", at: 1.35, posture: LISTENING, look: [1.5, 1.35, 3.1] },
  { name: "rechts-mitte", at: 2.3, posture: LEANING, look: [2.4, 1.3, 3.1] },
  { name: "rechts-aussen", at: 3.375, posture: RELAXED, look: [2.2, 1.35, 2.6] },
  { name: "zwei-links-aussen", row: 2, at: -3.6, posture: WHISPERING, look: [-0.7, 1.18, 0.3] },
  { name: "zwei-links", row: 2, at: -2.9, posture: OVERHEARING },
  { name: "zwei-rechts", row: 2, at: 1.55, posture: GAZING, look: [1.9, 2.5, 3.4] },
  { name: "zwei-rechts-aussen", row: 2, at: 3.5, posture: DOZING },
];
export const REST: Rest = { height: SEAT.top, clear: 0.55, desk: { height: DESK.top, edge: SEAT.away - DESK.depth / 2 } };
/** Höhe des Schnitts zwischen Kopf und Körper über dem Halsgelenk (m) */
export const NECK = 0.015;
const TRIANGLES = 7600, FRAMES = 240;

const { min, max, hypot } = Math, ramp = (a: number, b: number, v: number) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Richtung zum Fenster, von der Figur aus: vorn, etwas oben. Die Kameras stehen dahinter */
const WINDOW = [0, 0.4, 1] as const, LONG = hypot(...WINDOW);
/** Wo die Lichtkante sitzt, 0 bis 1: ein Streifen an Kopf und Schultern, wo sich die Fläche zum Fenster dreht. Gerade nach vorn läuft er
 * aus, das Gesicht wird nicht hell. `middle` ist die Mitte des Kopfs: Dort zählt die runde Gestalt, sonst leuchten einzelne Strähnen */
export function rimAt([x, y, z]: V3, own: V3, middle?: Vector3): number {
  const [u, v, w] = middle ? new Vector3(x, y, z).sub(middle).normalize().toArray() : own, to = (u * WINDOW[0] + v * WINDOW[1] + w * WINDOW[2]) / LONG;
  return ramp(-0.15, 0.2, to) * (1 - ramp(0.55, 0.9, to)) * (middle ? ramp(-0.5, 0, v) : ramp(-0.3, 0.2, v) * ramp(0.8, 0.94, y));
}

/** Haarsträhnen klaffen unten auf. Ihre Innenseiten schauen zum Fenster und stünden als weiße Striche im Nacken, deshalb folgt die Normale zum größeren Teil der runden Gestalt */
function rounded(g: BufferGeometry, middle: Vector3): BufferGeometry {
  const { position, normal } = g.attributes, n = new Vector3(), round = new Vector3();
  for (let i = 0; i < position!.count; i++) { round.fromBufferAttribute(position!, i).sub(middle).normalize(); n.fromBufferAttribute(normal!, i).multiplyScalar(0.45).addScaledVector(round, 0.55).normalize(); normal!.setXYZ(i, n.x, n.y, n.z); }
  return g;
}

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

export async function frozen(kit: Kit, { posture, look, turn }: Pupil, cut: number): Promise<{ body: BufferGeometry; edge: BufferGeometry; head: BufferGeometry; neck: [number, number, number] }> {
  const def = await placeholderFigure("mitschueler"), root = await def.build(kit), spec = figureSchema.parse(JSON.parse(fs.readFileSync(new URL("../../world3d/figuren/unbekannte-person.json", import.meta.url), "utf8")));
  const rig = createCharacterRig(root, def.clips!(root, kit), spec), meshes: SkinnedMesh[] = [];
  rig.rest({ ...REST, ...(turn === undefined ? {} : { turn }) }, posture); rig.play("idle", { fade: 0 }); rig.settle(); rig.lookAt(look && new Vector3(...look));
  for (let f = 0; f < FRAMES; f++) rig.update(1 / 60);
  root.updateMatrixWorld(true);
  // Ohne die leuchtenden Augen: Die Klasse bleibt im Hintergrund
  root.traverse((o) => { const mesh = o as SkinnedMesh; if (mesh.isSkinnedMesh && (mesh.material as { name: string }).name !== "mat:figur-glanz") meshes.push(mesh); });
  const { points, normals, index } = weld(meshes), small = decimate(points, index, normals, TRIANGLES), neck = rig.bones.get("neck")!.getWorldPosition(new Vector3()), up = rig.bones.get("head")!.getWorldPosition(new Vector3()).sub(neck).normalize();
  rig.dispose();
  const above = (i: number) => up.dot(new Vector3().fromArray(small.points, i * 3).sub(neck)) > cut, whole = geometryOf(small.points, small.index), parts: [number[], number[], number[]] = [[], [], []], at = (i: number, from: ArrayLike<number>) => new Vector3().fromArray(from, i * 3).toArray();
  for (let i = 0; i < small.index.length; i += 3) { const face = small.index.slice(i, i + 3); parts[face.filter(above).length >= 2 ? 1 : face.some((k) => rimAt(at(k, small.points), at(k, whole.attributes.normal!.array)) > 0.02) ? 2 : 0].push(...face); }
  const piece = (list: number[], middle?: Vector3) => { const g = whole.clone(); g.setIndex(list); return kit.paint(kit.paint(kit.uv(middle ? rounded(g.toNonIndexed(), middle) : g.toNonIndexed(), "grain", { along: "y" }), { tone: -1, wear: 0, dirt: middle ? 0.15 : 0 }), { tone: 0.8, wear: 0.9, where: (p, n) => rimAt(p, n, middle) }); };
  return { body: piece(parts[0]), edge: piece(parts[2]), head: piece(parts[1], neck.clone().addScaledVector(up, 0.16)).translate(-neck.x, -neck.y, -neck.z), neck: neck.toArray() };
}
