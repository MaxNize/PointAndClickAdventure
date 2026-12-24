import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import type { Room } from "@engine/core/schema/index.ts";
import { checkDoors } from "./doorChecks.ts";
import { DOOR_SIZE, doorBetween, overlapping } from "./doors.ts";
import { formatIssue } from "./issues.ts";
import { boxCorners, PLAN, planBox } from "./planWorld.ts";
import { composeRooms } from "./room3d.ts";
import { createRoomFrame } from "./roomFrame.ts";
import { content, worlds } from "./testWorld.ts";

const defs = new Map([...content.rooms].map(([id, r]) => [id, r.def]));
const pairs = [...worlds.values()].flatMap((room) => Object.keys(room.doors).map((h) => [room.id, defs.get(room.id)!.hotspots![h]!.exit!.room] as const));

test("FA-E-31: alle Türen der eingecheckten Räume passen aufeinander", () => assert.deepEqual(checkDoors(worlds, defs).map(formatIssue), []));

test("FA-E-31: jede Tür verbindet beide Räume und sieht aus beiden gleich aus", () => {
  for (const [a, b] of pairs) {
    const [there, back] = [doorBetween(worlds, a, b)!, doorBetween(worlds, b, a)!];
    assert.equal(there.asset, back.asset);
    assert.deepEqual([there.front, there.back, there.side], [back.front, back.back, back.side]);
    assert.ok(there.position.distanceTo(back.position) < 0.002 && there.into.distanceTo(back.into) < 0.002);
  }
});

test("FA-E-31: jeder Raum liegt samt Möbeln auf seiner Seite der Türwand", () => {
  for (const [a, b] of pairs) {
    const door = doorBetween(worlds, a, b)!;
    for (const id of [a, b]) {
      const frame = createRoomFrame(worlds.get(id)!.frame), depth = (p: Vector3) => p.clone().sub(door.position).dot(door.into);
      const outline = worlds.get(id)!.frame.outline!.map((p) => depth(frame.toWorld(p, 0)));
      if (id === door.front) { assert.ok(Math.max(...outline) < 0.03, `${id} ragt ${Math.max(...outline).toFixed(2)} m durch die Türwand`); continue; }
      const boxes = Object.entries(PLAN[id]!.objekte).filter(([n]) => !n.startsWith("tuerblatt")).flatMap(([, box]) => boxCorners(planBox(box)));
      const nearest = Math.min(...outline, ...boxes.map(([x, y, z]) => depth(frame.toWorld([x / 0.005, z / 0.005], y))));
      assert.ok(nearest > DOOR_SIZE.wall - 0.15, `${id} ist nur ${nearest.toFixed(2)} m hinter der Türwand`);
    }
  }
});

/** Runde Halle mit zwei Sälen: Tür „a“ nach hinten links, „b“ nach rechts, beide mit eigenem Winkel. */
function hall(change: (files: Record<string, { frame: { rotationY: number }; assets: { id: string }[]; doors: Record<string, { leaf: number; open?: boolean }> }>) => void = () => {}) {
  const room = (id: string, position: number[], rotationY: number, doors: Record<string, [asset: string, at: number[], turn: number]>) => ({
    schemaVersion: 1 as const, id, frame: { position, rotationY, height: 4, outline: [[0, 0], [800, 0], [800, 800], [0, 800]] },
    assets: Object.values(doors).map(([asset, at, turn]) => ({ id: asset, at, rotationY: turn })),
    doors: Object.fromEntries(Object.entries(doors).map(([h, [asset]]) => [h, { asset, leaf: 100 }])),
  });
  const files = {
    "world3d/halle/base.json": room("halle", [0, 0, 0], 0, { "zu-a": ["tuer-a", [200, 0], 0], "zu-b": ["tuer-b", [800, 400], -90] }),
    // Saal A: um 90° gedreht, Tür in seiner linken Wand (x = −80 liegt 40 cm davor). Saal B: um −90°, ebenso.
    "world3d/saal-a/base.json": room("saal-a", [-1, 0, -0.4], 90, { zurueck: ["tuer-a", [-80, 400], -90] }),
    "world3d/saal-b/base.json": room("saal-b", [4.4, 0, 0], 0, { zurueck: ["tuer-b", [-80, 400], -90] }),
  };
  change(files as never);
  const exits = (list: Record<string, string>) => ({ hotspots: Object.fromEntries(Object.entries(list).map(([h, to]) => [h, { exit: { room: to, spawn: "x" } }])) }) as unknown as Room;
  const rooms = new Map([...composeRooms(files).rooms].map(([id, r]) => [id, r.room]));
  return { rooms, issues: checkDoors(rooms, new Map([["halle", exits({ "zu-a": "saal-a", "zu-b": "saal-b" })], ["saal-a", exits({ zurueck: "halle" })], ["saal-b", exits({ zurueck: "halle" })]])).map(formatIssue) };
}

