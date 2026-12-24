import assert from "node:assert/strict";
import test from "node:test";
import { Euler, MathUtils, PerspectiveCamera, Vector3 } from "three";
import { standardGoal } from "../../../world/viewCamera.ts";
import { content, worlds } from "../../../world/testWorld.ts";
import { createRoomFrame } from "../../../world/roomFrame.ts";
import { standardView } from "../../../world/standardView.ts";
import { buildPaper } from "./paper.ts";
import { standing } from "./people.ts";
import { ALIVE, END, EYE, LANDED, lookAt, OPENS, poseAt, type Look, type V3 } from "./timeline.ts";

const pieces = buildPaper(), world = worlds.get("foyer")!, spawn = content.rooms.get("foyer")!.def.spawns.start!;
const goal = standardGoal(createRoomFrame(world.frame), standardView(world), [spawn.x, spawn.y]);
const home: Look = { position: goal.position.toArray() as unknown as V3, target: goal.target.toArray() as unknown as V3, fov: goal.fov };
const STEP = 1 / 30, times = Array.from({ length: Math.ceil(END / STEP) + 1 }, (_, i) => i * STEP);

function cameraAt(t: number) {
  const look = lookAt(t, home), camera = new PerspectiveCamera(look.fov, 16 / 9, 0.1, 90);
  camera.position.set(...look.position);
  camera.lookAt(...look.target);
  camera.updateMatrixWorld();
  return camera;
}
const place = (piece: (typeof pieces)[number], t: number) => { const out = new Float32Array(piece.count * 3); piece.place(poseAt(t), out); return Array.from({ length: piece.count }, (_, i) => new Vector3(...out.subarray(i * 3, i * 3 + 3))); };
/** Weg der Welle bis zu einem Punkt, wie im Shader (theatre.ts), dazu das größte Rauschen */
const wayTo = (p: Vector3) => Math.hypot(p.x - 6, p.z - 5.3) + Math.max(0, p.y) * 0.75, ROUGH = 1.08;

test("FA-E-37: Am Anfang liegt jeder Punkt genau dort, wo ihn die Zeichnung hat", () => {
  const camera = cameraAt(0);
  for (const piece of pieces) for (const [i, p] of place(piece, 0).entries()) {
    const x = piece.draw[i * 2]!, y = piece.draw[i * 2 + 1]!;
    if (x < 0 || x > 1920 || y < 0 || y > 1080) continue;
    const seen = p.project(camera), off = Math.hypot(((seen.x + 1) / 2) * 1920 - x, ((1 - seen.y) / 2) * 1080 - y);
    // Ausgeschnittenes liegt bis zu 3,5 cm vor dem Blatt, am Bildrand sind das keine 3 Einheiten
    assert.ok(off < (piece.double ? 3 : 0.01), `${piece.name} bei ${x.toFixed(0)}/${y.toFixed(0)}: ${off.toFixed(2)} Einheiten daneben`);
  }
});

test("FA-E-37: Am Ende steht das Papier auf Wand, Kuppel und Boden der Rotunde", () => {
  for (const piece of pieces) for (const p of place(piece, END)) {
    const r = Math.hypot(p.x - 6, p.z - 6);
    if (piece.name === "wall") assert.ok(Math.abs(r - 5.95) < 0.01 && p.y > -0.01 && p.y < 5.45, `Wand: r ${r.toFixed(2)}, Höhe ${p.y.toFixed(2)}`);
    if (piece.name === "dome") assert.ok(Math.abs((r / 5.95) ** 2 + ((p.y - 5.44) / 5) ** 2 - 1) < 0.02, `Kuppel: r ${r.toFixed(2)}, Höhe ${p.y.toFixed(2)}`);
    if (piece.name === "floor") assert.ok(Math.abs(p.y) < 0.001, `Boden: Höhe ${p.y.toFixed(3)}`);
  }
});

test("FA-E-37: Die Kamera beginnt vor dem Blatt, endet auf der Standardansicht und reißt nie", () => {
  assert.deepEqual(lookAt(0, home).position, EYE);
  assert.deepEqual(lookAt(LANDED, home), home);
  let last = cameraAt(0);
  for (const t of times.slice(1)) {
    const now = cameraAt(t), speed = now.position.distanceTo(last.position) / STEP, turn = (now.quaternion.angleTo(last.quaternion) * MathUtils.RAD2DEG) / STEP;
    assert.ok(speed < 9, `${t.toFixed(2)} s: ${speed.toFixed(1)} m/s`);
    assert.ok(turn < 60, `${t.toFixed(2)} s: ${turn.toFixed(0)} °/s`);
    assert.ok(Math.abs(new Euler().setFromQuaternion(now.quaternion, "YXZ").z) < 1e-6, "Die Kamera kippt nicht zur Seite");
    last = now;
  }
});

