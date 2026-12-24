// Anbau eines Raums (world3d, `annex`) an einem erfundenen, gedrehten Raum: Prüfungen, Ansicht am Ort und Folgekamera.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { createFollowCamera, LIMITS, REST_SEC } from "../features/director/follow.ts";
import { formatIssue } from "./issues.ts";
import { composeRooms } from "./room3d.ts";
import { createRoomFrame } from "./roomFrame.ts";
import type { Annex } from "./schema.ts";
import { standardView, viewAt } from "./standardView.ts";
import { goalAt, standardGoal, type CameraGoal } from "./viewCamera.ts";

const FILE = "world3d/saal/base.json";
/** 5 × 4,5 m groß, hinter der Rückwand ein Garten, hinter der rechten Wand ein Erker */
const GARDEN: Annex = { area: [[200, -1000], [900, -1000], [900, 0], [200, 0]], height: 5, opening: { from: [300, 0], to: [600, 0], h: [0.2, 2.2] }, camera: "im-garten", yaw: 12 };
const BAY: Annex = { area: [[1000, 200], [1800, 200], [1800, 700], [1000, 700]], height: 3, opening: { from: [1000, 300], to: [1000, 600], h: [0, 2] }, camera: "im-erker" };
const CAMERAS = {
  standard: { position: [2.5, 1.8, 7], target: [2.5, 1.2, 0], fov: 45, follow: { center: 2.5, deadZone: 0.5, factor: 0.5 } },
  "im-garten": { position: [3, 1.9, -4.5], target: [2.4, 1.5, -1], fov: 40, follow: { center: 2.5, deadZone: 0, factor: 0, ahead: { from: -1, factor: 1, target: true } } },
  "im-erker": { position: [8.5, 1.8, 2.2], target: [5, 1.2, 2.2], fov: 40 },
};
const json = (annex: Record<string, unknown> = { garten: GARDEN, erker: BAY }, cameras: Record<string, unknown> = CAMERAS) => ({
  schemaVersion: 1, id: "saal", frame: { position: [3, 0, -2], rotationY: 152, height: 4, outline: [[0, 0], [1000, 0], [1000, 900], [0, 900]] },
  assets: [{ id: "saal-huelle" }], cameras, annex,
});
const errors = (...args: Parameters<typeof json>) => composeRooms({ [FILE]: json(...args) }).issues.map(formatIssue);
const near = (a: CameraGoal, b: CameraGoal) => Math.max(a.position.distanceTo(b.position), a.target.distanceTo(b.target));

const world = composeRooms({ [FILE]: json() }).rooms.get("saal")!.room, frame = createRoomFrame(world.frame);
const room = { frame, view: standardView(world), world };

test("FA-E-31: Anbau: Rückwand und Seitenwand sind erlaubt, negatives „ahead.from“ nur in seiner Ansicht", () => {
  assert.deepEqual(errors(), []);
  assert.deepEqual(errors({ erker: BAY }), [`${FILE} › cameras.im-garten.follow.ahead.from: erwartet mehr als 0, gefunden -1. Negativ geht nur in der Ansicht eines Anbaus (room3d.invalid)`]);
});

test("FA-E-31: Anbau: eine Fläche im Raum oder über einem anderen Anbau fällt auf", () => {
  assert.deepEqual(errors({ garten: { ...GARDEN, area: [[200, -1000], [900, -1000], [900, 90], [200, 90]] } }), [
    `${FILE} › annex.garten.area: überlappt den Raum, erwartet eine Fläche ganz außerhalb von „frame.outline“ (room3d.annex-area)`,
    `${FILE} › annex.garten.opening: liegt nicht am Rand von „area“, dort käme niemand hindurch (room3d.annex-opening)`,
  ]);
  assert.deepEqual(errors({ garten: GARDEN, hof: GARDEN }), [`${FILE} › annex.hof.area: überlappt den Anbau „garten“ (room3d.annex-area)`]);
  assert.deepEqual(errors({ garten: { ...GARDEN, area: [[200, -1000], [500, -300], [900, -1000], [900, 0], [200, 0]] } }), [`${FILE} › annex.garten.area: die Fläche muss konvex sein (room3d.invalid)`]);
});

