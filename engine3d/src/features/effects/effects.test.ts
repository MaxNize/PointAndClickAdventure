import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Material, type BufferAttribute } from "three/webgpu";
import { createFlywheel } from "../../world/flywheel.ts";
import { surge } from "./flame.ts";
import { flightLegs, positionAt, velocityAt, type Leg } from "./ballistics.ts";
import { birthTimes, createRandom, crossings } from "./emission.ts";
import { createPool } from "./pool.ts";
import { pureness } from "./steam.ts";

const AIR = { lift: -9.81, drag: 1.1 };

test("FA-E-36: Dampf dämpft nur fast einfarbiges Licht wie die Warnlampe, Sonne, Glut und Birne bleiben", () => {
  assert.equal(pureness(new Color("#ff4628")), 1);
  for (const hex of ["#ffb468", "#ff9a5c", "#ff8458", "#ffbf7e", "#ffffff", "#000000"]) assert.equal(pureness(new Color(hex)), 0, hex);
});

test("FA-E-36: Geburten hängen nicht von der Bildrate ab", () => {
  const whole = birthTimes(14, 0.3, 2.3), parts: number[] = [];
  for (let i = 0, t = 0.3; i < 137; i++) { const to = i === 136 ? 2.3 : t + 2 / 137; parts.push(...birthTimes(14, t, to)); t = to; }
  assert.deepEqual(parts, whole);
  assert.equal(whole.length, 28);
  assert.deepEqual(birthTimes(0, 0, 9), []);
});

test("FA-E-36: Stoß trifft die Stelle der Phase auf 1 ms, auch im Anlauf und bei großen Schritten", () => {
  const wheel = createFlywheel(37.5, 2.4, 3);
  wheel.set(true, 0);
  for (const step of [1 / 60, 0.1, 0.35]) {
    const hits: number[] = [];
    for (let t = 0; t < 12; t += step) hits.push(...crossings(wheel.turns(t), wheel.turns(t + step), 0.28, t, t + step));
    assert.equal(hits.length, Math.floor(wheel.turns(12.01) - 0.28) + 1);
    // In voller Fahrt ist die Rechnung innerhalb eines Bildes exakt, im Anlauf nähert sie an.
    hits.forEach((t, n) => assert.ok(Math.abs(wheel.turns(t) - (n + 0.28)) < (t > 2.4 + step ? 1e-6 : 0.01), `Stoß ${n} bei ${t}`));
  }
  assert.deepEqual(crossings(3.1, 3.1, 0.1, 0, 1), []);
});

test("FA-E-36: Flugbahn ist die Lösung mit Schwerkraft und Luftwiderstand", () => {
  const leg: Leg = { t: 0, p: [0, 1, 0], v: [2, 3, -1] };
  let p = [...leg.p], v = [...leg.v];
  const h = 1e-4;
  for (let i = 0; i < 8000; i++) { v = [v[0]! - AIR.drag * v[0]! * h, v[1]! + (AIR.lift - AIR.drag * v[1]!) * h, v[2]! - AIR.drag * v[2]! * h]; p = p.map((c, k) => c + v[k]! * h); }
  positionAt(leg, 0.8, AIR).forEach((c, k) => assert.ok(Math.abs(c - p[k]!) < 1e-3));
  velocityAt(leg, 0.8, AIR).forEach((c, k) => assert.ok(Math.abs(c - v[k]!) < 1e-3));
});

test("FA-E-36: Funken prallen von Tisch und Boden ab, nie hindurch und nie mit mehr Energie", () => {
  const random = createRandom(7), table = { y: 0.7, x: [-0.3, 0.3], z: [-0.3, 0.3] } as const, floor = { y: 0 };
  let onTable = 0, onFloor = 0;
  for (let n = 0; n < 200; n++) {
    const a = random() * 6.28, s = 0.5 + random() * 3, start: Leg = { t: 1, p: [0, 0.72, 0], v: [Math.cos(a) * s, random() * 3, Math.sin(a) * s] };
    const legs = flightLegs(start, 3, AIR, [table, floor], { up: 0.45, along: 0.7, max: 4 }, random);
    legs.forEach((leg, i) => {
      const end = legs[i + 1]?.t ?? (legs.length <= 4 ? 3 : leg.t);
      for (let t = leg.t; t < end; t += 0.01) assert.ok(positionAt(leg, t - leg.t, AIR)[1] > -1e-3, "unter dem Boden");
      if (i === 0) return;
      const before = velocityAt(legs[i - 1]!, leg.t - legs[i - 1]!.t, AIR);
      assert.ok(Math.hypot(...leg.v) <= Math.hypot(...before) + 1e-9, "Aufprall gibt Energie");
      const joined = positionAt(legs[i - 1]!, leg.t - legs[i - 1]!.t, AIR);
      joined.forEach((c, k) => assert.ok(Math.abs(c - leg.p[k]!) < 2e-3, "Sprung am Aufprall"));
      if (Math.abs(leg.p[1] - 0.7) < 0.01) onTable++; else if (leg.p[1] < 0.01) onFloor++; else assert.fail(`Aufprall in der Luft bei ${leg.p[1]}`);
    });
  }
  assert.ok(onTable > 20 && onFloor > 100, `${onTable} auf dem Tisch, ${onFloor} auf dem Boden`);
});

test("FA-E-36: ein Aufprall lenkt nur das Teilchen um, zu dem er gehört", () => {
  const pool = createPool(2, new Material()), x = (slot: number) => (pool.mesh.geometry.getAttribute("aLeg") as BufferAttribute).getX(slot);
  const at = (p: number, birth: number) => ({ t: birth, birth, p: [p, 0, 0] as [number, number, number], v: [0, 0, 0] as [number, number, number], life: 1, size: 1, seed: 0 });
  pool.spawn(at(1, 0), [{ t: 0.5, p: [11, 0, 0], v: [0, 0, 0] }]);
  pool.spawn(at(2, 0), [{ t: 0.5, p: [12, 0, 0], v: [0, 0, 0] }]);
  // Der Raum war weg, inzwischen gehört Platz 0 einem neuen Funken.
  pool.spawn(at(3, 9), [{ t: 9.5, p: [13, 0, 0], v: [0, 0, 0] }]);
  pool.update(9.1);
  assert.deepEqual([x(0), x(1)], [3, 12]);
  pool.update(9.6);
  assert.equal(x(0), 13);
});

test("FA-E-36: Feuer: schlägt beim Anfachen hoch und kommt danach zur Ruhe, wer später kommt, sieht es ruhig", () => {
  assert.ok(surge(0) > 1.4 && surge(4) > 1.4);
  assert.equal(surge(8), 1);
  assert.equal(surge(Infinity), 1);
});
