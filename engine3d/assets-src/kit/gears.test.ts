import assert from "node:assert/strict";
import test from "node:test";
import type { BufferGeometry } from "three";
import { Euler, Vector3 } from "three";
import { bevelGear, bevelOutline, bevelPair, gear, gearOutline, gearPair, screw, screwRadius, worm, wormPair, wormProfile, type BevelSpec, type ToothSpec } from "./gears.ts";
import { toManifold } from "./manifold.ts";
import { triangles, type V2, type V3 } from "./solid.ts";

const RAD = Math.PI / 180;
const spin = (p: readonly V2[], deg: number, [x, y]: V2 = [0, 0]): V2[] => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return p.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); };
/** Wie tief stecken die Ecken von `a` höchstens in `b`? 0 = nirgends. */
function depth(a: readonly V2[], b: readonly V2[]): number {
  let worst = 0;
  const sides = b.map((p, i) => [p, b[(i + 1) % b.length]] as const), range = [0, 1].map((k) => [Math.min(...b.map((p) => p[k])), Math.max(...b.map((p) => p[k]))]);
  for (const [x, y] of a) {
    if (x < range[0][0] || x > range[0][1] || y < range[1][0] || y > range[1][1]) continue;
    let inside = false;
    for (const [[ax, ay], [bx, by]] of sides) if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
    if (!inside) continue;
    worst = Math.max(worst, Math.min(...sides.map(([[ax, ay], [bx, by]]) => {
      const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(x - ax - t * dx, y - ay - t * dy);
    })));
  }
  return worst;
}
const overlap = (a: readonly V2[], b: readonly V2[]) => Math.max(depth(a, b), depth(b, a));
const STEPS = 24;

/** Dreht beide Räder über eine volle Teilung. Nirgends Überschneidung, und in jeder Lage klemmt schon wenig mehr Verdrehung. */
function meshes(a: V2[], b: V2[], module: number, teeth: [number, number], place: { at: V2; turn: number; ratio: number }, play: number) {
  for (let i = 0; i <= STEPS; i++) {
    const deg = ((i / STEPS) * 360) / teeth[0], A = spin(a, deg), at = (extra: number) => overlap(A, spin(b, place.turn + deg * place.ratio + extra, place.at));
    assert.ok(at(0) < 1e-3 * module, `Überschneidung ${(at(0) / module).toFixed(4)} Modul bei Schritt ${i}`);
    for (const side of [play, -play]) assert.ok(at(side) > 1e-3 * module, `kein Eingriff bei Schritt ${i}: ${side.toFixed(2)} Grad Luft`);
  }
}
/** Verdrehung von b, die das Flankenspiel aufbraucht, plus Sehnenfehler der Stützstellen. */
const playOf = (s: ToothSpec, teeth: number, extra = 0.05) => ((((s.backlash ?? 0.04) + extra) * s.module) / ((s.module * teeth) / 2)) / RAD;

test("FA-E-32: Stirnräder: über eine Zahnteilung immer im Eingriff, nie ineinander", () => {
  const pairs: [ToothSpec, ToothSpec, number, number][] = [
    [{ teeth: 12, module: 0.02, pressure: 25, flank: 6 }, { teeth: 10, module: 0.02, pressure: 25, flank: 6 }, 130.9, 0],
    [{ teeth: 12, module: 0.02, pressure: 25, height: 0.85, flank: 6 }, { teeth: 10, module: 0.02, pressure: 25, height: 0.85, flank: 6 }, -90, 5],
    [{ teeth: 32, module: 0.0369, shift: -0.064 }, { teeth: 16, module: 0.0369, shift: 0.064 }, 61.7, 7],
    [{ teeth: 60, module: 0.005 }, { teeth: 18, module: 0.005 }, -20, 3.3],
    [{ teeth: 14, module: 0.01, backlash: 0.1 }, { teeth: 41, module: 0.01, backlash: 0.1 }, 200, 0],
  ];
  for (const [a, b, angle, turn] of pairs) {
    const pair = gearPair(a, b, { angle, turn });
    assert.ok(pair.contact >= 1.05, `Überdeckung ${pair.contact}`);
    meshes(spin(gearOutline(a), turn), gearOutline(b), a.module, [a.teeth, b.teeth], pair, playOf(b, b.teeth));
  }
  // Nullräder stehen auf der Summe der Teilkreise, der Kesselraum rechnet damit (grundriss.md: 88,56 cm)
  const { distance, ratio } = gearPair(pairs[2][0], pairs[2][1]);
  assert.ok(Math.abs(distance - 0.8856) < 1e-6 && ratio === -2);
});

