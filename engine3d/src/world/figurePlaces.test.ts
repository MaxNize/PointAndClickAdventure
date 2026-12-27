// Eine Figur mit mehreren Plätzen im selben Raum (FA-E-49): ein Körper, der umzieht, wenn ein anderer Eintrag gilt.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import type { CharacterPlacement } from "@engine/core/schema/index.ts";
import { talksOf } from "../features/director/dialogShots.ts";
import { createFigurePlay } from "../features/director/scenes/plays/figure.ts";
import { wrapAngle } from "./follow.ts";
import { play, roomOf, targetsOf } from "./kapitel1Stage.ts";

const ROOM = "lehrsaal", WHO = "audacia-ferrum-neue-freundin", KEY = `figur-${WHO}`, FRAME = 1 / 60;
const def = roomOf(ROOM), own = structuredClone(def.characters!.find((c) => c.character === WHO)!);
delete own.visibleIf;
delete own.rest; // Hier geht es um Plätze zum Stehen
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

/** Weitester Weg (m) und größte Drehung (rad) des Körpers von einem Bild zum nächsten */
function largest({ root }: ReturnType<typeof setup>, frames: number, frame: () => void): { step: number; turn: number } {
  const most = { step: 0, turn: 0 };
  for (let i = 0; i < frames; i++) {
    const from = root.position.clone(), yaw = root.rotation.y;
    frame();
    most.step = Math.max(most.step, root.position.distanceTo(from)); most.turn = Math.max(most.turn, Math.abs(wrapAngle(root.rotation.y - yaw)));
  }
  return most;
}
/** So weit kommt ein Körper in einem Bild, wenn er schnell geht oder sich schnell wendet (follow.ts) */
const calm = ({ step, turn }: { step: number; turn: number }) => assert.ok(step < 2.5 * FRAME && turn < 8 * FRAME, `springt ${step.toFixed(3)} m und ${turn.toFixed(2)} rad in einem Bild`);

test("FA-E-49: erst walkTo auf den zweiten Platz, dann das Flag: Sie läuft weich aus und dreht sich weich", (t) => {
  const game = setup(t), { runtime, state, actors, root, off } = game, yaw = game.stage.active.frame.yawOf("left");
  let late = 0;
  runtime.events.on("flagChanged", () => { late = off(SECOND); });
  runtime.runEffects([{ type: "walkTo", character: WHO, ...SECOND }, { type: "setFlag", flag: "platz.zwei" }]);
  calm(largest(game, 600, () => { runtime.tick(1000 * FRAME); actors.update(FRAME); }));
  assert.ok(state.flags.has("platz.zwei") && late > 0.05, `Beim Flag hängt der Körper noch ${late.toFixed(2)} m hinter dem Kern`);
  assert.ok(off(SECOND) < 0.01 && Math.abs(wrapAngle(root.rotation.y - yaw)) < 0.02);
});

test("FA-E-49: Endet eine Szene nah am neuen Platz, geht sie weich dorthin, und wer unsichtbar war, steht sofort dort", (t) => {
  const game = setup(t), { runtime, actors, root, spot, off } = game, near = { x: SECOND.x - 80, y: SECOND.y }, body = actors.view(KEY, ROOM)!;
  body.place({ position: spot(near), yaw: 0 }, { snap: true, leads: true });
  runtime.setFlag("platz.zwei");
  calm(largest(game, 120, () => actors.update(FRAME)));
  assert.ok(off(SECOND) < 0.01);
  runtime.setFlag("platz.zwei", false);
  body.place({ position: spot(near), yaw: 0 }, { snap: true });
  root.visible = false;
  runtime.setFlag("platz.zwei");
  assert.ok(root.visible && off(SECOND) < 1e-6);
});

test("FA-E-49: Steht sie in einer Szene ohne Weg, dreht sie sich nicht schon beim Flag, aber mit „face“", (t) => {
  const { runtime, actors, state, stage, root } = setup(t), { frame } = stage.active, { x, y } = FIRST;
  const scene = createFigurePlay(WHO, [{ do: "figure", who: WHO, points: [[x * 0.005, y * 0.005]] }], { actor: (key) => actors.view(key, ROOM), frame, state });
  const run = () => { for (let i = 0; i < 90; i++) { scene.update({ since: () => i * FRAME, dt: FRAME, t: i * FRAME, exposure: () => 1 }); actors.update(FRAME); } }, looks = (facing: "left" | "front" | "back") => Math.abs(wrapAngle(root.rotation.y - frame.yawOf(facing))) < 0.02;
  runtime.runEffects([{ type: "face", character: WHO, facing: "back" }]);
  run();
  runtime.setFlag("platz.zwei");
  run();
  assert.ok(looks("back"), "Den neuen Platz nimmt sie erst nach der Szene ein");
  runtime.runEffects([{ type: "face", character: WHO, facing: "front" }]);
  run();
  assert.ok(looks("front"));
});

test("FA-E-49: ein Gespräch gehört zu dem Platz, der gerade gilt", (t) => {
  const { runtime, state } = setup(t), at = () => talksOf(def, state).filter((talk) => talk.partner === WHO).map((talk) => [talk.dialog, ...talk.at]);
  assert.deepEqual(at(), [["sitznachbarn", FIRST.x, FIRST.y]]);
  runtime.setFlag("platz.zwei");
  assert.deepEqual(at(), [["platz-zwei", SECOND.x, SECOND.y]]);
  assert.equal(talksOf(def).filter((talk) => talk.partner === WHO).length, 2, "ohne Spielstand alle, für die Prüfung der Ansichten");
});