test("FA-E-31: zwei Säle zugleich sind ein Fehler, Halle und Saal nicht", () => {
  const { rooms, issues } = hall();
  assert.deepEqual(issues, []);
  assert.equal(overlapping(rooms, ["halle"]), undefined);
  assert.equal(overlapping(rooms, ["saal-b", "halle"]), undefined);
  assert.match(overlapping(rooms, ["saal-a", "saal-b"])!, /^stage\.rooms-overlap: „saal-a“, „saal-b“ zugleich sichtbar/);
  assert.ok(overlapping(rooms, ["halle", "saal-a", "saal-b"]));
  const door = doorBetween(rooms, "saal-a", "halle")!;
  assert.deepEqual([door.asset, door.front, door.back], ["tuer-a", "halle", "saal-a"]);
  assert.ok(door.position.distanceTo(new Vector3(1, 0, 0)) < 1e-9 && door.into.distanceTo(new Vector3(0, 0, -1)) < 1e-9);
});

test("FA-E-31: ein Raum um 1° verdreht, eine fehlende oder ungleiche Tür fallen auf", () => {
  const A = "world3d/saal-a/base.json", H = "world3d/halle/base.json";
  const turned = hall((f) => { f[A]!.frame.rotationY = 91; }).issues;
  assert.equal(turned.length, 2);
  assert.match(turned[1]!, /saal-a\/base\.json › doors\.zurueck: „tuer-a“ steht aus „halle“ gesehen [\d.]+ cm und 1\.0° daneben \(room3d\.door-offset\)$/);
  assert.match(hall((f) => { delete f[A]!.doors.zurueck; }).issues.join("\n"), /doors\.zurueck: Ausgang aus room\.json hat keine Tür[^]*|door-single/);
  assert.deepEqual(hall((f) => { f[H]!.assets.pop(); }).issues[0], `${H} › doors.zu-b: Asset „tuer-b“ steht nicht unter „assets“. Meintest du „tuer-a“? (room3d.ref-missing)`);
  assert.match(hall((f) => { f[A]!.doors.zurueck!.open = true; }).issues[0]!, /room3d\.door-mismatch/);
});

test("FA-E-31: Ausgang ohne Tür, Tür ohne Ausgang und Tür in nur einem Raum haben je einen eigenen Code", () => {
  const A = "world3d/saal-a/base.json", H = "world3d/halle/base.json";
  const gone = hall((f) => { delete f[A]!.doors.zurueck; }).issues;
  assert.match(gone[0]!, /halle\/base\.json › doors\.zu-a: .*\(room3d\.door-single\)$/);
  assert.match(gone[1]!, /saal-a\/base\.json › doors\.zurueck: .*\(room3d\.door-missing\)$/);
  assert.match(hall((f) => { f[H]!.doors.fenster = f[H]!.doors["zu-a"]!; }).issues[0]!, /doors\.fenster: ist in room\.json kein Ausgang.*\(room3d\.door-unknown\)$/);
});
