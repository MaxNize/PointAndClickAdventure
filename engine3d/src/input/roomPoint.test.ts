import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Mesh, PerspectiveCamera, Ray, Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { TARGET_LAYER } from "../world/greyAsset.ts";
import { createRoomFrame } from "../world/roomFrame.ts";
import type { Annexes } from "../world/roomShape.ts";
import { standardView } from "../world/standardView.ts";
import { standardGoal } from "../world/viewCamera.ts";
import { worlds } from "../world/testWorld.ts";
import { createPick } from "./pick.ts";
import { reachable, roomPoint } from "./roomPoint.ts";

for (const [id, world] of worlds) {
  const frame = createRoomFrame(world.frame), eye = standardGoal(frame, standardView(world)).position, { height } = world.frame;
  const hit = (p: Vector3) => roomPoint(new Ray(eye, p.clone().sub(eye).normalize()), frame, height)?.point.map((v) => Math.round(v) || 0);
  test(`FA-E-38: ${id}: Boden trifft genau, Wände fallen auf den Boden davor`, () => {
    assert.deepEqual(hit(frame.toWorld([700, 800])), [700, 800]);
    const { outline } = world.frame, [ex, ey] = frame.toPlan(eye);
    let seen = 0;
    outline!.forEach((a, i) => {
      const b = outline![(i + 1) % outline!.length]!, middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], e = frame.edges[i]!;
      if (e.nx * ex + e.ny * ey >= e.d) return; // offene Seite zur Kamera
      seen++;
      const got = hit(frame.toWorld(middle, frame.floorAt(middle) + 1.2))!;
      assert.ok(Math.hypot(got[0]! - middle[0], got[1]! - middle[1]) < 2, `Wand bei ${middle}: getroffen ${got}`);
    });
    assert.ok(seen >= 3);
  });
  test(`FA-E-38: ${id}: am Raum vorbei zählt die Verlängerung des Bodens, darüber hinweg nichts`, () => {
    const front = Math.max(...world.frame.outline!.map((p) => p[1])) + 60;
    assert.equal(hit(frame.toWorld([960, front], 0))?.[1], front);
    const outside = new Vector3(eye.x, 40, eye.z).add(frame.toWorld([0, 0]).sub(frame.toWorld([0, 1])).multiplyScalar(500));
    assert.equal(hit(outside), undefined);
  });
}

test("FA-E-38: schräger Raum mit Podest: Klick auf Podest, Kante, Schrägwand und Decke", () => {
  const frame = createRoomFrame({ position: [6, 0, -2], rotationY: 86, height: 4, outline: [[200, 0], [800, 0], [1000, 800], [0, 800]], floor: [{ area: [[200, 0], [800, 0], [800, 300], [200, 300]], h: 0.9 }] });
  const eye = frame.toWorld([500, 1800], 2.5), hit = (p: Vector3) => roomPoint(new Ray(eye, p.clone().sub(eye).normalize()), frame, 4)!;
  const close = (p: Vector3, want: [number, number], y: number) => {
    const { point, world } = hit(p);
    assert.ok(Math.hypot(point[0] - want[0], point[1] - want[1]) < 0.5 && Math.abs(world.y - y) < 0.01, `${point} auf ${world.y}, erwartet ${want} auf ${y}`);
  };
  close(frame.toWorld([400, 200], 0.9), [400, 200], 0.9);
  close(frame.toWorld([400, 300], 0.5), [400, 300], 0.5); // Vorderkante des Podests
  close(frame.toWorld([600, 600], 0), [600, 600], 0);
  close(frame.toWorld([900, 400], 1.5), [900, 400], 1.5); // rechte Schrägwand
  close(frame.toWorld([500, 100], 4), [500, 100], 4); // Decke
});

/** 5 × 4,5 m, gedreht. Hinter der Rückwand ein Anbau mit Boden auf 0,2 m, die Öffnung reicht von x 300 bis 600 und 0,2 bis 2,2 m. */
const HALL = createRoomFrame({ position: [3, 0, -2], rotationY: 152, height: 4, outline: [[0, 0], [1000, 0], [1000, 900], [0, 900]], floor: [{ area: [[200, -1000], [900, -1000], [900, 0], [200, 0]], h: 0.2 }] });
const ANNEX: Annexes = { garten: { area: [[200, -1000], [900, -1000], [900, 0], [200, 0]], height: 5, opening: { from: [300, 0], to: [600, 0], h: [0.2, 2.2] }, camera: "im-garten" } };
const OUTSIDE = HALL.toWorld([450, 1400], 1.8), INSIDE = HALL.toWorld([450, -800], 1.8);

