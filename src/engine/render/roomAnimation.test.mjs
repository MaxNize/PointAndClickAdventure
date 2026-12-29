// Tests der Raumanimationen (FA-E-24) ohne Browser: Welche Animationen laufen, wenn sich die Sichtbarkeit der Teile
// ändert, und dass Binden, Lösen und erneutes Binden (Hot Reload, StrictMode) keine Animation doppelt oder hängen lässt.
// Abgespielt wird hier nicht, `start` zählt nur mit. Das Abspielen prüft e2e/raumanimation.spec.ts.
import test from "node:test";
import assert from "node:assert/strict";
import gsap from "gsap";
import { createRuntime } from "../core/runtime/runtime.ts";
import { bindRoomAnimations, roomAnimations } from "./roomAnimation.ts";

const step = (t) => ({ t, y: 0 });
const ROOM = {
  id: "r",
  walkable: { outer: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]] },
  depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
  spawns: { start: { x: 500, y: 500, facing: "front" } },
  parts: {
    zu: { visibleIf: { not: { flag: "offen" } } },
    auf: { visibleIf: { flag: "offen" } },
    licht: { visibleIf: { hasItem: "kerze" } },
  },
  animations: [
    { part: "flamme", duration: 1, keyframes: [step(0)] },
    { part: "zu", duration: 1, keyframes: [step(0)] },
    { part: "auf", duration: 1, keyframes: [step(0)] },
    { part: "licht", duration: 1, keyframes: [step(0)] },
  ],
};

function runtime() {
  const content = {
    game: { player: "figur-a" },
    rooms: new Map([["r", { def: ROOM, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
  return createRuntime(content, { room: "r", spawn: "start" });
}

/** Animationen des Raums mit einem `start`, der laufende Animationen als Teilname zählt. */
function counted() {
  const running = [];
  let starts = 0;
  const animations = roomAnimations(ROOM, (animation) => {
    starts++;
    running.push(animation.part);
    return { missingParts: [], stop: () => running.splice(running.indexOf(animation.part), 1) };
  });
  return { animations, running: () => [...running].sort(), starts: () => starts };
}

test.after(() => gsap.ticker.sleep());

test("FA-E-24: beim Binden laufen die Animationen sichtbarer Teile, ausgeblendete Teile: 0 laufende", () => {
  const { animations, running } = counted();
  bindRoomAnimations(animations, runtime());
  assert.deepEqual(running(), ["flamme", "zu"]);
});

test("FA-E-24: Ausblenden stoppt die Animation des Teils, Einblenden startet sie, die anderen laufen weiter", () => {
  const { animations, running, starts } = counted();
  const rt = runtime();
  bindRoomAnimations(animations, rt);
  rt.setFlag("offen");
  assert.deepEqual(running(), ["auf", "flamme"]);
  rt.setFlag("offen", false);
  assert.deepEqual(running(), ["flamme", "zu"]);
  assert.equal(starts(), 4, "flamme startet nur einmal");
});

test("FA-E-24: Lösen stoppt alle und meldet ab, danach ändert setFlag nichts", () => {
  const { animations, running } = counted();
  const rt = runtime();
  const unbind = bindRoomAnimations(animations, rt);
  unbind();
  assert.deepEqual(running(), []);
  rt.setFlag("offen");
  assert.deepEqual(running(), []);
});

test("FA-E-24: Binden, Lösen, erneut Binden lässt je Teil genau eine Animation laufen (Hot Reload, StrictMode)", () => {
  const { animations, running } = counted();
  const rt = runtime();
  bindRoomAnimations(animations, rt)();
  bindRoomAnimations(animations, rt);
  assert.deepEqual(running(), ["flamme", "zu"]);
  animations.sync(rt.state);
  assert.deepEqual(running(), ["flamme", "zu"], "erneutes sync startet nichts doppelt");
});

test("FA-E-24: wechselt ein Flag oder das Inventar über Effekte (FA-E-17), stoppt und startet die Raumanimation", () => {
  const { animations, running } = counted();
  const rt = runtime();
  bindRoomAnimations(animations, rt);
  rt.runEffects([{ type: "setFlag", flag: "offen" }]);
  assert.deepEqual(running(), ["auf", "flamme"]);
  rt.runEffects([{ type: "addItem", item: "kerze" }]);
  assert.deepEqual(running(), ["auf", "flamme", "licht"]);
  rt.runEffects([{ type: "clearFlag", flag: "offen" }, { type: "removeItem", item: "kerze" }]);
  assert.deepEqual(running(), ["flamme", "zu"]);
});