test("FA-E-32: Prüfung greift: falscher Versatz und falscher Abstand fallen auf", () => {
  const a: ToothSpec = { teeth: 20, module: 0.01 }, p = gearPair(a, a), run = (change: Partial<typeof p>) => () => meshes(gearOutline(a), gearOutline(a), 0.01, [20, 20], { ...p, ...change }, playOf(a, 20));
  run({})();
  assert.throws(run({ turn: p.turn + 9 }), /Überschneidung/);
  assert.throws(run({ at: [p.distance - 0.001, 0] }), /Überschneidung/);
  assert.throws(run({ at: [p.distance + 0.002, 0] }), /kein Eingriff/);
  assert.throws(run({ ratio: -1.1 }), /Überschneidung/);
});

test("FA-E-32: Kegelräder: Eingriff auf der Kugel, Drehsinn und Lage", () => {
  for (const [teeth, mate] of [[14, 14], [16, 32], [15, 20]]) {
    const a: BevelSpec = { teeth, mate, module: 0.01, flank: 6 }, { b, rotateA, rotateB, ratio } = bevelPair(a, { axisA: [0, 1, 0], axisB: [1, 0, 0] });
    assert.equal(ratio, -teeth / mate);
    const world = (s: BevelSpec, rotate: V3, deg: number) => bevelOutline(s).map(([t, p]) => new Vector3(Math.sin(t) * Math.cos(p + deg * RAD), Math.sin(t) * Math.sin(p + deg * RAD), Math.cos(t)).applyEuler(new Euler(rotate[0] * RAD, rotate[1] * RAD, rotate[2] * RAD)));
    /** Punkte auf der Kugel vom Pol des Rads aus gesehen, eben ausgebreitet. */
    const flat = (points: Vector3[], [px, py, pz]: V3): V2[] => points.map((v) => { const pole = new Vector3(px, py, pz), t = v.angleTo(pole), x = v.x * (1 - px), y = v.y * (1 - py), z = v.z * (1 - pz), [u, w] = px ? [y, z] : [z, x]; const l = Math.hypot(u, w); return [(t * u) / l, (t * w) / l]; });
    for (let i = 0; i <= STEPS; i++) {
      const deg = ((i / STEPS) * 360) / teeth, A = world(a, rotateA, deg), at = (extra: number) => { const B = world(b, rotateB, deg * ratio + extra); return Math.max(depth(flat(A, [1, 0, 0]), flat(B, [1, 0, 0])), depth(flat(B, [0, 1, 0]), flat(A, [0, 1, 0]))); };
      const m = 0.01 / (0.005 * Math.hypot(teeth, mate)), play = (0.09 * 360) / (Math.PI * mate);
      assert.ok(at(0) < 0.004 * m, `Überschneidung ${at(0) / m} Modul bei ${teeth}/${mate}, Schritt ${i}`);
      for (const side of [play, -play]) assert.ok(at(side) > 0.004 * m, `kein Eingriff bei Schritt ${i}`);
    }
  }
});

