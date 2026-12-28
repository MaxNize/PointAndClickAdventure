// Das Rad der Tore: Es rollt, ohne zu rutschen, deckt das Rund ganz oder gar nicht, und der Mond darin wächst stetig.
import assert from "node:assert/strict";
import test from "node:test";
import { Quaternion, type Interpolant } from "three";
import { createKit } from "../kit/index.ts";
import asset, { weightAt } from "./index.ts";
import { AXIS, BLIND, EYE, GATE, GUTTER } from "../tore-huelle/plan.ts";
import { HIT, openShare, rollAt, SPEED, teethAt, WHEEL } from "./roll.ts";

const [clip] = asset.clips!(undefined as never, undefined as never), track = (name: string) => { const t = clip!.tracks.find((k) => k.name === name); assert.ok(t, `Spur ${name} fehlt`); return (t as unknown as { createInterpolant(): Interpolant }).createInterpolant(); };
const STEPS = Array.from({ length: 169 }, (_, i) => (i * WHEEL.seconds) / 168);
/** Drehung um die Achse zum Betrachter, positiv gegen den Uhrzeigersinn */
const angle = (v: ArrayLike<number>) => { const q = new Quaternion().fromArray([...Array.from(v)]); return 2 * Math.atan2(q.z, q.w); };

test("FA-E-40: Das Rad der Tore rollt, ohne zu rutschen", () => {
  const at = track("rad.position"), turn = track("rad.quaternion");
  for (const t of STEPS) { const x = -at.evaluate(t)[0]!, a = angle(turn.evaluate(t)); assert.ok(Math.abs(a * WHEEL.r - x) < 0.005, `${t.toFixed(2)} s: ${x.toFixed(3)} m Weg, ${(a * WHEEL.r).toFixed(3)} m gedreht`); }
});

test("FA-E-34: Beim Backen ist das Gegengewicht winzig, sonst bliebe sein Schatten am Pfeiler stehen, im Spiel hat es seine Größe", async () => {
  const { kit } = createKit("tore-rad"), root = await asset.build(kit), size = track("gewicht.scale"), rope = track("seil.scale");
  for (const name of ["gewicht", "seil"]) assert.ok(root.getObjectByName(name)!.scale.x < 0.01, name);
  for (const t of [0, 4, WHEEL.seconds]) assert.deepEqual([...Array.from(size.evaluate(t)), rope.evaluate(t)[0]], [1, 1, 1, 1]);
  assert.ok(weightAt(0) - weightAt(WHEEL.seconds) > 3, "es sinkt nicht");
});

test("FA-E-40: Zu deckt das Rad das Rund ganz, offen gibt es das Rund ganz frei, von jedem Punkt der Fahrt aus", () => {
  for (let z = EYE[2]; z >= 15.5; z -= 0.5) for (const plane of [WHEEL.back, WHEEL.front]) {
    /** Halbmesser des Runds, auf die Ebene des Rads gesehen */
    const seen = (GATE.r * (z - plane)) / z, gap = rollAt(WHEEL.seconds) - WHEEL.r - seen;
    assert.ok(WHEEL.r - seen > 0.1, "zu bleibt ein Spalt");
    assert.ok(gap > -0.001, `offen steht das Rad ${(-gap * 100).toFixed(1)} cm im Rund`);
  }
  assert.ok(Math.abs(AXIS - rollAt(WHEEL.seconds) - BLIND.x) < 0.005, "es steht nicht vor dem blinden Rund");
  assert.ok(WHEEL.r - GATE.y < GUTTER.deep && WHEEL.back > GUTTER.back && WHEEL.front < GUTTER.front, "es passt nicht in die Rinne");
});

test("FA-E-40: Das Licht im Tor wächst stetig von der Sichel zum vollen Mond", () => {
  const share = STEPS.map((t) => openShare(t, GATE.r));
  assert.deepEqual([share[0], Math.round(share.at(-1)! * 1000) / 1000], [0, 1]);
  for (const [i, t] of STEPS.entries()) if (i && t < HIT) assert.ok(share[i]! >= share[i - 1]! - 1e-9 && (t < 2.2 || t > HIT - 0.7 || share[i]! > share[i - 1]!), `bei ${t.toFixed(2)} s steht es`);
  assert.ok(SPEED < 0.85, `${SPEED.toFixed(2)} m/s ist zu schnell für drei Tonnen`);
  assert.ok(teethAt().every((t, i, all) => !i || t > all[i - 1]!));
});
