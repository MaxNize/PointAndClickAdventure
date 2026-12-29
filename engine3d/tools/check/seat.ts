// Sitzt die Figur in ihrer Bank, ohne sie zu durchstoßen? Setzt sie mit dem Baustein aus `src/world/restPose.ts` hin, spielt ihre Clips und
// misst jeden Netzpunkt gegen Sitz, Platte, Fach, Rückwand und Wangen. Auch Ärmel, Hände, Stoff und Requisiten zählen.
// Aufruf: `node --import ./tools/lib/alias.mjs tools/check/seat.ts [id …] [--sitz 0.56] [--platte 0.79]`.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Object3D, SkinnedMesh, Vector3 } from "three";
import { createCharacterRig, figureSchema, type FigureSpec } from "../../src/world/characterRig.ts";
import { LISTENING, type Posture, type Rest } from "../../src/world/restPose.ts";
import { benchFor, type Block } from "../../src/world/testBench.ts";
import { checkedSpecs } from "../figuren/specFile.ts";
import { ROOT } from "../lib/alias.mjs";
import { place } from "./cloth.ts";
import { loadFigure, type Figure } from "./figure.ts";

export type SeatReport = { /** Körperteil: rumpf, beine, arme, hände, kopf, requisite oder der Name der Stoffkette */ part: string; block: string; /** Tiefste Stelle in Metern */ depth: number; clip: string; at: [number, number, number] };

const PARTS: [RegExp, string][] = [[/^(thigh|shin|foot|toe)_/, "beine"], [/^(upperarm|forearm|shoulder)_/, "arme"], [/^(hand|thumb|index|middle|ring|pinky)_/, "hände"], [/^(hips|spine|chest)$/, "rumpf"], [/^(prop_|liquid)/, "requisite"], [/^(.+)_\d+(_\d+)?$/, ""]];
const partOf = (bone: string): string => { for (const [pattern, name] of PARTS) { const m = pattern.exec(bone); if (m) return name || m[1]!; } return "kopf"; };

/** Tiefe eines Punkts in einem Kasten: Abstand zur nächsten Fläche, außerhalb 0 */
export const depthIn = ({ min, max }: Block, x: number, y: number, z: number): number => Math.max(0, Math.min(x - min[0], max[0] - x, y - min[1], max[1] - y, z - min[2], max[2] - z));

export type Seating = { rest: Rest; posture?: Posture; blocks?: readonly Block[]; clips?: readonly string[]; /** Blickziel in der Welt */ look?: Vector3; /** Jedes wievielte von 150 Bildern zählt (30 je Sekunde) */ every?: number };
type Skin = { mesh: SkinnedMesh; points: number[]; at: Float64Array; parts: string[] };
function skinOf(mesh: SkinnedMesh): Skin {
  const { skinIndex, skinWeight } = mesh.geometry.attributes, names = mesh.skeleton.bones.map((b) => partOf(b.name)), points = Array.from({ length: skinIndex.count }, (_, i) => i);
  return { mesh, points, at: new Float64Array(points.length * 3), parts: points.map((i) => { let best = 0; for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k; return names[skinIndex.getComponent(i, best)]!; }) };
}
/** Merkt sich je Körperteil und Kasten die tiefste Stelle */
function note(found: Map<string, SeatReport>, { points, at, parts }: Skin, blocks: readonly Block[], clip: string): void {
  for (const i of points) for (const block of blocks) {
    const x = at[i * 3]!, y = at[i * 3 + 1]!, z = at[i * 3 + 2]!, depth = depthIn(block, x, y, z), part = parts[i]!, key = `${part}/${block.name}`;
    if (depth > (found.get(key)?.depth ?? 0)) found.set(key, { part, block: block.name, depth, clip, at: [x, y, z] });
  }
}
export function measureSeat(figure: Figure, spec: FigureSpec, { rest, posture = LISTENING, blocks = benchFor(rest), clips = ["idle", "talk"], look, every = 30 }: Seating): SeatReport[] {
  const { root, meshes } = figure, rig = createCharacterRig(root, figure.clips, spec), found = new Map<string, SeatReport>(), skins = meshes.map(skinOf);
  (root as Object3D).position.set(0, 0, 0); root.rotation.set(0, 0, 0);
  rig.rest(rest, posture); rig.lookAt(look);
  for (const clip of clips) {
    rig.play(clip, { fade: 0, restart: true }); rig.settle();
    for (let f = 1; f <= 150; f++) {
      rig.update(1 / 30);
      if (f % every) continue;
      root.updateMatrixWorld(true);
      for (const skin of skins) { place(skin); note(found, skin, blocks, clip); }
    }
  }
  rig.rest(); rig.dispose();
  return [...found.values()].sort((a, b) => b.depth - a.depth);
}
export const describeSeat = ({ part, block, depth, clip, at }: SeatReport): string => `${part} in ${block}: ${(depth * 1000).toFixed(0)} mm bei ${at.map((v) => v.toFixed(2)).join(" ")} (${clip})`;

/** Fertige Figur aus `assets-out`. Ein Platzhalter hat keine eigene Begleitdatei im Bestand und nimmt die der Person */
export async function seatedFigure(id: string): Promise<{ figure: Figure; spec: FigureSpec }> {
  const file = path.join(ROOT, checkedSpecs(ROOT).find((f) => f.endsWith(`/${id}.json`)) ?? "world3d/figuren/unbekannte-person.json");
  return { figure: await loadFigure(fs.readFileSync(path.join(ROOT, `assets-out/${id}.glb`))), spec: figureSchema.parse(JSON.parse(fs.readFileSync(file, "utf8"))) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), take = (name: string, or: number) => { const i = args.indexOf(name); return i < 0 ? or : Number(args.splice(i, 2)[1]); }, rest: Rest = { height: take("--sitz", 0.56), clear: 0.57, desk: { height: take("--platte", 0.79), edge: 0.23 }, turn: take("--drehung", 0) };
  const all = checkedSpecs(ROOT).map((f) => path.basename(f, ".json")).filter((id) => fs.existsSync(path.join(ROOT, `assets-out/${id}.glb`)));
  for (const id of args.length ? args : all) { const { figure, spec } = await seatedFigure(id); console.log(`${id}\n  ${measureSeat(figure, spec, { rest }).filter((r) => r.depth > 0.001).map(describeSeat).join("\n  ") || "frei"}`); }
}
