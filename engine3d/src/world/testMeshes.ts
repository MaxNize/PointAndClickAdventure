// Nur für Tests in Node: die gebauten Netze eines Raums und seiner Türen als Dreiecke in der Welt, dazu der Abstand eines
// Punkts zu ihnen. So prüft ein Test gegen das, was zu sehen ist, statt gegen den Grundriss.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { type AnimationClip, Box3, Matrix4, Triangle, Vector3, type InstancedMesh, type Mesh, type Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fullName } from "./assets.ts";
import { assetPose } from "./roomFrame.ts";
import type { Room3D } from "./schema.ts";

const FOLDER = fileURLToPath(new URL("../../assets-out/", import.meta.url));
/** Kantenlänge der Zellen (m). Weiter als eine Zelle sucht `nearest` nicht. */
const CELL = 0.5;
export const REACH = CELL;

/** Lädt eine gebaute GLB. Fehlt sie, ist das ein Fehler: Ein Test ohne Netz wäre grün, ohne etwas zu prüfen. */
export const readBuilt = async (id: string): Promise<Object3D> => (await readBuiltAll(id)).scene;
/** Dasselbe mit den Clips */
export async function readBuiltAll(id: string): Promise<{ scene: Object3D; animations: AnimationClip[] }> {
  const file = `${FOLDER}${id}.glb`;
  if (!fs.existsSync(file)) throw new Error(`${file} fehlt. Erst „npm run assets“, sonst prüft dieser Test nichts.`);
  return new GLTFLoader().parseAsync(new Uint8Array(fs.readFileSync(file)).buffer, "");
}

/** Setzt ein Asset an seinen Platz in der Welt. */
export function put(root: Object3D, room: Room3D, id: string): Object3D {
  const placed = room.assets.find((a) => a.id === id);
  if (!placed) throw new Error(`„${id}“ steht nicht in „${room.id}“`);
  const { position, rotationY } = assetPose(room.frame, placed);
  root.position.copy(position);
  root.rotation.y = rotationY;
  root.updateMatrixWorld(true);
  return root;
}

export type Solid = { triangle: Triangle; what: string };
export type Solids = {
  count: number;
  /** `ignore`: Dreiecke, die nicht zählen */
  nearest(p: Vector3, ignore?: (s: Solid) => boolean): { distance: number; what: string };
};

/** Dreiecke aller gezeichneten Netze unter `root`. Klickkörper sind unsichtbar und zählen nicht, ausgeblendete Knoten auch nicht. */
export function trianglesOf(root: Object3D, what: string, near?: Box3): Solid[] {
  const out: Solid[] = [], at = new Matrix4(), box = new Box3(), [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    for (let up: Object3D | null = o; up; up = up.parent) if (!up.visible || fullName(up).startsWith("hotspot:")) return;
    const { index, attributes: { position } } = mesh.geometry, many = (mesh as InstancedMesh).isInstancedMesh ? (mesh as InstancedMesh) : undefined;
    for (let copy = 0; copy < (many?.count ?? 1); copy++) {
      if (many) many.getMatrixAt(copy, at); else at.identity();
      at.premultiply(mesh.matrixWorld);
      const corners = index?.count ?? position!.count, corner = (i: number, to: Vector3) => to.fromBufferAttribute(position!, index ? index.getX(i) : i).applyMatrix4(at);
      for (let i = 0; i < corners; i += 3) {
        [a, b, c].forEach((v, k) => corner(i + k, v));
        // Erst prüfen, dann anlegen: Eine Raumhülle hat über hunderttausend Dreiecke, am Weg liegen wenige.
        if (!near || near.intersectsBox(box.setFromPoints([a, b, c]))) out.push({ triangle: new Triangle(a.clone(), b.clone(), c.clone()), what });
      }
    }
  });
  return out;
}

/** Legt die Dreiecke in Zellen ab, damit die Suche nur die Nachbarschaft ansieht. */
export function solids(list: readonly Solid[]): Solids {
  const cells = new Map<string, Solid[]>(), box = new Box3(), hit = new Vector3();
  const cell = (v: number) => Math.floor(v / CELL), key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  for (const s of list) {
    const { a, b, c } = s.triangle;
    box.setFromPoints([a, b, c]);
    for (let x = cell(box.min.x - CELL); x <= cell(box.max.x + CELL); x++) for (let y = cell(box.min.y - CELL); y <= cell(box.max.y + CELL); y++) for (let z = cell(box.min.z - CELL); z <= cell(box.max.z + CELL); z++) {
      const k = key(x, y, z), own = cells.get(k);
      if (own) own.push(s); else cells.set(k, [s]);
    }
  }
  return {
    count: list.length,
    nearest(p, ignore) {
      let distance = REACH, what = "";
      for (const s of cells.get(key(cell(p.x), cell(p.y), cell(p.z))) ?? []) {
        const d = s.triangle.closestPointToPoint(p, hit).distanceTo(p);
        if (d < distance && !ignore?.(s)) { distance = d; what = s.what; }
      }
      return { distance, what };
    },
  };
}

/** Griffe eines Raums in der Welt (`grip` in world3d), aus den gebauten GLB: das, was `gripsIn` in transit.ts im Spiel findet. */
export async function builtGrips(room: Room3D): Promise<Vector3[]> {
  const names = Object.values(room.hotspots).flatMap((h) => h.grip ?? []), out: Vector3[] = [];
  for (const name of names) {
    const asset = room.assets.find(({ id }) => { const report = `${FOLDER}${id}.report.json`; return fs.existsSync(report) && (JSON.parse(fs.readFileSync(report, "utf8")) as { nodes: string[] }).nodes.includes(name); });
    if (!asset) throw new Error(`Kein gebautes Asset in „${room.id}“ hat den Griff „${name}“`);
    put(await readBuilt(asset.id), room, asset.id).traverse((o) => { if (fullName(o) === name) out.push(o.getWorldPosition(new Vector3())); });
  }
  return out;
}
