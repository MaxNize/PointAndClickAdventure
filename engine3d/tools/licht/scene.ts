// Sammelt einen Raum aus world3d und den gebauten GLB: Dreiecke in Raumachsen, wer Licht fängt, wer nur Schatten wirft.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { Matrix3, Matrix4, Quaternion, Vector3 } from "three";
import { isMaterialName, MATERIAL_PREFIX, type MaterialName } from "../../src/materials/names.ts";
import { METERS_PER_UNIT } from "../../src/world/roomFrame.ts";
import type { Room3D } from "../../src/world/schema.ts";
import { readGlb } from "../check/glb.mjs";
import { albedoOf, PASSES } from "./albedo.ts";

/** Ein Netz an einem Ort. Seine Werte stehen ab `offset` in der Lichtdatei. */
export type Receiver = {
  asset: string; node: number; prim: number;
  offset: number;
  /** Zahl der Ecken in der GLB */
  vertices: number;
  instances: number;
  /** Ein Wert je Instanz statt je Ecke, für Nieten und andere Kleinteile */
  single: boolean;
  /** Seine Dreiecke, bei Instanzen alle hintereinander */
  first: number; tris: number;
  /** Eine Karte lohnt nur für ein einzelnes Netz mit eigenen Ecken. */
  flip: boolean;
  /** Das Spiel zerschneidet es zum Ausblenden (features/director/fade.ts). Eine Karte passt dann nicht mehr. */
  cut: boolean;
};
export type BakeRoom = {
  room: string;
  receivers: Receiver[];
  /** Türen: Quader in Raumachsen. Sie stehen zwischen zwei Räumen und nehmen das Licht der Wand daneben (doors.ts). */
  doors: { asset: string; min: number[]; max: number[] }[];
  hashes: Record<string, string>;
  /** Assets aus base.json ohne GLB */
  missing: string[];
  /** Ort der Knoten `light:…` in Raumachsen, für Lampen mit `node` */
  lamps: Record<string, [number, number, number]>;
  /** Dreiecke, 9 Zahlen. Die ersten `lit` fangen Licht, der Rest verdeckt nur. */
  tri: Float32Array; normal: Float32Array; lit: number;
  albedo: Float32Array;
  /** Stützstellen je Dreieck, −1 bei allem, was nur verdeckt */
  knots: Int32Array; knotCount: number;
  /** Drei Ecken der GLB je beleuchtetem Dreieck */
  corners: Int32Array;
  /** Wert in der Lichtdatei → Stützstelle */
  slots: Int32Array;
};

/** Kleinteile bis zu dieser Größe (m) bekommen als Instanz einen einzigen Wert. */
const SMALL = 0.25;

type GlbNode = { name?: string; mesh?: number; skin?: number; children?: number[]; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[]; extras?: { fade?: unknown }; extensions?: { EXT_mesh_gpu_instancing?: { attributes: Record<string, number> } } };
type Json = { nodes: GlbNode[]; meshes: { primitives: { attributes: Record<string, number>; indices: number; material: number }[] }[]; materials: { name: string }[]; scenes: { nodes: number[] }[]; animations?: { channels: { target: { node: number } }[] }[] };

/** Knoten, die sich bewegen, erscheinen oder verschwinden können. Türflügel gehören dazu. */
export function movingNodes(world: Room3D): Set<string> {
  const names = new Set(Object.values(world.motions).map((m) => m.node));
  for (const { drives } of [...Object.values(world.parts), ...Object.values(world.signals)]) for (const d of drives) if (d.do === "show") names.add(d.node);
  return names;
}

const matrixOf = (n: GlbNode) => (n.matrix ? new Matrix4().fromArray(n.matrix) : new Matrix4().compose(new Vector3(...(n.translation ?? [0, 0, 0])), new Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new Vector3(...(n.scale ?? [1, 1, 1]))));

