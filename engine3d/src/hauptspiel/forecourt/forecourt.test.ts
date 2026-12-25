// Vorplatz ohne Grafik: Was die Landschaft verraten darf und was nicht, dazu Streiflicht, Weg und Fußabdrücke.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera } from "three/webgpu";
import { CUTS, lookAt } from "../opening/ride.ts";
import { WALKER } from "../../world/walk/testWalker.ts";
import { createWalker } from "../../world/walk/walker.ts";
import { distance } from "./distance.ts";
import { createInk, DAMP, KINDS, plant, type Name } from "./foliage.ts";
import { clamp, CLEAR, heightAt, smooth, STONE, type V3 } from "./plan.ts";
import { addDome, BRIGHT, dice, field, raking } from "./soil/fields.ts";
import { LANE, stepsOf } from "./soil/prints.ts";
import { TRACKS, wayAt, WAY, wheel } from "./soil/yard.ts";
import { watchStone } from "./spires.ts";
import { besideTrail } from "./trail.ts";
import { LAMPS } from "./wayside.ts";

const RAD = Math.PI / 180;
/** Steigung des Blicks von der Kamera zu einem Punkt */
const slope = ([x, y, z]: V3, [ex, ey, ez]: V3) => (y - ey) / Math.hypot(x - ex, z - ez);
/** Kante des Kamms, in dieser Richtung gesehen */
const edge = (eye: V3, [x, , z]: V3) => Math.max(...Array.from({ length: 40 }, (_, i) => { const k = (eye[2] - (6 - i * 0.2)) / (eye[2] - z), at: V3 = [eye[0] + (x - eye[0]) * k, 0, 6 - i * 0.2]; return slope([at[0], heightAt(at[0], at[2]), at[2]], eye); }));

test("FA-E-40: Unter dem Zitat ragt außer dem Incendium nichts über die Linie", () => {
  // Alle Ecken der Ferne, dazu die Laternen am Weg. Je Richtung zählt nur die höchste.
  const all = distance().attributes.position!, corners = Array.from({ length: all.count }, (_, i): V3 => [all.getX(i), all.getY(i), all.getZ(i)]).concat(LAMPS);
  for (const cut of Object.values(CUTS)) for (const t of [0, cut.marks.ride / 2, cut.marks.ride]) {
    const { position, target, fov } = lookAt(cut, t), yaw = Math.atan2(target[0] - position[0], position[2] - target[2]) / RAD, wide = Math.atan(Math.tan((fov * RAD) / 2) * (16 / 9)) / RAD + 0.5, tops = new Map<number, readonly [number, V3]>();
    for (const p of corners) {
      const way = Math.atan2(p[0] - position[0], position[2] - p[2]) / RAD, rise = slope(p, position), part = Math.round(way * 20);
      if (Math.abs(way - yaw) < wide && rise > (tops.get(part)?.[0] ?? -Infinity)) tops.set(part, [rise, p]);
    }
    assert.ok(tops.size > 300, `${tops.size} Richtungen im Bild`);
    for (const [rise, p] of tops.values()) assert.ok(rise <= edge(position, p) + 1e-4, `${p.map((v) => v.toFixed(1))} bei ${t} s`);
  }
});

test("FA-E-40: Ein Baum bleibt unter seiner Höhe und zeigt jedes Blatt zum Platz", () => {
  for (const name of [...(Object.keys(KINDS) as Name[]), "kahl" as const]) for (const seed of [1, 2, 3, 4]) {
    const ink = createInk();
    plant(ink, dice(seed), name, [-40, -9, -120], 9, 0.25, 0.05, DAMP);
    const { position: p } = ink.done().attributes, at = (i: number) => [p!.getX(i), p!.getY(i), p!.getZ(i)] as const;
    assert.ok(p!.count > 150, `${name}: ${p!.count} Ecken`);
    for (let i = 0; i < p!.count; i += 3) {
      const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
      assert.ok(Math.max(a[1], b[1], c[1]) <= 0, `${name} (${seed}): ${Math.max(a[1], b[1], c[1]).toFixed(2)} m über der Höhe`);
      const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      assert.ok((uy * vz - uz * vy) * (-6 - a[0]) + (uz * vx - ux * vz) * (2 - a[1]) + (ux * vy - uy * vx) * (8 - a[2]) > -1e-2, `${name}: Blatt von hinten`);
    }
  }
});

test("FA-E-40: Wagenspuren wenden und biegen ab, statt gleichlaufend durchs Bild zu ziehen", () => {
  const turns = TRACKS.map(({ line }) => { const run = wheel(line, 0, 0.25).map(({ x, z }, i, all) => { const next = all[i + 1]; return next ? Math.atan2(next.z - z, next.x - x) / RAD : undefined; }).filter((a) => a !== undefined); return Math.max(...run) - Math.min(...run); });
  assert.ok(turns.filter((a) => a > 60).length >= 2, turns.map((a) => a.toFixed(0)).join(", "));
  for (const { line } of TRACKS) { const [left, right] = [wheel(line, -0.66, 0.25), wheel(line, 0.66, 0.25)]; for (const [i, { x, z }] of left.entries()) assert.ok(Math.abs(Math.hypot(right[i]!.x - x, right[i]!.z - z) - 1.32) < 0.07); }
});

