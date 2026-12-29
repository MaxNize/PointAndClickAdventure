// Geräusche als Text im ganzen Klangpaket (FA-E-73): Meldet index.ts, was es spielt, und steht der Hörer richtig? Die Rotunde bekommt
// dafür zwei Texte, an einem Dauerklang und an fremden Schritten. Aus der Demo stammt nur der Raum.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Box3, Vector3 } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { worlds } from "../../../world/testWorld.ts";
import { FIRST, settle, setup } from "../../testFeatures.ts";
import sound from "../index.ts";
import { captionBoard } from "./index.ts";

const LOOP = "fackeln", HIT = "boden";
function captioned() {
  const world = worlds.get(FIRST)!, { [LOOP]: loop, [HIT]: hit } = world.sounds;
  const sounds = { ...world.sounds, [LOOP]: { ...loop!, caption: { text: "knister", loud: 1 as const } }, [HIT]: { ...hit!, caption: { text: "tapp", loud: 2 as const } } };
  return new Map(worlds).set(FIRST, { ...world, sounds });
}
const texts = () => captionBoard.heard.map((h) => h.caption.text);
const spot = () => captionBoard.heard.find((h) => h.caption.text === "knister")!.at;

test("FA-E-73: der Text erscheint ohne einen Klick und bei stummem Ton, für Dauerklang und Einzelgeräusch", async (t) => {
  const { click, counts, events, tick } = await setup(t, { sound }, FIRST, "?title=0", { rooms: captioned(), muted: true });
  const step = (actor: string) => events.emit("footstep", { actor, world: new Vector3(1, 0, 1) } as never);
  await settle(); tick();
  assert.equal(counts.playing, 0, "ohne Klick darf nichts klingen");
  assert.deepEqual(texts(), ["knister"]);
  step(PLAYER); tick();
  assert.deepEqual(texts(), ["knister"], "die eigenen Schritte");
  step("figur-gast"); tick();
  assert.deepEqual(texts(), ["knister", "tapp"]);
  for (let i = 0; i < 40; i++) tick();
  click();
  step("figur-gast"); tick();
  assert.deepEqual(texts(), ["knister", "tapp"], "stumm nach dem Klick");
});

/** Wie weit der Hörer neben der Kamera steht, wenn die Spielfigur 4 m rechts und 5 m vor ihr steht */
async function earAside(t: TestContext, rooms: typeof worlds) {
  const { camera, click, ear, tick } = await setup(t, { sound }, FIRST, "?title=0", { rooms, player: new Vector3(4, 0, 3) });
  camera.position.set(0, 1.5, 8); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld();
  await settle(); click(); tick();
  assert.ok(ear.z < 7, "zur Spielfigur hin rückt er immer");
  return ear.x;
}
test("FA-E-73: der Hörer bleibt in einem Raum mit Text auf der Achse der Kamera, ohne Text rückt er wie bisher auch zur Seite", async (t) => {
  await t.test("FA-E-73: mit Text", async (own) => assert.ok(Math.abs(await earAside(own, captioned())) < 1e-6));
  await t.test("FA-E-73: ohne Text", async (own) => assert.ok(await earAside(own, worlds) > 1));
});

test("FA-E-73: Ton und Text eines Dauerklangs behalten denselben Ort, auch nach Pause und Überspringen, und messen ihn nur einmal", async (t) => {
  const { click, events, host, spots, stage, tick } = await setup(t, { sound }, FIRST, "?title=0", { rooms: captioned() });
  const { root } = stage.room(FIRST).asset(LOOP)!, measured = t.mock.method(Box3.prototype, "setFromObject").mock, times = () => measured.calls.filter((c) => c.arguments[0] === root).length;
  host.held = true;
  await settle(); tick(); tick();
  assert.deepEqual([texts(), times()], [[], 0], "in der Pause fragt niemand nach dem Ort");
  host.held = false;
  tick();
  const at = spot().clone(), sounding = () => spots.filter((s) => s.equals(at)).length, before = sounding();
  // Der Ton setzt erst später ein, die Quelle ist da schon woanders.
  const move = () => { root.position.x += 2; root.updateMatrixWorld(true); };
  move(); click(); tick(); await settle(); tick();
  assert.equal(sounding(), before + 1, "der Ton steht am Ort des Textes");
  host.held = true; move(); tick();
  assert.deepEqual(texts(), []);
  host.held = false; tick();
  assert.ok(spot().equals(at), "nach der Pause");
  move(); events.emit("caughtUp", {}); tick();
  assert.ok(spot().equals(at), "nach dem Überspringen");
  assert.equal(times(), 1);
});
