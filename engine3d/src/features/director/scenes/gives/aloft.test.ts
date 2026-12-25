// Heben mit Vitas kurzen Armen und Dinge, deren Ursprung in der Mitte liegt, wie beim Splitter (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import { Object3D, Vector3 } from "three/webgpu";
import { createPass, type Hands } from "./pass.ts";
import { actor, holder, thing } from "./testBody.ts";

const FRAME = 1 / 60, ONE: Hands = { from: "links", to: "links" }, LIMB = 0.165, HEIGHT = 0.24;
const STAND = { shown: true, offers: false, given: false, stowed: false, raised: false };
/** 24 cm hoch, `middle`: der Ursprung liegt in der Mitte */
const stone = (middle: boolean) => { const o = thing([0.08, HEIGHT, 0.07]); if (middle) o.children[0]!.position.y = 0; const item = new Object3D(); item.add(o); return item; };

function carry({ middle = true, limb = LIMB, to = 1.45, bob = 0 } = {}) {
  const who = actor(0, 0, limb), item = stone(middle), from = holder(who), pass = createPass(item, ONE, from, undefined, { to, ms: 1200 }), hand = new Vector3();
  let t = 0;
  const step = (raised: boolean) => {
    who.rest(); t += FRAME;
    who.root.getObjectByName("spine")!.position.y += bob * Math.sin(2 * Math.PI * 2 * t);
    who.root.updateMatrixWorld(true);
    pass.update(FRAME, { ...STAND, raised }, false);
    from.carrier.settle();
    who.root.updateMatrixWorld(true);
    who.root.getObjectByName("index_l_0")!.getWorldPosition(hand);
    return { missed: pass.missed, hand: hand.clone(), at: item.position.clone(), calm: pass.calm!.at.clone() };
  };
  return (seconds: number, raised: boolean) => Array.from({ length: Math.round(seconds / FRAME) }, () => step(raised));
}

test("FA-E-41: Auch kurze Arme halten den gehobenen Gegenstand wirklich, er rückt so weit heran, wie die Hand reicht", () => {
  const play = carry(), down = play(2, false).at(-1)!, up = play(2, true);
  for (const f of [down, ...up]) assert.ok(f.missed < 0.005, `Hand verfehlt ihn um ${(f.missed * 100).toFixed(1)} cm`);
  const { at } = up.at(-1)!;
  assert.ok(Math.abs(at.y - 1.45) < 1e-6 && at.z > 0.22 && at.z < 0.39, `oben bei ${at.toArray().map((v) => v.toFixed(3)).join(" / ")}`);
  assert.ok(Math.abs(carry({ limb: 0.24 })(4, true).at(-1)!.at.z - 0.42) < 0.03, "lange Arme halten ihn eine Armlänge vor sich");
});
test("FA-E-41: Liegt der Ursprung in der Mitte, fasst die Hand trotzdem unten, und gehoben liegt sie darunter", () => {
  const [middle, base] = [true, false].map((m) => carry({ middle: m, to: m ? 1.45 : 1.45 - HEIGHT / 2 })) as [ReturnType<typeof carry>, ReturnType<typeof carry>];
  for (const [seconds, raised] of [[2, false], [2, true]] as const) {
    const a = middle(seconds, raised).at(-1)!, b = base(seconds, raised).at(-1)!;
    assert.ok(a.hand.distanceTo(b.hand) < 1e-6, "derselbe Griff, egal wo der Ursprung liegt");
    assert.ok(a.hand.y < a.at.y - 0.01, "unter der Mitte");
    if (raised) assert.ok(a.hand.y < a.at.y - HEIGHT / 2 + 0.03, `Hand ${(a.at.y - a.hand.y).toFixed(3)} m unter der Mitte, nicht darunter`);
  }
});
test("FA-E-41: Gehoben steht das Licht daran auf fester Höhe, auch wenn die Figur wippt", () => {
  const play = carry({ bob: 0.015 }), up = play(4, true).slice(-60).map((f) => f.calm.y);
  assert.ok(Math.max(...up) - Math.min(...up) < 1e-6, `${((Math.max(...up) - Math.min(...up)) * 1000).toFixed(1)} mm`);
});