test("FA-E-40: Das Incendium steckt ringsum im Boden", () => {
  for (let a = 0; a < 360; a += 10) assert.ok(heightAt(STONE.at[0] + 52 * Math.sin(a * RAD), STONE.at[2] + 52 * Math.cos(a * RAD)) > STONE.at[1] - 9);
});

test("FA-E-40: Der Weg führt lückenlos vom Platz bis zur Brücke, Laternen stehen daneben", () => {
  assert.equal(wayAt(4.6, 2.4), 1);
  for (const [x, z] of WAY) assert.ok(wayAt(x, z) > 0.95);
  for (const [x, , z] of LAMPS) assert.ok(wayAt(x, z) < 0.35, `Laterne bei ${x.toFixed(1)}, ${z.toFixed(1)}`);
});

test("FA-E-40: Jeder Schritt des Gefährts steht mit seiner Uhrzeit fest, danach steht es wieder, wo es war", () => {
  const cart = createWalker({ ...WALKER, path: [[-20, 1.2], [0, 1.2]] }, () => 0);
  cart.seek(2.5);
  const steps = stepsOf(cart);
  assert.ok(steps.length > 40);
  assert.ok(Math.abs(cart.time - 2.5) < 0.02);
  for (const [i, { z, at }] of steps.entries()) { assert.ok(z > LANE.z && z < LANE.z + LANE.depth); assert.ok(at > 0 && at <= cart.arrival + 0.2 && (i === 0 || at >= steps[i - 1]!.at)); }
});

test("FA-E-40: Streiflicht: ebener Boden 1, hinter einer Kuppe Schatten, davor heller", () => {
  const flat = field(40, 60, 0.01, false), ground = field(40, 60, 0.01, false);
  assert.ok(raking(flat, 0.002).every((v) => Math.abs(v - 1) < 1e-6));
  addDome(ground, 20, 20, 6, 0.03);
  const light = raking(ground, 0.002), at = (x: number, z: number) => light[z * 40 + x]!;
  assert.ok(at(20, 16) > 1.5 && at(20, 16) <= BRIGHT);
  assert.ok(at(21, 34) < 0.05);
  assert.ok(at(5, 34) > 0.99);
});

test("FA-E-40: Die Spitzen der Pilgerstadt fehlen unter dem Zitat und tauchen nie vor laufendem Bild auf", () => {
  for (const cut of Object.values(CUTS)) {
    const watch = watchStone(), camera = new PerspectiveCamera(30, 16 / 9, 0.1, 1200), inView = () => { const p = camera.position.clone().set(...STONE.at).project(camera); return Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1; };
    let before = false;
    for (let t = 0; t <= cut.marks.end; t += 1 / 30) {
      const { position, target, fov } = lookAt(cut, t);
      camera.position.set(...position); camera.lookAt(...target); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      const shown = watch.look(camera, Math.min(1, Math.max(0, (t - cut.marks.ember) / 3)));
      if (t < cut.marks.ember) assert.equal(shown, false, `Spitzen bei ${t.toFixed(1)} s`);
      if (shown && !before) assert.equal(inView(), false, `erscheinen bei ${t.toFixed(1)} s im Bild`);
      before = shown;
    }
    assert.equal(before, true, "Auf dem Platz stehen sie");
  }
});

test("FA-E-40: Abstand zur Fahrt: nah auf den Millimeter genau, ab CLEAR nur noch „weit weg“", () => {
  // Einfache Rechnung über dieselben Punkte wie in trail.ts: Je Schnitt 200 Orte der Kamera, in den ersten 5 s mit 9 m Zuschlag.
  const points = Object.values(CUTS).flatMap((cut) => Array.from({ length: 200 }, (_, i) => { const { ride, end } = cut.marks, t = ride + (i / 199) * (end - ride), { position: [x, , z] } = lookAt(cut, t); return { x, z, wide: t < ride + 5 ? 9 : 0 }; }));
  let near = 0;
  for (let x = -60; x < 30; x += 0.7) for (let z = -8; z < 12; z += 0.45) {
    const want = Math.min(CLEAR, ...points.map((p) => Math.hypot(p.x - x, p.z - z) - p.wide));
    if (want < CLEAR) near++;
    assert.ok(Math.abs(besideTrail(x, z) - want) < 1e-9, `${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  assert.ok(near > 100, `${near} Punkte nah an der Fahrt`);
});

test("FA-E-40: Der Weg ist Bit für Bit derselbe, auch wenn nur Strecken in Reichweite zählen", () => {
  // Einfache Rechnung über alle Strecken, danach die Breite an der nächsten Stelle
  const plain = (x: number, z: number): number => {
    let best = Infinity, along = 0, run = 0;
    for (let i = 1; i < WAY.length; i++) {
      const [ax, az] = WAY[i - 1]!, [bx, bz] = WAY[i]!, dx = bx - ax, dz = bz - az, long = Math.hypot(dx, dz), t = clamp(((x - ax) * dx + (z - az) * dz) / (long * long)), ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ez * ez);
      if (d < best) { best = d; along = run + long * t; }
      run += long;
    }
    const half = 1.25 - 0.55 * smooth(6, 40, along);
    return 1 - smooth(half * 0.55, half * 1.35, best);
  };
  let on = 0;
  for (let x = -6; x < 22; x += 0.13) for (let z = -170; z < 9; z += 0.37) {
    const want = plain(x, z);
    if (want > 0) on++;
    assert.equal(wayAt(x, z), want, `${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
  assert.ok(on > 2000, `${on} Punkte auf dem Weg`);
});