/** Trifft der Strahl vom Auge durch `through` (Grundriss und Höhe) genau `want`? */
function lands(eye: Vector3, through: [Point, number], want: [Point, number], annex: Annexes = ANNEX) {
  const { point, world } = roomPoint(new Ray(eye, HALL.toWorld(...through).sub(eye).normalize()), HALL, 4, annex)!;
  assert.ok(Math.hypot(point[0] - want[0][0], point[1] - want[0][1]) < 1 && Math.abs(world.y - want[1]) < 0.01, `${point} auf ${world.y}, erwartet ${want}`);
}

test("FA-E-38: Anbau: durch die Öffnung trifft der Klick den Weg dahinter, daneben und darüber die Wand", () => {
  lands(OUTSIDE, [[450, -300], 0.2], [[450, -300], 0.2]);
  lands(OUTSIDE, [[500, -1000], 1.5], [[500, -1000], 1.5]); // hinterer Rand
  lands(OUTSIDE, [[700, 0], 1.5], [[700, 0], 1.5]);
  lands(OUTSIDE, [[450, 0], 2.6], [[450, 0], 2.6]);
  lands(OUTSIDE, [[450, 0], 0.1], [[450, 0], 0.1]); // Schwelle unter der Öffnung
  lands(OUTSIDE, [[500, 300], 0], [[500, 300], 0]);
});

test("FA-E-38: Anbau: von innen trifft der Klick den eigenen Boden, den Saal nur durch die Öffnung", () => {
  lands(INSIDE, [[450, -300], 0.2], [[450, -300], 0.2]);
  lands(INSIDE, [[450, 0], 0.8], [[450, 640], 0]);
  lands(INSIDE, [[800, 0], 1.5], [[800, 0], 1.5]); // Rückseite der Wand
  lands(INSIDE, [[450, 0], 3], [[450, 0], 3]);
});

test("FA-E-38: Anbau: ohne die Angabe bleibt die Wand eine Wand", () => {
  lands(OUTSIDE, [[450, 0], 1.5], [[450, 0], 1.5], {});
  for (const through of [[450, -300], [700, 400], [100, 0]] as Point[]) {
    const ray = new Ray(OUTSIDE, HALL.toWorld(through, 0).sub(OUTSIDE).normalize());
    assert.deepEqual(roomPoint(ray, HALL, 4, {}), roomPoint(ray, HALL, 4));
  }
});

test("FA-E-38: Anbau: Ziele hinter der Wand sind nur durch die Öffnung erreichbar, in beide Richtungen", () => {
  const see = (a: Vector3, p: Point, h: number, annex: Annexes = ANNEX) => reachable(a, HALL.toWorld(p, h), HALL, annex);
  assert.ok(see(OUTSIDE, [450, -300], 1) && see(OUTSIDE, [900, 200], 1) && see(INSIDE, [450, 500], 1) && see(INSIDE, [250, -100], 1));
  assert.ok(!see(OUTSIDE, [800, -100], 1) && !see(OUTSIDE, [450, -100], 3) && !see(INSIDE, [950, 100], 1) && !see(INSIDE, [450, 50], 3));
  assert.ok(see(OUTSIDE, [800, -100], 1, {}));
});

test("FA-E-38: Anbau: ein Klickkörper hinter der Wand öffnet nichts, einer hinter der Öffnung schon", () => {
  const camera = new PerspectiveCamera(60, 1), box = (target: string, p: Point, h: number) => {
    const mesh = new Mesh(new BoxGeometry(0.3, 0.3, 0.3));
    mesh.position.copy(HALL.toWorld(p, h));
    mesh.layers.set(TARGET_LAYER);
    mesh.userData.target = target;
    return mesh;
  };
  const pickAt = (eye: Vector3, p: Point, h: number, hotspots: Mesh[]) => {
    camera.position.copy(eye);
    camera.lookAt(HALL.toWorld(p, h));
    camera.updateMatrixWorld();
    return createPick({ camera, rect: () => ({ left: 0, top: 0, width: 100, height: 100 }), room: () => ({ frame: HALL, height: 4, annex: ANNEX }), actors: () => [], hotspots: () => hotspots })(50, 50)?.target;
  };
  assert.equal(pickAt(OUTSIDE, [800, -100], 1, [box("wanderer", [800, -100], 1)]), undefined);
  assert.equal(pickAt(OUTSIDE, [450, -300], 1, [box("wanderer", [450, -300], 1)]), "wanderer");
  // Von innen auf die Mauer: Dahinter steht im Saal die Tür.
  assert.equal(pickAt(INSIDE, [850, 100], 1, [box("tuer", [850, 100], 1)]), undefined);
  assert.equal(pickAt(INSIDE, [450, 100], 1, [box("tuer", [450, 100], 1)]), "tuer");
});
