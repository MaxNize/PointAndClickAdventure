// Tests zur erzwungenen Animation am ActorAnimator (FA-DEV-19, Testraum): `force` geht vor dem Zustand, ersetzt `loop`
// aus animations.json, übersteht einen Wechsel der Ansicht und gibt mit `force(undefined)` an den Zustand zurück.
// Ohne DOM: Fake-Elemente mit dem, was actorAnimation.ts und der Keyframe-Player lesen und schreiben. GSAP läuft in Node.
import test from "node:test";
import assert from "node:assert/strict";
import gsap from "gsap";
import { actorAnimator } from "./actorAnimation.ts";

function fakeElement() {
  const attrs = new Map();
  return {
    closest: () => null,
    getAttribute: (n) => attrs.get(n) ?? null,
    setAttribute: (n, v) => attrs.set(n, String(v)),
    removeAttribute: (n) => attrs.delete(n),
  };
}
/** Ansichtsgruppe mit einem Teil `kopf` */
function fakeView() {
  const kopf = fakeElement();
  return { group: { ...fakeElement(), querySelectorAll: (sel) => (sel === '[data-part="kopf"]' ? [kopf] : []) }, kopf };
}

const nod = (to) => ({ tracks: [{ part: "kopf", keyframes: [{ t: 0, y: 0 }, { t: 0.1, y: to }, { t: 0.2, y: 0 }] }] });
const CHARACTER = {
  def: { pivots: { side: {}, front: {}, back: {} } },
  file: "",
  animations: {
    idle: { loop: true, duration: 0.2, views: { side: nod(1), front: nod(1) } },
    // Läuft laut Datei nur einmal, nur in der Seitenansicht.
    nicken: { loop: false, duration: 0.2, views: { side: nod(10) } },
  },
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Bewegt sich das Teil noch? Fünf Proben im Abstand von 30 ms (ein Durchlauf dauert 200 ms), nicht alle gleich. */
async function moving(el) {
  const samples = [];
  for (let i = 0; i < 5; i++) {
    samples.push(el.getAttribute("transform"));
    await wait(30);
  }
  return new Set(samples).size > 1;
}

test.after(() => gsap.ticker.sleep());

test("FA-DEV-19: ohne force spielt nicken laut Datei einmal und steht nach 2 × duration still", async () => {
  const outer = fakeElement();
  const side = fakeView();
  const animator = actorAnimator(outer, CHARACTER);
  animator.setView("side", side.group);
  animator.setActivity("nicken");
  assert.equal(outer.getAttribute("data-animation"), "nicken");
  await wait(450);
  assert.equal(await moving(side.kopf), false);
  animator.stop();
});

test("FA-DEV-19: force mit loop geht vor dem Zustand und läuft nach 2 × duration noch", async () => {
  const outer = fakeElement();
  const side = fakeView();
  const animator = actorAnimator(outer, CHARACTER);
  animator.setView("side", side.group);
  animator.setActivity("idle");
  animator.force("nicken", { loop: true });
  assert.equal(outer.getAttribute("data-animation"), "nicken");
  assert.equal(outer.getAttribute("data-animation-forced"), "nicken");
  animator.setActivity("walk");
  assert.equal(outer.getAttribute("data-animation"), "nicken", "erzwungen vor dem Zustand");
  await wait(450);
  assert.equal(await moving(side.kopf), true);
  animator.stop();
});

test("FA-DEV-19: force übersteht den Wechsel der Ansicht, fehlt sie, idle; force(undefined) gibt an den Zustand zurück", () => {
  const outer = fakeElement();
  const side = fakeView();
  const front = fakeView();
  const animator = actorAnimator(outer, CHARACTER);
  animator.force("nicken");
  assert.equal(outer.getAttribute("data-animation"), null, "vor setActivity läuft nichts");
  animator.setView("side", side.group);
  animator.setActivity("idle");
  assert.equal(outer.getAttribute("data-animation"), "nicken");
  animator.setView("front", front.group);
  assert.equal(outer.getAttribute("data-animation"), "idle");
  animator.setView("side", side.group);
  assert.equal(outer.getAttribute("data-animation"), "nicken");
  animator.force(undefined);
  assert.equal(outer.getAttribute("data-animation"), "idle");
  assert.equal(outer.getAttribute("data-animation-forced"), null);
  animator.stop();
});