test("FA-E-31: Anbau: die Öffnung liegt auf einer Wand, am Rand der Fläche und unter der Decke", () => {
  const opening = (change: Partial<Annex["opening"]>) => errors({ garten: { ...GARDEN, opening: { ...GARDEN.opening, ...change } } });
  const wall = [`${FILE} › annex.garten.opening: „from“ und „to“ sind zwei Punkte auf derselben Wand von „frame.outline“ (room3d.annex-opening)`];
  assert.deepEqual(opening({ to: [600, 40] }), wall);
  assert.deepEqual(opening({ to: [300, 0] }), wall);
  assert.deepEqual(opening({ from: [100, 0] }), [`${FILE} › annex.garten.opening: liegt nicht am Rand von „area“, dort käme niemand hindurch (room3d.annex-opening)`]);
  assert.deepEqual(opening({ h: [0.2, 4.5] }), [`${FILE} › annex.garten.opening.h: erwartet [unten, oben] in Metern zwischen 0 und 4, gefunden [0.2, 4.5] (room3d.annex-opening)`]);
});

test("FA-E-31: Anbau: die Ansicht gibt es, sie ist eine eigene und steht darin", () => {
  const camera = (name: string, position?: number[]) => errors({ garten: { ...GARDEN, camera: name } }, { ...CAMERAS, "im-garten": { ...CAMERAS["im-garten"], ...(position && { position }), follow: undefined } });
  assert.deepEqual(camera("im-garte"), [`${FILE} › annex.garten.camera: „im-garte“ steht nicht unter „cameras“. Meintest du „im-garten“? (room3d.annex-camera)`]);
  assert.deepEqual(camera("standard"), [`${FILE} › annex.garten.camera: „standard“ ist die Ansicht des Raums, der Anbau braucht eine eigene (room3d.annex-camera)`]);
  assert.deepEqual(camera("im-garten", [3, 1.9, 4]), [`${FILE} › annex.garten.camera: die Kamera „im-garten“ steht außerhalb von „area“, zwischen ihr und Lio läge die Wand (room3d.annex-camera)`]);
});

test("FA-E-31: viewAt und goalAt: der Ort entscheidet, mit „target“ fährt der Blickpunkt mit in die Tiefe", () => {
  assert.deepEqual(viewAt(world, [500, 400]), room.view);
  assert.deepEqual(viewAt(world, [500, -200]).position, CAMERAS["im-garten"].position);
  assert.deepEqual(viewAt(world, [1200, 400]).position, CAMERAS["im-erker"].position);
  assert.ok(near(goalAt(frame, world, [500, 400]), standardGoal(frame, room.view, [500, 400])) < 1e-9);
  // 1 m hinter `from`: Auge und Blickpunkt rücken beide 1 m nach hinten, davor ruhen sie.
  const local = (g: CameraGoal) => [g.position, g.target].map((v) => frame.toPlan(v)[1] * 0.005);
  for (const [got, want] of [[goalAt(frame, world, [500, -100]), [-4.5, -1]], [goalAt(frame, world, [500, -400]), [-5.5, -2]]] as const)
    local(got).forEach((z, i) => assert.ok(Math.abs(z - want[i]!) < 1e-9, `${z} statt ${want[i]}`));
});

test("FA-E-31: Folgekamera: Laden im Anbau steht sofort innen, beim Durchgehen schneidet sie in beide Richtungen", () => {
  const follow = createFollowCamera(), at = (y: number, dt = 1 / 60) => follow.update(dt, room, frame.toWorld([500, y]));
  const home = (y: number) => goalAt(frame, world, [500, y]);
  assert.ok(near(at(-300, 0), home(-300)) < 1e-9, "Laden");
  assert.ok(near(at(-10), home(-10)) > 0.1, "innen gleitet sie");
  assert.ok(near(at(10), home(10)) < 1e-9, "hinaus");
  assert.ok(near(at(-10), home(-10)) < 1e-9, "hinein");
  // Ohne den Raum aus world3d gilt überall die Standardansicht, wie bisher.
  assert.ok(near(createFollowCamera().update(0, { frame, view: room.view }, frame.toWorld([500, -300])), standardGoal(frame, room.view, [500, -300])) < 1e-9);
});

test("FA-E-31: Folgekamera: im Anbau gilt dessen Drehgrenze, draußen wieder die übliche", () => {
  const follow = createFollowCamera(), stay = (y: number, sec: number) => { for (let t = 0; t < sec; t += 1 / 60) follow.update(1 / 60, room, frame.toWorld([500, y])); };
  const most = (y: number) => { stay(y, 0.1); follow.steer({ yaw: 90 }); stay(y, 2); return follow.turn.yaw; };
  assert.equal(most(100), LIMITS.yaw);
  follow.update(1 / 60, room, new Vector3().copy(frame.toWorld([500, -100])));
  assert.equal(follow.turn.yaw, 12, "beim Hineingehen sofort begrenzt");
  assert.equal(most(-100), 12);
  assert.equal(most(100), LIMITS.yaw);
  stay(100, REST_SEC + 3);
  assert.equal(follow.turn.yaw, 0);
});