export type CollectOptions = { dir: string; /** Knoten, die im gebackenen Zustand nicht zu sehen sind */ hidden?: ReadonlySet<string>; bounceTint?: number; bounceGain?: number };

export function collectRoom(world: Room3D, { dir, hidden = new Set(), bounceTint = 0, bounceGain = 1 }: CollectOptions): BakeRoom {
  const receivers: Receiver[] = [], hashes: Record<string, string> = {}, missing: string[] = [], lamps: BakeRoom["lamps"] = {}, moving = movingNodes(world), slots: number[] = [], corners: number[] = [];
  type Part = { tri: number[]; normal: number[]; albedo: number[]; knots: number[] };
  const lit: Part = { tri: [], normal: [], albedo: [], knots: [] }, dark: Part = { tri: [], normal: [], albedo: [], knots: [] };
  const doors: BakeRoom["doors"] = [], isDoor = new Set(Object.values(world.doors).map((d) => d.asset));
  let knotCount = 0;

  for (const a of world.assets) {
    const file = path.join(dir, `${a.id}.glb`);
    if (!fs.existsSync(file)) { missing.push(a.id); continue; }
    const bytes = fs.readFileSync(file), glb = readGlb(bytes), json = glb.json as unknown as Json, read = glb.read;
    hashes[a.id] = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    const clip = new Set(json.animations?.flatMap((c) => c.channels.map((ch) => ch.target.node)));
    // Ecken am selben Ort mit ähnlicher Richtung teilen sich eine Stützstelle, sonst gäbe es Nähte. Nur innerhalb des Assets.
    const welded = new Map<string, { knot: number; n: Vector3 }[]>();
    const weld = (p: Vector3, n: Vector3) => {
      const key = `${Math.round(p.x * 2000)},${Math.round(p.y * 2000)},${Math.round(p.z * 2000)}`, near = welded.get(key), same = near?.find((o) => o.n.dot(n) > 0.9);
      if (same) return same.knot;
      const made = { knot: knotCount++, n: n.clone() };
      if (near) near.push(made); else welded.set(key, [made]);
      return made.knot;
    };

    const visit = (index: number, parent: Matrix4, moves: boolean, cut: boolean) => {
      const node = json.nodes[index]!, name = node.name ?? "", world4 = parent.clone().multiply(matrixOf(node));
      if (hidden.has(name) || name.startsWith("hotspot:")) return;
      if (name.startsWith("light:")) lamps[name] ??= new Vector3().setFromMatrixPosition(world4).toArray();
      moves ||= moving.has(name) || clip.has(index);
      cut ||= Boolean(node.extras?.fade);
      if (node.mesh !== undefined && node.skin === undefined) json.meshes[node.mesh]!.primitives.forEach((p, prim) => {
        const full = json.materials[p.material]?.name ?? "", material = full.slice(MATERIAL_PREFIX.length);
        if (!isMaterialName(material) || PASSES.test(material)) return;
        const P = read(p.attributes.POSITION!).data, N = read(p.attributes.NORMAL!).data, I = read(p.indices).data, C = p.attributes.COLOR_0 === undefined ? undefined : read(p.attributes.COLOR_0).data;
        const places = instances(node, read).map((m) => world4.clone().multiply(m)), count = P.length / 3, instanced = node.extensions?.EXT_mesh_gpu_instancing !== undefined;
        const single = instanced && extent(P, places[0]!) < SMALL, out = moves ? dark : lit, first = slots.length;
        if (!moves) receivers.push({ asset: a.id, node: index, prim, offset: first, vertices: count, instances: places.length, single, first: lit.tri.length / 9, tris: (I.length / 3) * places.length, flip: places[0]!.determinant() < 0, cut });
        for (const m of places) {
          const turn = new Matrix3().getNormalMatrix(m), flip = m.determinant() < 0, p3 = new Vector3(), n3 = new Vector3(), at = new Float64Array(P.length), dir3 = new Float64Array(P.length), knot = new Int32Array(count).fill(-1);
          const shared = single && !moves ? knotCount++ : -1;
          for (let i = 0; i < count; i++) {
            p3.fromArray(P, i * 3).applyMatrix4(m).toArray(at, i * 3);
            n3.fromArray(N, i * 3).applyMatrix3(turn).normalize().toArray(dir3, i * 3);
            if (!moves) knot[i] = single ? shared : weld(p3, n3);
          }
          if (!moves) { if (single) slots.push(shared); else for (const k of knot) slots.push(k); }
          for (let t = 0; t < I.length; t += 3) {
            const v = flip ? [I[t]!, I[t + 2]!, I[t + 1]!] : [I[t]!, I[t + 1]!, I[t + 2]!];
            if (!moves) corners.push(...v);
            for (const i of v) { out.tri.push(at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!); out.normal.push(dir3[i * 3]!, dir3[i * 3 + 1]!, dir3[i * 3 + 2]!); out.knots.push(knot[i]!); }
            const tone = C ? v.reduce((s, i) => s + C[i * 4 + 3]!, 0) / 3 / 255 : 0.502;
            out.albedo.push(...albedoOf(material as MaterialName, (tone - 0.502) * 0.9 + 1, bounceTint).map((c) => Math.min(0.8, c * bounceGain)));
          }
        }
      });
      for (const c of node.children ?? []) visit(c, world4, moves, cut);
    };
    const base = new Matrix4().makeRotationY(((a.rotationY ?? 0) * Math.PI) / 180).setPosition((a.at?.[0] ?? 0) * METERS_PER_UNIT, a.elevation ?? 0, (a.at?.[1] ?? 0) * METERS_PER_UNIT);
    const from = dark.tri.length;
    for (const root of json.scenes[0]!.nodes) visit(root, base, isDoor.has(a.id), a.fade === true);
    if (isDoor.has(a.id) && dark.tri.length > from) {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (let i = from; i < dark.tri.length; i++) { min[i % 3] = Math.min(min[i % 3]!, dark.tri[i]!); max[i % 3] = Math.max(max[i % 3]!, dark.tri[i]!); }
      doors.push({ asset: a.id, min, max });
    }
  }
  const join = (key: keyof Part) => { const out = new Float32Array(lit[key].length + dark[key].length); out.set(lit[key]); out.set(dark[key], lit[key].length); return out; };
  return { room: world.id, receivers, doors, hashes, missing, lamps, tri: join("tri"), normal: join("normal"), lit: lit.tri.length / 9, albedo: join("albedo"), knots: Int32Array.from(join("knots")), knotCount, corners: Int32Array.from(corners), slots: Int32Array.from(slots) };
}

