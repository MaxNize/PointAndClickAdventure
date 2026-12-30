// Grün an den Toren im Frühsommer von Kapitel 2: Es gibt es nur dort, es wächst weder ins Rad noch vor ein Klickziel, und die Gasse bleibt frei.
import assert from "node:assert/strict";
import test from "node:test";
import { type BufferAttribute, type Mesh, type Object3D, Vector3 } from "three";
import green from "../../assets-src/tore-gruen/index.ts";
import { tufts } from "../../assets-src/tore-gruen/grass.ts";
import { archAt, TENDRILS } from "../../assets-src/tore-gruen/plan.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import { GATE, GUTTER, PIER } from "../../assets-src/tore-huelle/plan.ts";
import { offLane } from "../../assets-src/tore-schnee/heights.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const chapters = { 1: loadGame(GAMES.kapitel1), 2: loadGame(GAMES.kapitel2) } as const;
const { kit } = createKit(green.id), root = (await green.build(kit)) as Object3D;
root.updateMatrixWorld(true);
const meshes: Mesh[] = [];
root.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
const points = meshes.flatMap((mesh) => { const p = mesh.geometry.attributes.position as BufferAttribute; return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)); });

test("FA-E-34: Das Grün an den Toren gibt es erst in Kapitel 2, bei offenem wie bei geschlossenem Tor", () => {
  assert.ok(!chapters[1].worlds.get("tore")!.assets.some(({ id }) => id === green.id), "Kapitel 1 lädt es gar nicht");
  const { worlds, content } = chapters[2], shown = (part: string, ...flags: string[]) => {
    const drives = createRoomDrives(worlds.get("tore")!, content.rooms.get("tore")!.def);
    drives.sync({ flags: new Set(["kapitel1.begonnen", ...flags]), inventory: new Map() }, { snap: true });
    drives.update(0);
    return drives.shown.get(`part:${part}`)! > 0;
  };
  for (const part of ["gruen", "gruen-licht"]) assert.equal(shown(part, "zeit.s1w20-morgen", "tore.offen"), false, `${part} im Winter davor`);
  for (const gate of [[], ["k2.w19.tor-offen"]]) {
    assert.equal(shown("gruen", "kapitel2.begonnen", "zeit.s4w19", ...gate), true, gate.join());
    assert.equal(shown("gruen-licht", "kapitel2.begonnen", "zeit.s4w19", ...gate), gate.length > 0, "Blätter im Licht nur bei offenem Tor");
  }
});

test("FA-E-34: Das Grün an den Toren steht unter geschalteten Teilen und bleibt bei höchstens 150.000 Dreiecken", () => {
  for (const mesh of meshes) assert.match(mesh.parent?.name ?? "", /^part:gruen(-licht)?$/);
  const count = meshes.reduce((sum, { geometry: g }) => sum + (g.index?.count ?? g.attributes.position!.count) / 3, 0);
  assert.ok(count <= 150_000, `${count} Dreiecke`);
});

test("FA-E-34: An den Toren wächst nichts in den Lauf des Rads und nichts vor das Gegengewicht", () => {
  const wheel = points.filter((p) => p.x > 0 && p.x < 9.5 && p.y > 0.05 && p.y < 4.2 && p.z > GUTTER.back && p.z < GUTTER.front);
  assert.equal(wheel.length, 0, `im Rad: ${wheel[0]?.toArray().map((v) => v.toFixed(2)).join(", ")}`);
  const weight = points.filter((p) => Math.abs(p.x - PIER.x) < 0.17 && p.y > 0.25 && p.y < 5.5 && p.z > PIER.deep - 0.05);
  assert.equal(weight.length, 0, `am Gewicht: ${weight[0]?.toArray().map((v) => v.toFixed(2)).join(", ")}`);
});

test("FA-E-34: Kein Blatt an den Toren liegt vor einem Klickziel", () => {
  for (const { at = [0, 0], elevation = 0, grey = [] } of chapters[2].worlds.get("tore")!.assets) for (const { box, at: [x, y, z], hotspot, part } of grey) {
    if (!hotspot || part === "tor-offen" || hotspot === "hotspot-hof") continue;
    const [cx, cy, back] = [at[0] / 200 + x, elevation + y, at[1] / 200 + z - box[2] / 2], hit = points.find((p) => Math.abs(p.x - cx) < box[0] / 2 && Math.abs(p.y - cy) < box[1] / 2 && p.z > back && p.y > 0.3 && p.z < 9);
    assert.equal(hit, undefined, `${hotspot}: ${hit?.toArray().map((v) => v.toFixed(2)).join(", ")}`);
  }
});

test("FA-E-34: Die Ranken im Torbogen hängen über den Köpfen, und in der Gasse steht kein Gras", () => {
  const low = Math.min(...points.filter((p) => p.z < -0.1 && p.z > -GATE.deep && Math.abs(p.x - 7) < GATE.r - 0.05 && p.y > 0.05).map((p) => p.y));
  assert.ok(low > 2.4, `tiefste Ranke bei ${low.toFixed(2)} m`);
  for (const { from, long } of TENDRILS.filter((t) => t.from[2] < 0)) assert.ok(Math.abs(from[1] - archAt(from[0])) < 0.05 && long < 1, `${from}`);
  const all = tufts(kit);
  assert.ok(all.length > 100, `${all.length} Büschel`);
  for (const { x, z } of all) assert.ok(offLane(x, z) > 0.1, `Büschel in der Gasse: ${x.toFixed(2)}, ${z.toFixed(2)}`);
  const lane = points.filter((p) => p.z > 1 && p.z < 7 && offLane(p.x, p.z) === 0 && p.y > 0.12 && p.y < 2);
  assert.equal(lane.length, 0, "Halme ragen in die Gasse");
});
