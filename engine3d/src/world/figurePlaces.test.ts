// Eine Figur mit mehreren Plätzen im selben Raum (FA-E-49): ein Körper, der umzieht, wenn ein anderer Eintrag gilt.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import type { CharacterPlacement } from "@engine/core/schema/index.ts";
import { talksOf } from "../features/director/dialogShots.ts";
import { play, roomOf, targetsOf } from "./kapitel1Stage.ts";

const ROOM = "lehrsaal", WHO = "audacia-ferrum-neue-freundin", KEY = `figur-${WHO}`, FRAME = 1 / 60;
const def = roomOf(ROOM), own = structuredClone(def.characters!.find((c) => c.character === WHO)!);
delete own.visibleIf;
const say = (text: string): CharacterPlacement["verbs"] => ({ look: [{ type: "say", text }], talk: [{ type: "startDialog", dialog: "platz-zwei" }] });
/** Beide auf der begehbaren Fläche, sonst fände sie keinen Weg */
const FIRST = { x: 1100, y: 690 }, SECOND = { x: 1700, y: 560 };
def.characters = [{ ...own, ...SECOND, facing: "left", verbs: say("Platz zwei."), visibleIf: { flag: "platz.zwei" } }, { ...own, ...FIRST }, ...def.characters!.filter((c) => c.character !== WHO)];

function setup(t: TestContext) {
  const game = play(t);
  game.enter(ROOM);
  const { root } = game.actors.view(KEY, ROOM)!, spot = ({ x, y }: { x: number; y: number }) => game.stage.active.frame.toWorld([x, y]);
  return { ...game, root, spot, off: (p: { x: number; y: number }) => root.position.distanceTo(spot(p)) };
}

test("FA-E-49: ein Körper, zwei Plätze, Wechsel über ein Flag", (t) => {
  const { runtime, actors, root, off } = setup(t), bodies = () => actors.targets().filter((o) => o.userData.target === WHO).length;
  assert.deepEqual([bodies(), off(FIRST) < 1e-6], [1, true]);
  runtime.setFlag("platz.zwei");
  assert.deepEqual([bodies(), off(SECOND) < 1e-6, actors.view(KEY, ROOM)!.root === root], [1, true, true]);
  assert.equal(targetsOf(ROOM, runtime.state).filter((id) => id === WHO).length, 1);
  runtime.setFlag("platz.zwei", false);
  assert.ok(off(FIRST) < 1e-6);
});

test("FA-E-49: wer nach walkTo steht, zieht mit um, wer noch läuft, nicht", (t) => {
  const { runtime, actors, off } = setup(t), to = { x: 1060, y: 560 }, run = (ms: number) => { for (let i = 0; i < ms / 16; i++) { runtime.tick(16); actors.update(0.016); } };
  runtime.runEffects([{ type: "walkTo", character: WHO, ...to }]);
  run(300);
  runtime.setFlag("platz.zwei");
  run(6000);
  assert.ok(off(to) < 0.02, `steht ${off(to).toFixed(2)} m neben ihrem Ziel`);
  runtime.setFlag("platz.zwei", false);
  assert.ok(off(FIRST) < 1e-6);
});

test("FA-E-49: führt eine Szene die Figur, zieht sie erst danach um", (t) => {
  const { runtime, actors, spot, off } = setup(t), led = { x: 1200, y: 800 }, body = actors.view(KEY, ROOM)!;
  body.place({ position: spot(led), yaw: 0 }, { snap: true, leads: true });
  runtime.setFlag("platz.zwei");
  assert.ok(off(led) < 1e-6, "die Szene bestimmt den Ort");
  actors.update(FRAME);
  assert.ok(off(led) < 1e-6);
  actors.update(FRAME);
  assert.ok(off(SECOND) < 1e-6);
});

test("FA-E-49: ein Gespräch gehört zu dem Platz, der gerade gilt", (t) => {
  const { runtime, state } = setup(t), at = () => talksOf(def, state).filter((talk) => talk.partner === WHO).map((talk) => [talk.dialog, ...talk.at]);
  assert.deepEqual(at(), [["sitznachbarn", FIRST.x, FIRST.y]]);
  runtime.setFlag("platz.zwei");
  assert.deepEqual(at(), [["platz-zwei", SECOND.x, SECOND.y]]);
  assert.equal(talksOf(def).filter((talk) => talk.partner === WHO).length, 2, "ohne Spielstand alle, für die Prüfung der Ansichten");
});