test("FA-E-32: Schnecke und Rad: im Raum über eine Teilung ohne Überschneidung, Übersetzung Gänge zu Zähnen", () => {
  for (const [starts, teeth] of [[1, 30], [2, 24], [3, 15]]) {
    const spec = { module: 0.004, radius: 0.016, length: 0.05, starts }, { wheel, distance, turn, ratio } = wormPair(spec, teeth), thread = wormProfile(spec), width = 0.014, outline = gearOutline({ ...wheel, flank: 6 });
    assert.equal(ratio, starts / teeth);
    const worst = (extra: number, deg: number) => {
      let most = 0;
      for (let k = -4; k <= 4; k++) {
        const z = (k / 8) * width, twist = (z * Math.tan(wheel.helix * RAD)) / ((0.004 * teeth) / 2) / RAD;
        for (const [x, y] of spin(outline, turn + deg * ratio + twist + extra)) {
          // Ort im Pivot der Schnecke: lokal Z = X, lokal X = −Z, lokal Y = Y
          const [u, v] = [-z, y - distance], r = Math.hypot(u, v);
          if (Math.abs(x) < 0.02 && r < thread.radius) most = Math.max(most, screwRadius(thread, Math.atan2(v, u) / RAD - deg, x) - r);
        }
      }
      return most;
    };
    for (let i = 0; i <= STEPS; i++) {
      const deg = ((i / STEPS) * 360) / starts;
      assert.ok(worst(0, deg) < 0.02 * 0.004, `Überschneidung ${(worst(0, deg) / 0.004).toFixed(3)} Modul bei ${starts}/${teeth}, Schritt ${i}`);
      for (const side of [1, -1]) assert.ok(worst((side * 0.35 * 360) / (Math.PI * teeth), deg) > 0.02 * 0.004, "kein Eingriff");
    }
  }
});

test("FA-E-32: Gewinde: in fester Mutter deckt es sich bei jeder Drehung mit sich selbst", () => {
  const s = { radius: 0.042, depth: 0.008, lead: 0.24, starts: 6, length: 0.7 };
  for (let i = 0; i < 50; i++) { const turn = -i * 11.3, deg = i * 23.7, z = 0.1 + i * 0.01; assert.ok(Math.abs(screwRadius(s, deg - turn, z - (s.lead * turn) / 360) - screwRadius(s, deg, z)) < 1e-9); }
});

test("FA-E-32: Körper: geschlossen, richtige Größe, sparsam", () => {
  const closed = (g: BufferGeometry) => { const b = toManifold(g), v = b.volume(); b.delete(); assert.ok(v > 0); return v; };
  const solid = gear({ teeth: 12, module: 0.02, width: 0.04, bore: 0.03, pressure: 25 });
  const ring = Math.PI * (0.12 ** 2 - 0.03 ** 2) * 0.04;
  assert.ok(Math.abs(closed(solid) - ring) < ring * 0.06);
  closed(gear({ teeth: 30, module: 0.004, width: 0.014, bore: 0.01, helix: 10 }));
  closed(screw({ radius: 0.042, depth: 0.008, lead: 0.24, starts: 6, length: 0.3 }));
  closed(worm({ module: 0.004, radius: 0.016, length: 0.05 }));
  const open = gear({ teeth: 32, module: 0.0369, width: 0.12, bore: 0.05, spokes: 6, shift: -0.064 });
  assert.ok(triangles(open) < 5000, `${triangles(open)} Dreiecke`);
  assert.ok(triangles(bevelGear({ teeth: 14, mate: 14, module: 0.01, bore: 0.03, face: 0.02 })) < 2000);
});

test("FA-E-32: Unmögliches wird gemeldet statt gebaut", () => {
  assert.throws(() => gearOutline({ teeth: 10, module: 0.01, shift: 0 }), /gear.undercut/);
  assert.throws(() => gearOutline({ teeth: 7, module: 0.01, shift: 1.2 }), /gear.pointed/);
  assert.throws(() => gearPair({ teeth: 20, module: 0.01 }, { teeth: 20, module: 0.012 }), /gear.mismatch/);
  assert.throws(() => gear({ teeth: 12, module: 0.01, width: 0.01, bore: 0.05 }), /gear.bore/);
  assert.throws(() => bevelPair({ teeth: 14, mate: 14, module: 0.01 }, { axisA: [0, 1, 0], axisB: [1, 1, 0] }), /gear.axes/);
});
