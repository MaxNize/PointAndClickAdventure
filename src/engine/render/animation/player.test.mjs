// Tests zum Keyframe-Player (FA-DEV-15): die GSAP-Zeitleiste ohne Browser. Sie tweent nur Pose-Objekte, deshalb
// lässt sie sich pausiert in Node an jede Zeit setzen.
import test from "node:test";
import assert from "node:assert/strict";
import gsap from "gsap";
import { buildTimeline, playRoomAnimation } from "./player.ts";
import { trackTimeline } from "./timeline.ts";

const track = (keyframes) => {
  const timeline = trackTimeline(keyframes);
  return { pose: { ...timeline.start }, timeline };
};
const at = (tl, seconds) => tl.totalTime(seconds, false);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test.after(() => gsap.ticker.sleep());

test("FA-DEV-15: ein Durchlauf dauert duration, auch wenn der letzte Keyframe früher liegt", () => {
  const tl = buildTimeline([track([{ t: 0, x: 0 }, { t: 0.5, x: 10 }])], { duration: 2, loop: false });
  close(tl.duration(), 2);
});

test("FA-DEV-15: Werte zwischen Keyframes linear, vor dem ersten Keyframe gilt dessen Wert", () => {
  const a = track([{ t: 0, rotate: 0 }, { t: 1, rotate: 10 }]);
  const b = track([{ t: 0.5, y: 4 }, { t: 1, y: 0 }]);
  const tl = buildTimeline([a, b], { duration: 1, loop: false });
  at(tl, 0.25);
  close(a.pose.rotate, 2.5);
  close(b.pose.y, 4);
  at(tl, 0.75);
  close(b.pose.y, 2);
});

test("FA-DEV-15: Schleife beginnt nach duration wieder mit der Pose bei t = 0", () => {
  const a = track([{ t: 0, x: 0 }, { t: 1, x: 10 }]);
  const tl = buildTimeline([a], { duration: 1.5, loop: true });
  at(tl, 1.2);
  close(a.pose.x, 10);
  at(tl, 1.5 + 0.5);
  close(a.pose.x, 5);
});

test("FA-DEV-15: delay verschiebt nur den Start, Deckkraft und Skalierung werden getweent", () => {
  const a = track([{ t: 0, opacity: 1, scale: 1 }, { t: 1, opacity: 0, scale: 2 }]);
  const tl = buildTimeline([a], { duration: 1, loop: true, delay: 0.5 });
  close(tl.delay(), 0.5);
  close(tl.duration(), 1);
  at(tl, 0.5);
  close(a.pose.opacity, 0.5);
  close(a.pose.scale, 1.5);
});

/** Teil und Raum ohne DOM: nur, was playTracks liest und schreibt. */
function fakeRoom(part) {
  const attrs = new Map();
  const el = {
    closest: () => null,
    getAttribute: (n) => attrs.get(n) ?? null,
    setAttribute: (n, v) => attrs.set(n, String(v)),
    removeAttribute: (n) => attrs.delete(n),
  };
  const root = { closest: () => null, querySelectorAll: (sel) => (sel === `[data-part="${part}"]` ? [el] : []) };
  return { root, el };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("FA-E-24: delay einer Raumanimation verschiebt den Start auch beim Abspielen, stop stellt die Ruhepose her", async () => {
  const { root, el } = fakeRoom("blase");
  const handle = playRoomAnimation(root, { part: "blase", duration: 1, delay: 1, keyframes: [{ t: 0, y: 0 }, { t: 1, y: -100 }] });
  await wait(200);
  assert.equal(el.getAttribute("transform"), null, "vor Ablauf von delay steht das Teil still");
  await wait(1200);
  assert.match(el.getAttribute("transform") ?? "", /^translate\(0 -\d/);
  handle.stop();
  assert.equal(el.getAttribute("transform"), null);
});
