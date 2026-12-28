// Stoff und Zöpfe einer gelieferten Figur: Spielt die Clips so ab wie das Spiel, mit Schwungketten, dazu eine schnelle Wendung,
// und misst, wie tief ein Körperteil auf der falschen Seite liegt. Bein, Rock und Rumpf gehören unter den Stoff, Arm und
// Requisite darauf, ein Zopf vor den Rumpf. Welche Ketten es gibt, sagt die Begleitdatei, wie jede geprüft wird, clothRules.json.
// Aufruf: `node --import ./tools/lib/alias.mjs tools/check/cloth.ts <id> [clip]`.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Matrix4, Vector3, type AnimationClip, type Object3D, type SkinnedMesh } from "three";
import { createCharacterRig, figureSchema, type FigureSpec } from "../../src/world/characterRig.ts";
import { specFile } from "../figuren/specFile.ts";
import { ROOT } from "../lib/alias.mjs";
import { loadFigure, type Figure } from "./figure.ts";
import { firstHit, lastHit, layersOf, type Layers } from "./layers.ts";

/** Muster für Gelenknamen: Körperteile, die unter dem Stoff bleiben, auf ihm liegen oder hinter dem Zopf. */
type Rule = { /** Eigene Grenze mit Begründung, sonst gilt die allgemeine */ limit?: number; why?: string; under?: string; over?: string; behind?: string };
type Settings = { /** Erlaubte Tiefe in Metern */ limit: number; chains: Record<string, Rule> };
export const RULES = JSON.parse(fs.readFileSync(new URL("./clothRules.json", import.meta.url), "utf8")) as Settings;

export type ClothReport = { chain: string; what: "under" | "over" | "behind"; clip: string; /** Tiefste Stelle in Metern, ihr Zeitpunkt, Höhe über dem Boden */ depth: number; at: number; height: number };

/** Erlaubte Tiefe. Die eigene Grenze einer Kette gilt nur für den Körper darunter, nicht für Arm und Requisite. */
export const limitOf = ({ chain, what }: Pick<ClothReport, "chain" | "what">): number => (what === "under" ? RULES.chains[chain].limit : undefined) ?? RULES.limit;

const FPS = 60, EVERY = 5, /** Von Körperpunkten genügt jeder dritte */ SKIP = 3, /** Beginn und Dauer der Wendung in Sekunden */ TURN = [0.6, 0.45];

/** Punkte und Dreiecke, die überwiegend an diesen Gelenken hängen, in Weltmaßen neu gerechnet mit `place`. */
type Part = { mesh: SkinnedMesh; points: number[]; faces: number[]; at: Float64Array };
function partsOn({ meshes }: Figure, names: RegExp, share: number): Part[] {
  return meshes.flatMap((mesh) => {
    const { skinIndex, skinWeight } = mesh.geometry.attributes, on = mesh.skeleton.bones.map((b) => names.test(b.name)), index = mesh.geometry.index!, inside = Array.from({ length: skinIndex.count }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + (on[skinIndex.getComponent(i, k)] ? skinWeight.getComponent(i, k) : 0), 0) > share);
    const points = inside.flatMap((yes, i) => (yes ? [i] : [])), faces: number[] = [];
    for (let i = 0; i < index.count; i += 3) { const f = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (f.every((v) => inside[v])) faces.push(...f); }
    return points.length ? [{ mesh, points, faces, at: new Float64Array(skinIndex.count * 3) }] : [];
  });
}

const m = new Matrix4();
/** Lage der Punkte im jetzigen Bild. Gleich wie `getVertexPosition`, nur schneller, und mit dem Skelett der Welt. */
export function place({ mesh, points, at }: Pick<Part, "mesh" | "points" | "at">, step = 1): void {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes, bones = mesh.skeleton.bones.map((b, i) => [...m.multiplyMatrices(b.matrixWorld, mesh.skeleton.boneInverses[i]).elements]);
  for (let n = 0; n < points.length; n += step) {
    const i = points[n], x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    let a = 0, b = 0, c = 0;
    for (let k = 0; k < 4; k++) {
      const w = skinWeight.getComponent(i, k), e = bones[skinIndex.getComponent(i, k)];
      if (w) { a += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); b += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); c += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); }
    }
    at[i * 3] = a; at[i * 3 + 1] = b; at[i * 3 + 2] = c;
  }
}

/** Mitte des Körpers in einer Höhe: Hüfte, darüber die Linie bis zum Hals. */
function axisOf(root: Object3D) {
  const [hips, neck] = ["hips", "neck"].map((n) => root.getObjectByName(n)!), a = new Vector3(), b = new Vector3();
  return { update(): void { hips.getWorldPosition(a); neck.getWorldPosition(b); }, at(y: number, out: Vector3): Vector3 { const t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y))); return out.copy(a).lerp(b, t).setY(y); }, get top() { return b.y; } };
}
type Axis = ReturnType<typeof axisOf>;