test("FA-E-37: Kein Punkt springt: Alles bewegt sich stetig", () => {
  for (const piece of pieces.filter((p) => p.name !== "water")) {
    let last = place(piece, 0);
    for (const t of times.slice(1)) {
      const now = place(piece, t), most = Math.max(...now.map((p, i) => p.distanceTo(last[i]!)));
      assert.ok(most < 1.3, `${piece.name} bei ${t.toFixed(2)} s: ${most.toFixed(2)} m in einem Bild`);
      last = now;
    }
  }
});

test("FA-E-37: Sobald die Rotunde durchscheinen darf, füllt das Papier das Bild, und am Ende ist es im Bild ganz fort", () => {
  for (const t of times.filter((x) => poseAt(x).wave > OPENS)) {
    const camera = cameraAt(t);
    assert.ok(poseAt(t).bend === 1 && poseAt(t).fold === 1, `${t.toFixed(2)} s: Das Rund ist noch offen`);
    for (let x = -1; x <= 1; x += 0.25) for (let y = -1; y <= 1; y += 0.25) {
      const way = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize(), o = camera.position;
      if (way.y >= 0) continue; // trifft Wand oder Kuppel, beide sind ringsum geschlossen
      const floor = o.clone().addScaledVector(way, -o.y / way.y), a = way.x ** 2 + way.z ** 2, b = (o.x - 6) * way.x + (o.z - 6) * way.z, root = b * b - a * ((o.x - 6) ** 2 + (o.z - 6) ** 2 - 5.95 ** 2);
      const wall = root > 0 ? o.y + (way.y * (-b + Math.sqrt(root))) / a : -1;
      assert.ok(wall >= 0 || Math.hypot(floor.x - 6, floor.z - 6) < 6.02, `${t.toFixed(2)} s: Lücke bei ${x}/${y}`);
    }
  }
  const camera = cameraAt(END);
  for (const piece of pieces) for (const p of place(piece, END)) {
    const way = wayTo(p), seen = p.clone().project(camera);
    if (Math.abs(seen.x) <= 1 && Math.abs(seen.y) <= 1 && Math.abs(seen.z) < 1) assert.ok(way + ROUGH < poseAt(END).wave, `${piece.name}: Bei ${p.toArray().map((v) => v.toFixed(1)).join("/")} bleibt Papier stehen`);
  }
});

/** Lio und Kolben auf ihren Plätzen, Größe aus world3d/figuren */
const frame = createRoomFrame(world.frame), kolben = content.rooms.get("foyer")!.def.characters!.find((c) => c.character === "kolben")!;
const people = [{ x: spawn.x, y: spawn.y, height: 1.7 }, { x: kolben.x, y: kolben.y, height: 1.6 }].map((p) => ({ at: frame.toWorld([p.x, p.y]).toArray() as unknown as V3, height: p.height, crown: 60, mirror: false }));

test("FA-E-37: Figuren werden erst echt, wenn hinter ihnen kein Papier mehr steht", () => {
  const camera = cameraAt(ALIVE), late = pieces.filter((p) => ["wall", "floor", "pillarLeft", "pillarRight"].includes(p.name)).flatMap((p) => place(p, ALIVE).filter((q) => wayTo(q) + ROUGH > poseAt(ALIVE).wave && q.clone().applyMatrix4(camera.matrixWorldInverse).z < 0).map((q) => q.project(camera)));
  for (const p of people) {
    const [a, , c] = standing(p, poseAt(ALIVE), lookAt(ALIVE, home).position).map((q) => new Vector3(...q).project(camera)) as [Vector3, Vector3, Vector3];
    // Was näher an der Kamera liegt, ist die Wand hinter ihr und wird nicht gezeichnet.
    const behind = late.filter((q) => q.z > a.z && q.x > Math.min(a.x, c.x) && q.x < Math.max(a.x, c.x) && q.y > Math.min(a.y, c.y) && q.y < Math.max(a.y, c.y));
    assert.equal(behind.length, 0, `${behind.length} Punkte Papier hinter der Figur bei ${p.at.map((v) => v.toFixed(1))}`);
  }
});

test("FA-E-37: Papierfiguren stehen aufrecht, bevor die Welle losläuft, und sind am Ende fort", () => {
  for (const p of people) {
    const rows = standing(p, poseAt(6.95), lookAt(6.95, home).position);
    assert.ok(Math.abs(rows[2]![1] - rows[1]![1] - (p.height * 800) / (797 - p.crown)) < 0.02, "steht nicht aufrecht");
  }
  assert.equal(poseAt(5.2).people, 0);
  assert.equal(poseAt(END).alive, 1);
});
