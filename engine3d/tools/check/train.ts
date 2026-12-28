// Durchdringung an der Schleppe: Rock und Beine müssen vor ihr bleiben. Gemessen wird in jedem Clip und bei einer Wendung um
// 180 Grad, mit Schwungketten wie im Spiel. Aufruf: `node --import ./tools/lib/alias.mjs tools/check/train.ts vita [clip]`.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Vector3, type SkinnedMesh } from "three";
import { createCharacterRig, figureSchema, type FigureSpec } from "../../src/world/characterRig.ts";
import { specFile } from "../figuren/specFile.ts";
import { ROOT } from "../lib/alias.mjs";
import { loadFigure, type Figure } from "./figure.ts";

export type TrainReport = { clip: string; /** Tiefste Stelle in Metern und ihr Zeitpunkt. */ skirt: number; skirtAt: number; leg: number; legAt: number };
type Part = { mesh: SkinnedMesh; faces: [number, number, number][]; used: number[] };
const BIN = 0.005, /** Beginn und Dauer der Wendung in Sekunden, so schnell wie im Spiel (400 Grad/s) */ TURN = [0.6, 0.45];

/** Dreiecke, deren Punkte überwiegend an diesen Gelenken hängen */
const partsOn = (figure: Figure, bones: RegExp): Part[] => figure.meshes.flatMap((mesh) => {
  const { skinIndex, skinWeight } = mesh.geometry.attributes, names = mesh.skeleton.bones.map((b) => b.name), index = mesh.geometry.index!, faces: Part["faces"] = [];
  const on = Array.from({ length: skinIndex.count }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + (bones.test(names[skinIndex.getComponent(i, k)]) ? skinWeight.getComponent(i, k) : 0), 0) > 0.3);
  for (let i = 0; i < index.count; i += 3) { const f: Part["faces"][number] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (f.every((v) => on[v])) faces.push(f); }
  return faces.length ? [{ mesh, faces, used: [...new Set(faces.flat())] }] : [];
});

const e1 = new Vector3(), e2 = new Vector3(), h = new Vector3(), s = new Vector3(), q = new Vector3();
/** Anteil von `ray`, bei dem er das Dreieck trifft, sonst unendlich */
function hit(from: Vector3, ray: Vector3, [a, b, c]: Vector3[]): number {
  e1.copy(b).sub(a); e2.copy(c).sub(a); h.copy(ray).cross(e2);
  const d = e1.dot(h);
  if (Math.abs(d) < 1e-12) return Infinity;
  const u = s.copy(from).sub(a).dot(h) / d, v = ray.dot(q.copy(s).cross(e1)) / d, t = e2.dot(q) / d;
  return u < 0 || v < 0 || u + v > 1 || t <= 0 ? Infinity : t;
}

export function measureTrain(figure: Figure, spec: FigureSpec, name: string, { turn = false, fps = 60, every = 2 } = {}): TrainReport {
  const { root, clips } = figure, clip = clips.find((c) => c.name === name)!, rig = createCharacterRig(root, clips, spec), speed = ((clip.userData.stride as number | undefined) ?? 0) / clip.duration, hips = root.getObjectByName("hips")!;
  const train = partsOn(figure, /^train_/), skirt = partsOn(figure, /^skirt_/), legs = partsOn(figure, /^(thigh|shin|foot|toe)_/), report: TrainReport = { clip: turn ? `${name}, Wendung` : name, skirt: 0, skirtAt: 0, leg: 0, legAt: 0 };
  const from = new Vector3(), front = new Vector3(), ray = new Vector3(), p = new Vector3();
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); rig.play(name, { fade: 0, restart: true }); rig.settle();
  const total = Math.round((turn || speed ? 1.6 : clip.duration) * fps);
  for (let f = 0; f < total; f++) {
    if (turn) root.rotation.y = -Math.PI * Math.min(1, Math.max(0, (f / fps - TURN[0]) / TURN[1]));
    front.set(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y));
    root.position.addScaledVector(front, speed / fps);
    rig.update(1 / fps);
    if (f % every) continue;
    root.updateMatrixWorld(true);
    const bins = new Map<number, Vector3[][]>(), axis = hips.getWorldPosition(new Vector3());
    for (const { mesh, faces, used } of train) {
      const at = new Map(used.map((i) => [i, mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld)]));
      for (const face of faces) { const t = face.map((i) => at.get(i)!), ys = t.map((v) => v.y); for (let k = Math.floor(Math.min(...ys) / BIN); k <= Math.floor(Math.max(...ys) / BIN); k++) { const list = bins.get(k); if (list) list.push(t); else bins.set(k, [t]); } }
    }
    // Von der Rockachse waagerecht zum Punkt: Liegt die Schleppe dazwischen, steckt er hindurch
    for (const [key, parts, skip] of [["skirt", skirt, 2], ["leg", legs, 4]] as const) for (const { mesh, used } of parts) for (let k = 0; k < used.length; k += skip) {
      mesh.getVertexPosition(used[k], p).applyMatrix4(mesh.matrixWorld);
      const list = bins.get(Math.floor(p.y / BIN));
      from.set(axis.x, p.y, axis.z); ray.copy(p).sub(from);
      if (!list || ray.dot(front) > 0) continue;
      let first = Infinity;
      for (const t of list) first = Math.min(first, hit(from, ray, t));
      const depth = (1 - first) * ray.length();
      if (depth > report[key]) { report[key] = depth; report[`${key}At`] = f / fps; }
    }
  }
  rig.dispose();
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0);
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [id, only] = process.argv.slice(2), figure = await loadFigure(fs.readFileSync(path.join(ROOT, `assets-out/${id}.glb`))), spec = figureSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, specFile(ROOT, id!)), "utf8")));
  for (const { name } of figure.clips) if (!only || name === only) for (const turn of name === "idle" || name === "walk" ? [false, true] : [false]) {
    const r = measureTrain(figure, spec, name, { turn });
    console.log(`${r.clip.padEnd(14)} Rock ${(r.skirt * 1000).toFixed(1)} mm bei ${r.skirtAt.toFixed(2)} s, Bein ${(r.leg * 1000).toFixed(1)} mm bei ${r.legAt.toFixed(2)} s`);
  }
}