type Test = { chain: string; what: ClothReport["what"]; /** Bildet Schichten, gegen die gemessen wird */ surface: Part[]; body: Part[]; depth(layers: Layers, from: Vector3, ray: Vector3): number };
function testsOf(figure: Figure, spec: FigureSpec): Test[] {
  return spec.chains.flatMap(({ name }) => {
    const rule = RULES.chains[name] as Rule | undefined, own = partsOn(figure, new RegExp(`^${name}_\\d`), 0.3);
    if (!rule) throw new Error(`figure.cloth-rule: Für die Kette „${name}“ steht in tools/check/clothRules.json nicht, wie sie zu prüfen ist`);
    const on = (names: string) => partsOn(figure, new RegExp(names), 0.9), tests: Test[] = [];
    if (rule.under) tests.push({ chain: name, what: "under", surface: own, body: on(rule.under), depth: (l, from, ray) => 1 - firstHit(l, from, ray) });
    if (rule.over) tests.push({ chain: name, what: "over", surface: own, body: on(rule.over), depth: (l, from, ray) => { const t = firstHit(l, from, ray); return t === Infinity ? 0 : t - 1; } });
    if (rule.behind) tests.push({ chain: name, what: "behind", surface: on(rule.behind), body: own, depth: (l, from, ray) => lastHit(l, from, ray) - 1 });
    return tests.filter((t) => t.surface.length && t.body.length);
  });
}

const p = new Vector3(), from = new Vector3(), ray = new Vector3();
/** Tiefste Stelle in diesem Bild. */
function deepest({ surface, body, depth, what }: Test, axis: Axis): { depth: number; height: number } {
  for (const s of surface) place(s);
  const layers = layersOf(surface), out = { depth: 0, height: 0 };
  for (const b of body) {
    place(b, SKIP);
    for (let n = 0; n < b.points.length; n += SKIP) {
      p.fromArray(b.at, b.points[n] * 3);
      if (what === "behind" && p.y > axis.top) continue; // am Kopf liegt Haar auf Haar
      axis.at(p.y, from); ray.copy(p).sub(from);
      const d = depth(layers, from, ray) * ray.length();
      if (d > out.depth) { out.depth = d; out.height = p.y; }
    }
  }
  return out;
}

/** Stellt die Figur an den Ursprung, Blick nach +Z. */
const toStart = (root: Object3D) => { root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); };
/** Bildet nach `sec` Sekunden die Drehung der schnellen Wendung. */
const turned = (sec: number) => -Math.PI * Math.min(1, Math.max(0, (sec - TURN[0]) / TURN[1]));

type Scene = { root: Object3D; rig: ReturnType<typeof createCharacterRig>; tests: Test[]; axis: Axis };
/** Spielt einen Clip mit Schwungketten ab und merkt sich je Prüfung die tiefste Stelle. */
function playClip({ root, rig, tests, axis }: Scene, { name, duration, userData }: AnimationClip, turn: boolean): ClothReport[] {
  const speed = ((userData.stride as number | undefined) ?? 0) / duration, list = tests.map((t): ClothReport => ({ chain: t.chain, what: t.what, clip: turn ? `${name}, Wendung` : name, depth: 0, at: 0, height: 0 }));
  toStart(root); rig.play(name, { fade: 0, restart: true }); rig.settle();
  const total = Math.round((turn || speed ? 1.6 : duration) * FPS);
  for (let f = 0; f < total; f++) {
    if (turn) root.rotation.y = turned(f / FPS);
    root.position.x += (Math.sin(root.rotation.y) * speed) / FPS; root.position.z += (Math.cos(root.rotation.y) * speed) / FPS;
    rig.update(1 / FPS);
    if (f % EVERY) continue;
    root.updateMatrixWorld(true); axis.update();
    tests.forEach((t, i) => { const found = deepest(t, axis); if (found.depth > list[i].depth) Object.assign(list[i], found, { at: f / FPS }); });
  }
  return list;
}

/** Clips mit und ohne Wendung. Nur im Stehen und Gehen dreht sich eine Figur schnell um. */
const takesOf = (clips: readonly AnimationClip[], only?: string) =>
  clips.filter(({ name }) => !only || only === name).flatMap((clip) => (clip.name === "idle" || clip.name === "walk" ? [false, true] : [false]).map((turn) => ({ clip, turn })));

export function measureCloth(figure: Figure, spec: FigureSpec, only?: string): ClothReport[] {
  const { root, clips } = figure, tests = testsOf(figure, spec), axis = axisOf(root);
  toStart(root); root.updateMatrixWorld(true); axis.update();
  if (!tests.length) return [];
  const rig = createCharacterRig(root, clips, spec), out = takesOf(clips, only).flatMap(({ clip, turn }) => playClip({ root, rig, tests, axis }, clip, turn));
  rig.dispose();
  toStart(root);
  return out;
}

const WHAT = { under: "Körper durch den Stoff", over: "Arm oder Requisite im Stoff", behind: "Zopf im Rumpf" } as const;
export const describeCloth = ({ chain, what, clip, depth, at, height }: ClothReport) => `Clip „${clip}“, ${chain}: ${WHAT[what]}, ${(depth * 1000).toFixed(0)} mm bei ${at.toFixed(2)} s in ${height.toFixed(2)} m Höhe`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [id, only] = process.argv.slice(2), figure = await loadFigure(fs.readFileSync(path.join(ROOT, `assets-out/${id}.glb`))), spec = figureSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, specFile(ROOT, id!)), "utf8")));
  const found = measureCloth(figure, spec, only);
  for (const r of found.filter((r) => r.depth > 0.001).sort((a, b) => b.depth - a.depth)) console.log(describeCloth(r));
  console.log(`${found.length} Messungen, drüber: ${found.filter((r) => r.depth > limitOf(r)).length}`);
}