function instances(node: GlbNode, read: (i: number) => { data: ArrayLike<number> }): Matrix4[] {
  const at = node.extensions?.EXT_mesh_gpu_instancing?.attributes;
  if (!at) return [new Matrix4()];
  const T = at.TRANSLATION === undefined ? undefined : read(at.TRANSLATION).data, R = at.ROTATION === undefined ? undefined : read(at.ROTATION).data, S = at.SCALE === undefined ? undefined : read(at.SCALE).data;
  return Array.from({ length: T ? T.length / 3 : R ? R.length / 4 : S!.length / 3 }, (_, i) => new Matrix4().compose(
    T ? new Vector3(T[i * 3], T[i * 3 + 1], T[i * 3 + 2]) : new Vector3(), R ? new Quaternion(R[i * 4], R[i * 4 + 1], R[i * 4 + 2], R[i * 4 + 3]) : new Quaternion(), S ? new Vector3(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]) : new Vector3(1, 1, 1)));
}

/** Größte Kante des umschließenden Quaders (m) */
function extent(P: ArrayLike<number>, m: Matrix4): number {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3]!, P[i]!); hi[i % 3] = Math.max(hi[i % 3]!, P[i]!); }
  return Math.max(...lo.map((v, k) => hi[k]! - v)) * m.getMaxScaleOnAxis();
}
