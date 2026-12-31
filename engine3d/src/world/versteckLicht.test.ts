// Das Versteck (`druckerei`) im Bild: zwei Lichtzustände, Schatten der einen Laterne und die Ansichten der Gespräche. Ohne Browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import type { Condition } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { isInWalkable } from "@engine/core/geometry/polygon.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { nodeShotName, shotName, talksOf } from "../features/director/dialogShots.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), room = game.worlds.get("druckerei")!, { def } = game.content.rooms.get("druckerei")!, signals = room.signals!, lights = room.lights!;
const HOST = "assentior-atramentum", OFF = "k3.druckerei.laterne-aus", HEAD = 0.2;
type View = { position: readonly number[]; target: readonly number[]; fov?: number };
/** Platz in Metern und Höhe des Gesichts */
type Spot = { x: number; z: number; face: number };
const on = (name: string, ...flags: string[]) => evalCondition(signals[name]!.when as Condition, { flags: new Set(flags), inventory: new Map() });
const driven = (name: string, what: "light" | "node" | "mood") => (signals[name]!.drives as Record<string, unknown>[]).flatMap((d) => (typeof d[what] === "string" ? [d[what] as string] : []));
const metres = ({ x, y }: { x: number; y: number }, face = 1.43): Spot => ({ x: x / 200, z: y / 200, face });
const host = def.characters!.find((c) => c.character === HOST)!, HIM = metres(host, 1.55), HER = metres(host.walkTo!);

test("FA-E-34: Im Versteck gilt in jedem Spielstand genau einer der zwei Lichtzustände, sie teilen sich keine Lampe", () => {
  for (const time of [[], ["zeit.s5w1"], ["zeit.s6w4"], ["zeit.s6w4", "k3.w4.bericht", "k3.brief"]]) for (const off of [[], [OFF]]) assert.deepEqual([on("brennt", ...time, ...off), on("aus", ...time, ...off)], [!off.length, !!off.length]);
  const [lit, dark] = [driven("brennt", "light"), driven("aus", "light")];
  assert.deepEqual([driven("brennt", "node"), driven("aus", "mood")], [["part:flamme"], ["versteck-dunkel"]]);
  assert.deepEqual([lit.filter((l) => dark.includes(l)), ["laterne", "laternenschein", "laternenluft"].filter((l) => !lit.includes(l)), dark.includes("treppe")], [[], [], true]);
  // Ohne Ablösung bliebe der Dunst der Laterne im dunklen Raum stehen (lightShafts.ts)
  assert.equal(lights.treppe!.seat, "laterne");
  // Was in keinem Zustand geschaltet wird, brennt immer: nur das schwache Grundlicht
  assert.deepEqual(Object.keys(lights).filter((l) => ![...lit, ...dark].includes(l)).sort(), ["figurenschein", "kellerluft"]);
});
test("FA-E-55: Jede Lampe im Versteck hat eine Rolle, keine Schicht trägt einen internen Namen, seine Stimmungen tönen nicht", () => {
  for (const [name, { role, layer }] of Object.entries(lights) as [string, { role?: string; layer?: string }][]) { assert.ok(role, name); assert.ok(!["ruhe", "grund"].includes(layer ?? ""), name); }
  const { moods } = JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/effekte/stimmungen.json"), "utf8")) as { moods: Record<string, object> }, own = Object.entries(moods).filter(([name]) => name.startsWith("versteck-"));
  assert.ok(own.length > 0);
  for (const [name, mood] of own) assert.deepEqual(Object.keys(mood).filter((k) => !["exposure", "contrast"].includes(k)), [], name);
});
test("FA-E-34: Wer vor den Zetteln steht, wirft seinen Schatten links an ihnen vorbei", () => {
  const [lx, , lz] = lights.laterne!.position!, { x, z } = metres(def.hotspots!["hotspot-wand"]!.walkTo!), sheets = room.assets.find((a) => a.id === "druckerei-wandzettel")!.at![0]! / 200 - 0.9;
  // Rechte Kante der Figur, von der Laterne auf die Rückwand geworfen
  const edge = lx + ((x + 0.25 - lx) * lz) / (lz - z);
  assert.ok(edge < sheets, `Schatten bis x ${edge.toFixed(2)}, Zettel ab ${sheets.toFixed(2)}`);
});
test("FA-E-37: Vor dem Löschen geht die Figur zur Laterne, erst dort geht das Licht aus", () => {
  const steps = game.content.cutscenes.get("s6w4-mantel")!.steps as { type: string; flag?: string; x?: number; y?: number; character?: string }[], go = steps.findIndex((s) => s.type === "walkTo"), out = steps.findIndex((s) => s.flag === OFF);
  assert.ok(go >= 0 && go < out && steps[go]!.character === HOST);
  const { x, y } = steps[go] as { x: number; y: number }, [lx, , lz] = lights.laterne!.position!;
  assert.ok(isInWalkable(def.walkable, [x, y]));
  assert.ok(Math.hypot(x / 200 - lx, y / 200 - lz) < 1);
});

