// Das Gefährt auf seinen Beinen: Maße der GLB passen zum Laufwerk, und in keinem Augenblick von Reise, Halt und Knien
// schneidet ein Bein den Bauch, den Boden oder ein anderes Bein.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { jointsOf, type LegAngles } from "../../src/world/walk/leg.ts";
import { createWalker, type WalkerSpec } from "../../src/world/walk/walker.ts";
import { walker, WALKER_DEFAULTS } from "../../src/world/walkerSchema.ts";
import data from "./laufwerk.json" with { type: "json" };
import { belly, halfWidth, HALF, LEG, LEGS, PIVOT, RAIL, STRUTS, type LegName } from "./masse.ts";

const DEF = walker.parse(data), NAMES = Object.keys(DEF.legs).map((n) => n.slice("gefaehrt-".length) as LegName);
const SPEC: WalkerSpec = { ...WALKER_DEFAULTS, ...DEF, path: [[-16, 0], [0, 0]], height: PIVOT, legs: NAMES.map((n) => LEGS[n]), swings: [] };
const BUMPS = (x: number, z: number) => 0.06 * Math.sin(x * 0.7) + 0.03 * Math.sin(z * 1.3 + x * 0.4);
type V3 = readonly [number, number, number];

function each(ground: (x: number, z: number) => number, check: (legs: ReturnType<typeof jointsOf>[], w: ReturnType<typeof createWalker>) => void) {
  const w = createWalker(SPEC, ground);
  w.kneel(true);
  while (w.time < w.arrival + 4) { w.update(1 / 60); check(w.legs.map((l, i) => jointsOf(SPEC.legs[i]!, l, l.shorter)), w); }
}
const mix = (a: V3, b: V3, t: number): V3 => [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * t) as unknown as V3;
/** Liegt ein Punkt (im Bezug des Körpers) im Rumpf? Unter der Bordkante eine halbe Schüssel. */
const inHull = ([x, y, z]: V3, room: number) => {
  const high = y + PIVOT, half = halfWidth(z);
  if (Math.abs(z) > HALF || half < 0.05 || high > RAIL) return false;
  return (Math.abs(x) / (half + room)) ** 2.4 + ((RAIL - high) / (RAIL - belly(z) + room)) ** 2.4 < 1;
};

test("FA-E-32: Die Phasen in laufwerk.json sind die, für die das Gefährt gebaut ist", () => {
  assert.deepEqual(DEF.legs, Object.fromEntries(Object.entries(LEGS).map(([n, l]) => [`gefaehrt-${n}`, l.phase])));
  assert.equal(DEF.give, LEG.give);
});

test("FA-E-32: Beine schneiden weder Bauch noch Boden, auch über Buckel und beim Hinknien", () => {
  for (const ground of [() => 0, BUMPS]) each(ground, (legs, w) => legs.forEach(({ root, knee, ankle }, i) => {
    const at = `Bein ${NAMES[i]} bei ${w.time.toFixed(2)} s`;
    assert.ok(w.legs[i]!.miss < 1e-3, `${at} reicht nicht`);
    for (let t = 0; t <= 1; t += 0.1) {
      if (t > 0.25) assert.ok(!inHull(mix(root, knee, t), 0.03), `${at}: Schenkel im Bauch`);
      const p = mix(knee, ankle, t), world = new Vector3(...p).applyQuaternion(w.body.turn).add(w.body.at);
      assert.ok(!inHull(p, 0.05), `${at}: Schiene im Bauch`);
      assert.ok(world.y - ground(world.x, world.z) > 0.06, `${at}: Schiene im Boden`);
    }
  }));
});

test("FA-E-32: Kein Bein kommt einem anderen näher als 5 cm", () => {
  const gap = (a: ReturnType<typeof jointsOf>, b: ReturnType<typeof jointsOf>) => {
    let least = Infinity;
    for (let s = 0; s <= 1; s += 0.1) for (let t = 0; t <= 1; t += 0.1) { const [p, q] = [mix(a.knee, a.ankle, s), mix(b.knee, b.ankle, t)]; least = Math.min(least, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); }
    return least;
  };
  each(() => 0, (legs, w) => { for (const [a, b] of [[0, 1], [1, 2], [3, 4], [4, 5]] as const) assert.ok(gap(legs[a]!, legs[b]!) > 0.05 + 0.1, `${NAMES[a]} und ${NAMES[b]} bei ${w.time.toFixed(2)} s: ${gap(legs[a]!, legs[b]!)}`); });
});

/** Abstand der beiden Augen eines Zylinders */
function strutLength(n: 0 | 1, { thigh, shin }: LegAngles): number {
  const s = STRUTS[n], turn = ([x, y]: readonly [number, number], a: number, [ox, oy]: readonly [number, number]) => [ox + x * Math.cos(a) - y * Math.sin(a), oy + x * Math.sin(a) + y * Math.cos(a)] as const;
  const [a, b] = n === 0 ? [s.tube, turn(s.rod, thigh, [LEG.arm, 0])] : [s.tube, turn(s.rod, shin, [LEG.thigh, 0])];
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}
test("FA-E-32: Kolbenstangen stecken immer im Zylinder und stoßen nie durch seinen Boden", () => {
  const range = [[Infinity, 0], [Infinity, 0]];
  each(BUMPS, (_, w) => { for (const l of w.legs) for (const n of [0, 1] as const) { const d = strutLength(n, l); range[n] = [Math.min(range[n]![0]!, d), Math.max(range[n]![1]!, d)]; } });
  STRUTS.forEach((s, n) => {
    const [min, max] = range[n]!, told = `Zylinder ${n + 1}: ${min!.toFixed(3)} bis ${max!.toFixed(3)} m`;
    assert.ok(max! < s.tubeLong + s.rodLong - 0.01, `${told}, Stange zu kurz`);
    assert.ok(min! > Math.max(s.tubeLong, s.rodLong) + 0.005, `${told}, Stange zu lang`);
  });
});
