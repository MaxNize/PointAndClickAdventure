// Durchdringung am Rock: Spielt jeden Clip so ab wie das Spiel (mit Schwungketten) und sucht Beinpunkte außerhalb und Punkte
// von Arm, Hand und Requisite innerhalb des Rocks. Gemessen wird die Tiefe, um die sie auf der falschen Seite liegen.
// Aufruf: `node --import ./tools/lib/alias.mjs tools/check/skirt.ts kolben [clip]`. `npm run check` prüft damit jede Figur mit Kette „skirt“.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Vector3, type SkinnedMesh } from "three";
import { createCharacterRig, figureSchema, type FigureSpec } from "../../src/world/characterRig.ts";
import { specFile } from "../figuren/specFile.ts";
import { ROOT } from "../lib/alias.mjs";
import { place } from "./cloth.ts";
import { loadFigure, type Figure } from "./figure.ts";
import { createCells } from "./skirtCells.ts";

export type SkirtReport = { clip: string; /** Tiefste Stelle in Metern und ihr Zeitpunkt. */ depth: number; at: number; /** Anteil der Beinpunkte im Rock, die herausschauen. */ share: number; /** Dasselbe für Arme und Requisiten, die in den Rock geraten. */ arm: number; armAt: number };
/** Hinter der Achse, oder weiter außen als der Stoff, der schon getroffen ist */
const beside = (t: number, first: number) => t < 0 || t >= first;

export function measureSkirt(figure: Figure, spec: FigureSpec, name: string, fps = 60, every = 2): SkirtReport {
  const { root, clips, meshes } = figure, clip = clips.find((c) => c.name === name)!, rig = createCharacterRig(root, clips, spec), stride = (clip.userData.stride as number | undefined) ?? 0, speed = stride / clip.duration;
  const parts: { mesh: SkinnedMesh; points: number[]; at: Float64Array; body: { i: number; leg: boolean }[]; faces: number[]; /** Ecken des Stoffs, je Bild neu gesetzt */ corners: Map<number, Vector3> }[] = [];
  for (const mesh of meshes) {
    const { skinIndex, skinWeight } = mesh.geometry.attributes, names = mesh.skeleton.bones.map((b) => b.name), index = mesh.geometry.index!, share = (i: number, test: RegExp) => { let s = 0; for (let k = 0; k < 4; k++) if (test.test(names[skinIndex.getComponent(i, k)])) s += skinWeight.getComponent(i, k); return s; };
    const skirt = Array.from({ length: skinIndex.count }, (_, i) => share(i, /^skirt_/) > 0.3), faces: number[] = [], body: { i: number; leg: boolean }[] = [];
    for (let i = 0; i < skinIndex.count; i++) { if (share(i, /^(thigh|shin|foot)_/) > 0.9) body.push({ i, leg: true }); else if (share(i, /^(forearm_|hand_|prop_l)/) > 0.9) body.push({ i, leg: false }); }
    for (let i = 0; i < index.count; i += 3) { const f = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (f.every((v) => skirt[v])) faces.push(...f); }
    parts.push({ mesh, points: [...new Set([...faces, ...body.map(({ i }) => i)])], at: new Float64Array(skinIndex.count * 3), body, faces, corners: new Map(faces.map((i) => [i, new Vector3()])) });
  }
  const triangles = parts.flatMap(({ faces, corners }) => Array.from({ length: faces.length / 3 }, (_, k) => [corners.get(faces[k * 3])!, corners.get(faces[k * 3 + 1])!, corners.get(faces[k * 3 + 2])!] as const));
  const report: SkirtReport = { clip: name, depth: 0, at: 0, share: 0, arm: 0, armAt: 0 }, p = new Vector3(), axis = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), ray = new Vector3(), n = new Vector3(), hit = new Vector3(), hips = rig.bones.get("hips")!;
  let inside = 0, out = 0;
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); rig.play(name, { fade: 0, restart: true }); rig.settle();
  const total = Math.round((stride ? 1.5 : clip.duration) * fps);
  for (let f = 0; f < total; f++) {
    root.position.z = (speed * f) / fps;
    rig.update(1 / fps);
    if (f % every || (stride && f < fps * 0.5)) continue;
    root.updateMatrixWorld(true);
    const cells = createCells(hips.getWorldPosition(axis));
    for (const part of parts) {
      const { at, faces, corners } = part;
      place(part);
      for (const [i, corner] of corners) corner.fromArray(at, i * 3);
      for (let i = 0; i < faces.length; i += 3) cells.add(at, faces[i], faces[i + 1], faces[i + 2]);
    }
    for (const { at, body } of parts) for (const { i, leg } of body) {
      p.fromArray(at, i * 3);
      // Von der Mitte des Rocks waagerecht zum Punkt: Liegt Stoff dazwischen, steckt das Bein hindurch
      a.set(axis.x, p.y, axis.z); ray.copy(p).sub(a);
      const length = ray.length();
      let first = Infinity, any = false;
      cells.near(p.x, p.y, p.z, (k) => {
        const [u, v, w] = triangles[k];
        n.copy(b.copy(v).sub(u)).cross(c.copy(w).sub(u));
        const down = n.dot(ray);
        if (Math.abs(down) < 1e-12) return;
        const t = n.dot(hit.copy(u).sub(a)) / down;
        if (beside(t, first)) return;
        hit.copy(a).addScaledVector(ray, t);
        const s1 = b.copy(v).sub(u).cross(c.copy(hit).sub(u)).dot(n), s2 = b.copy(w).sub(v).cross(c.copy(hit).sub(v)).dot(n), s3 = b.copy(u).sub(w).cross(c.copy(hit).sub(w)).dot(n);
        if (s1 < 0 || s2 < 0 || s3 < 0) return;
        any = true; first = Math.min(first, t);
      });
      if (!any) continue;
      if (!leg) { const depth = (first - 1) * length; if (depth > report.arm) { report.arm = depth; report.armAt = (f / fps) % clip.duration; } continue; }
      inside++;
      const depth = (1 - first) * length;
      if (depth > 0) { out++; if (depth > report.depth) { report.depth = depth; report.at = (f / fps) % clip.duration; } }
    }
  }
  rig.dispose();
  report.share = inside ? out / inside : 0;
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [id, only] = process.argv.slice(2), figure = await loadFigure(fs.readFileSync(path.join(ROOT, `assets-out/${id}.glb`))), spec = figureSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, specFile(ROOT, id!)), "utf8")));
  for (const clip of figure.clips) if (!only || clip.name === only) { const r = measureSkirt(figure, spec, clip.name); console.log(`${r.clip.padEnd(10)} tiefste Stelle ${(r.depth * 1000).toFixed(1)} mm bei ${r.at.toFixed(2)} s, ${(r.share * 100).toFixed(2)} % der Beinpunkte, Arm und Requisite ${(r.arm * 1000).toFixed(1)} mm bei ${r.armAt.toFixed(2)} s`); }
}
