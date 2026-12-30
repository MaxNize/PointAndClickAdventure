// Lücke, Ausgang und Kram im Wachgang: Das Versteck ist dicht und dunkel, der Weg bleibt frei, hinter dem Bogen ist es schwarz.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, DoubleSide, type Material, type Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { PASSES } from "../../tools/licht/albedo.ts";
import { GATE, STEP, tread } from "../wachgang-ausgang/gate.ts";
import exit from "../wachgang-ausgang/index.ts";
import things from "../wachgang-kram/index.ts";
import gap from "./index.ts";
import { FRONT, PLACE, SCREEN } from "./plan.ts";

const read = <T>(file: string) => JSON.parse(fs.readFileSync(new URL(`../../kapitel2/${file}`, import.meta.url), "utf8")) as T;
const { lights } = read<{ lights: Record<string, { position: V3 }> }>("world3d/wachgang/lights.json"), { walkable, hotspots } = read<{ walkable: { outer: [number, number][] }; hotspots: Record<string, { walkTo: { x: number; y: number } }> }>("content/rooms/wachgang/room.json");
const nameOf = (o: Object3D): string => (o.userData.name as string | undefined) ?? o.name;
/** Sichtbare Netze, Klickkörper zählen nicht */
function meshes(asset: typeof gap): Mesh[] {
  const root = asset.build(createKit(asset.id).kit) as Object3D, all: Mesh[] = [];
  root.updateMatrixWorld(true);
  // Licht trifft jede Fläche von beiden Seiten, ein Strahl nur die Vorderseite.
  root.traverse((o) => { if ((o as Mesh).isMesh && !nameOf(o).startsWith("hotspot:")) { all.push(o as Mesh); ((o as Mesh).material as Material).side = DoubleSide; } });
  return all;
}
const [screen, gate, goods] = [gap, exit, things].map(meshes) as [Mesh[], Mesh[], Mesh[]];
/** Netze auf dem Weg von `from` nach `to`, das vorderste zuerst */
const between = (all: Mesh[], from: Vector3, to: Vector3) => new Raycaster(from, to.clone().sub(from).normalize(), 0, from.distanceTo(to)).intersectObjects(all, false);

test("FA-E-32: Kein Riss scheint durch den Schirm, aus keiner Kamera", () => {
  const eyes = [[8, 2.5, 13.2], [10.9, 2.5, 13.2], [10.1, 1.5, 7.4], [10.27, 1.5, 7.04]] as const;
  // Weiter rechts steht Pfeiler 5 dahinter.
  for (const eye of eyes) for (let u = 0.02; u < 0.8; u += 0.012) for (const y of [0.05, 0.3, 0.8, 1.3, 1.8]) {
    const at = SCREEN.left.map((v, i) => v + (SCREEN.right[i]! - v) * u), from = new Vector3(...eye), to = new Vector3(at[0], y, at[1]! + 0.05);
    assert.ok(between(screen, from, to.lerpVectors(from, to, 1.1)).length, `Kamera ${eye}, quer ${u.toFixed(2)}, Höhe ${y}`);
  }
});
test("FA-E-32: Wer in der Lücke steht, bekommt kein Licht von Fackel 4 und keines der Risse dahinter", () => {
  // Beim Backen geht Licht durch Gemaltes hindurch, nur die Fackel ist gebacken.
  const { x, y } = hotspots["hotspot-luecke"]!.walkTo, baked = screen.filter((m) => !PASSES.test((m.material as Material).name.replace("mat:", "")));
  assert.deepEqual([x / 200, y / 200], [PLACE[0], PLACE[2]]);
  for (const lamp of ["fackel-4", "rissschein"]) for (const side of [-0.06, 0, 0.1]) for (const high of [0.02, 0.5, 1, 1.5]) assert.ok(between(lamp === "rissschein" ? screen : baked, new Vector3(...lights[lamp]!.position), new Vector3(PLACE[0] + side, high, PLACE[2])).length, `${lamp} bei ${side} / ${high} m`);
});
test("FA-E-32: Schirm, Decken und Schwelle ragen nicht in den Weg der Figuren", () => {
  const box = new Box3(), left = Math.min(...walkable.outer.map(([x]) => x)) / 200;
  for (const m of screen) assert.ok(box.setFromObject(m).max.z < FRONT, `${(m.material as Material).name}: ${box.max.z}`);
  for (const m of gate) assert.ok(box.setFromObject(m).max.x < left - 0.1, `${(m.material as Material).name}: ${box.max.x}`);
});
test("FA-E-32: Hinter dem Bogen des Ausgangs ist es schwarz, die Schwelle ist in der Mitte ausgetreten", () => {
  for (const eye of [[4.93, 2.5, 13.2], [6, 2.5, 13.2]] as const) for (const z of [3.95, 4.15, 4.35, 4.6]) for (const y of [0.6, 1.2, 1.8]) {
    const from = new Vector3(...eye), to = new Vector3(GATE.face - GATE.deep, y, z - 0.45), [hit] = between(gate, from, to.lerpVectors(from, to, 1.3));
    assert.ok(hit, `offen bei ${z} / ${y}`);
    if (hit.point.x < GATE.face - GATE.deep - 0.01) assert.equal((hit.object as Mesh<never, Material>).material.name, "mat:bild");
  }
  const from = new Vector3(4.93, 2.5, 13.2), [mid] = between(gate, from, from.clone().lerp(new Vector3(0.1, 1.2, 3.9), 1.3));
  assert.equal((mid!.object as Mesh<never, Material>).material.name, "mat:bild");
  assert.ok(tread(0.5, GATE.mid) < tread(0.5, GATE.mid + GATE.half) - 0.03 && tread(STEP.front, GATE.mid) >= 0);
});
test("FA-E-32: Eimer und Speerhalter lassen den Weg frei, und jedes Ding steht am Boden", () => {
  const p = new Vector3(), low = new Map<string, number>();
  for (const m of goods) { const at = m.geometry.getAttribute("position"); for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld); const key = p.x < 7 ? "Eimer" : p.x < 13 ? "Speerhalter" : p.x < 15.8 ? "Korb" : "Bank"; low.set(key, Math.min(low.get(key) ?? 9, p.y)); if (p.x < 13) assert.ok(p.z < FRONT, `${key}: ${p.z}`); } }
  assert.deepEqual([...low.keys()].sort(), ["Bank", "Eimer", "Korb", "Speerhalter"]);
  for (const [key, y] of low) assert.ok(Math.abs(y) < 0.015, `${key} schwebt oder steckt im Boden: ${y}`);
});
