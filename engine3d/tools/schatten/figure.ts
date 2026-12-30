// Stellt ein Figurenmodell in eine Haltung und gibt seine Dreiecke flach von der Seite zurück. Liest gebaute Figuren aus
// `assets-out` und gelieferte GLB, das Modell selbst bleibt unberührt.
import fs from "node:fs";
import path from "node:path";
import { Matrix4, type Bone } from "three";
import { bend } from "../../assets-src/kit/import/bend.ts";
import { createStage, v3, facing, type Side, type Stage } from "../../assets-src/kit/import/poseStage.ts";
import { readFigure, type Source } from "../../assets-src/kit/import/read.ts";
import { loadFigure } from "../check/figure.ts";
import { ROOT } from "../lib/alias.mjs";
import type { P } from "./mask.ts";
import type { Hand, Shape } from "./shapes.ts";

/** Skelett zum Stellen, dazu alle Punkte und Dreiecke in der gestellten Haltung */
export type Model = { source: Source; mesh(): { points: Float64Array; index: number[] } };

/** Gelieferte Figur: Teile und Skelett liest der Import, Bilder überspringt er. */
export async function readDelivered(glb: Uint8Array): Promise<Model> {
  const source = await readFigure(glb), parts = [...source.parts.values()], m = new Matrix4();
  return {
    source,
    mesh() {
      const pose = new Float64Array(source.bones.length * 16), points: number[] = [], index: number[] = [];
      source.bones.forEach((b, i) => pose.set(m.multiplyMatrices(b.matrixWorld, source.inverses[i]).elements, i * 16));
      for (const part of parts) { const base = points.length / 3; for (const v of bend(part, pose)) points.push(v); for (const i of part.index) index.push(base + i); }
      return { points: Float64Array.from(points), index };
    },
  };
}

/** Gebaute Figur, wie sie im Spiel steht, mit eigenem Haar und eigener Kleidung. */
export async function readBuilt(glb: Uint8Array): Promise<Model> {
  const { root, clips, meshes } = await loadFigure(glb), bones: Bone[] = [], v = v3(0, 0, 0);
  root.traverse((o) => { if ((o as Bone).isBone) bones.push(o as Bone); });
  return {
    source: { parts: new Map(), root, bones, inverses: [], clips },
    mesh() {
      const points: number[] = [], index: number[] = [];
      for (const mesh of meshes) {
        const base = points.length / 3, { position } = mesh.geometry.attributes;
        for (let i = 0; i < position.count; i++) points.push(...mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).toArray());
        for (const i of mesh.geometry.index!.array) index.push(base + i);
      }
      return { points: Float64Array.from(points), index };
    },
  };
}

/** Platzhalter haben alle denselben Körper, ihr Umriss sagte nichts über die Person. */
const isPlaceholder = (id: string) => { const file = path.join(ROOT, `assets-src/${id}/index.ts`); return !fs.existsSync(file) || fs.readFileSync(file, "utf8").includes("placeholderFigure"); };

/** Ordner der Figur in einer Lieferung. Er heißt wie die Kennung, ein Zusatz dahinter stört nicht. */
export function deliveredFile(folder: string, id: string): string | undefined {
  const name = fs.readdirSync(folder).filter((n) => n === id || n.startsWith(`${id}-`)).sort((a, b) => a.length - b.length)[0];
  return name && path.join(folder, name, `${name}.glb`);
}

export async function readModel(id: string, delivery?: string): Promise<Model> {
  if (!isPlaceholder(id)) return readBuilt(fs.readFileSync(path.join(ROOT, `assets-out/${id}.glb`)));
  const file = delivery && deliveredFile(delivery, id);
  if (!file) throw new Error(`Für „${id}“ steht im Spiel nur ein Platzhalter. Mit „--lieferung <ordner>“ den Ordner nennen, in dem das gelieferte Modell liegt.`);
  return readDelivered(fs.readFileSync(file));
}

function setHand(stage: Stage, side: Side, { at, fingers, palm, elbow }: Hand): void {
  const miss = stage.arm(side, v3(...at), facing(side, v3(...fingers), v3(...palm)), v3(...elbow));
  if (miss > 0.02) throw new Error(`Hand ${side} ist ${(miss * 100).toFixed(0)} cm zu weit weg`);
}

/** Augenblick des Clips, die Hüfte verschoben, die Füße an ihrem Ort. */
function setBody({ clips }: Source, stage: Stage, { clip = "idle", at = 0, hips }: Shape): void {
  stage.load(clip, at * (clips.find((c) => c.name === clip)?.duration ?? 0));
  if (!hips) return;
  const stand = stage.holdFeet();
  stage.bone("hips").position.add(v3(...hips));
  stand();
}

/** Haltung: Augenblick eines Clips, dann Hüfte mit stehenden Füßen, Drehungen einzelner Gelenke, zuletzt die Hände. */
export function setPose({ source }: Pick<Model, "source">, shape: Shape): void {
  const stage = createStage(source), { joints = {}, hands = {} } = shape;
  setBody(source, stage, shape);
  for (const [name, turn] of Object.entries(joints)) stage.turn(name, ...turn);
  for (const side of ["l", "r"] as const) if (hands[side]) setHand(stage, side, hands[side]);
  source.root.updateMatrixWorld(true);
}

export type Flat = { /** Punkte in Metern, rechts und nach oben, Hüfte bei 0, tiefster Punkt bei 0 */ points: P[]; index: number[]; height: number };

/** Blick auf die gedrehte Figur ohne Fluchtpunkt. Bei 90 Grad sieht sie im Bild genau nach rechts, bei -90 nach links. */
export function flatten(model: Model, turn: number): Flat {
  const { points, index } = model.mesh(), c = Math.cos((turn * Math.PI) / 180), s = Math.sin((turn * Math.PI) / 180), { elements: hip } = model.source.bones.find((b) => b.name === "hips")!.matrixWorld, mid = hip[12] * c + hip[14] * s;
  let low = Infinity, high = -Infinity;
  for (const i of index) { low = Math.min(low, points[i * 3 + 1]); high = Math.max(high, points[i * 3 + 1]); }
  return { index, height: high - low, points: Array.from({ length: points.length / 3 }, (_, i): P => [points[i * 3] * c + points[i * 3 + 2] * s - mid, points[i * 3 + 1] - low]) };
}