/** Was am Bild einer Person nicht stimmt: Gesicht am Rand oder die andere davor */
function faults(view: View | undefined, who: Spot, other: Spot): string[] {
  if (!view) return ["ohne Ansicht"];
  const camera = new PerspectiveCamera(view.fov, 16 / 9, 0.1, 40), from = new Vector3(...view.position), face = new Vector3(who.x, who.face, who.z);
  camera.position.copy(from); camera.lookAt(new Vector3(...view.target)); camera.updateMatrixWorld(true);
  const at = face.clone().project(camera), dx = who.x - from.x, dz = who.z - from.z, reach = Math.hypot(dx, dz), ox = other.x - from.x, oz = other.z - from.z, k = (ox * dx + oz * dz) / reach ** 2;
  return [...(Math.abs(at.x) > 0.6 || at.y < -0.1 || at.y > 0.6 ? [`Gesicht bei ${at.x.toFixed(2)}/${at.y.toFixed(2)}`] : []), ...(k > 0 && k < 1 && Math.abs(ox * dz - oz * dx) / reach < HEAD ? ["verdeckt"] : [])];
}
const TALKS = [...new Set(talksOf(def).filter((t) => t.partner === HOST).map((t) => t.dialog))];

test("FA-E-37: In jedem Gespräch im Versteck ist frei zu sehen, wer spricht", () => {
  assert.equal(TALKS.length, 5);
  assert.deepEqual(TALKS.flatMap((d) => [faults(room.cameras[shotName(d, HOST)], HIM, HER), faults(room.cameras[shotName(d, "player")], HER, HIM)].flat().map((f) => `${d}: ${f}`)), []);
  for (const d of TALKS) for (const node of ["beweis", "erinnerung"]) if (game.content.dialogs.get(d)!.nodes[node]) assert.deepEqual(faults(room.cameras[nodeShotName(d, node)], HER, HIM), [], `${d}, ${node}`);
});
test("FA-E-37: Bei acht Antworten stehen beide Köpfe über der Auswahl", () => {
  const many = TALKS.filter((d) => Object.values(game.content.dialogs.get(d)!.nodes).some((n) => (n.options?.length ?? 0) >= 8));
  assert.equal(many.length, 3);
  for (const d of many) for (const { x, z, face } of [HIM, HER]) {
    const view = room.cameras[shotName(d, "player")] as View, camera = new PerspectiveCamera(view.fov, 16 / 9, 0.1, 40);
    camera.position.set(...(view.position as [number, number, number])); camera.lookAt(...(view.target as [number, number, number])); camera.updateMatrixWorld(true);
    const chin = new Vector3(x, face - 0.1, z).project(camera);
    // Die Auswahl reicht bis knapp unter die halbe Bildhöhe
    assert.ok(chin.y > 0.1 && Math.abs(chin.x) < 0.9, `${d}: ${chin.x.toFixed(2)}/${chin.y.toFixed(2)}`);
  }
});
test("FA-E-37: Gespräche, die niemand anspricht, haben ihre Kamera in einer Szene, denn für sie gelten die Ansichten nicht", () => {
  for (const id of ["s5w1-ankunft", "s6w4-aufbruch"]) {
    assert.ok(!TALKS.includes(id), id);
    const { on: kind, shots, back } = room.scenes![id]!;
    assert.deepEqual([kind, shots.every((s) => s.how === "schnitt"), back], ["dialog", true, 0], id);
  }
});
test("FA-E-37: Bei der Ankunft zeigt jeder Schnitt frei, wer gerade spricht", () => {
  const { x, y } = def.spawns.start!, { shots, marks } = room.scenes!["s5w1-ankunft"]!, door = metres({ x, y });
  const found = shots.flatMap((shot) => {
    const view = (typeof shot.path === "string" ? room.cameras[shot.path] : shot.path[0]) as View, says = shot.mark ? (marks![shot.mark] as { when: { says?: string } }).when.says : "player";
    return faults(view, ...(says === HOST ? [HIM, door] as const : [door, HIM] as const)).map((f) => `${shot.mark ?? "Anfang"}: ${f}`);
  });
  assert.equal(shots.length, 4);
  assert.deepEqual(found, []);
});
test("FA-E-86: Beim Aufbruch steht die Spielfigur im ersten Bild frei, keiner der beiden an der Presse steht hinter oder vor ihr", () => {
  const view = room.scenes!["s6w4-aufbruch"]!.shots[0]!.path[0] as View, her = metres(def.hotspots!["hotspot-brief"]!.walkTo!), { at, grey } = room.assets.find((a) => a.id === "druckerei-leute")!, from = view.position;
  const camera = new PerspectiveCamera(view.fov, 16 / 9, 0.1, 40);
  camera.position.set(...(from as [number, number, number])); camera.lookAt(...(view.target as [number, number, number])); camera.updateMatrixWorld(true);
  /** Linker und rechter Rand im Bild, `half` ist die halbe Breite in Metern */
  const edges = (x: number, z: number, half: number) => { const d = Math.hypot(x - from[0]!, z - from[2]!), nx = -(z - from[2]!) / d, nz = (x - from[0]!) / d; return [-half, half].map((k) => new Vector3(x + nx * k, 1.3, z + nz * k).project(camera).x) as [number, number]; };
  const [left, right] = edges(her.x, her.z, 0.25), people = (grey as { at: number[] }[]).map((g) => edges(at![0]! / 200 + g.at[0]!, at![1]! / 200 + g.at[2]!, 0.23));
  assert.deepEqual([faults(view, her, HIM), people.length], [[], 2]);
  for (const [l, r] of people) assert.ok((l > right || r < left) && l > -1 && r < 1, `sie ${left.toFixed(2)} bis ${right.toFixed(2)}, dahinter ${l.toFixed(2)} bis ${r.toFixed(2)}`);
});
