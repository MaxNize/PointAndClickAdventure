// Props im Raum, Kern-Teil (FA-E-28): ein Akteur je Platzierung und Sichtbarkeit nach visibleIf. Den Rest (Anker,
// Spiegelung, Einblenden im Browser) prüft e2e/props.spec.ts. Grundlage ist der Raum testraum aus e2e/fixtures/content
// mit dem Prop `hocker` an drei Stellen: (180, 780), (1720, 790) gespiegelt, (1600, 770) nur bei `kiste-offen`.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../content/validate.ts";
import { initialGameState } from "../runtime/state.ts";
import { sceneActors } from "./actors.ts";
import { placementScale } from "./depth.ts";
import { propVisibility } from "./props.ts";

const FILES = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const ROOM = "content/rooms/testraum/room.json";

function setup(files = FILES) {
  const { content, errors } = validateContent(files);
  assert.deepEqual(errors, []);
  return { content, state: initialGameState(content, "testraum", "start") };
}
const props = (actors) => actors.filter((a) => a.kind === "prop");

test("FA-E-28: jede Platzierung wird ein eigener Akteur mit Position, Basislinie und Ausrichtung, auch derselbe Prop mehrfach", () => {
  const { content, state } = setup();
  assert.deepEqual(props(sceneActors(content, "testraum", "start", state).actors), [
    { key: "prop-0", kind: "prop", ref: "hocker", x: 180, y: 780, facing: "front", baseline: 780, flip: false },
    { key: "prop-1", kind: "prop", ref: "hocker", x: 1720, y: 790, facing: "front", baseline: 790, flip: true },
    { key: "prop-2", kind: "prop", ref: "hocker", x: 1600, y: 770, facing: "front", baseline: 770, flip: false },
  ]);
});

test("FA-E-28: Sichtbarkeit folgt visibleIf, ohne Bedingung immer sichtbar", () => {
  const { content, state } = setup();
  const def = content.rooms.get("testraum").def;
  assert.deepEqual([...propVisibility(def, state)], [["prop-0", true], ["prop-1", true], ["prop-2", false]]);
  state.flags.add("kiste-offen");
  assert.deepEqual([...propVisibility(def, state)], [["prop-0", true], ["prop-1", true], ["prop-2", true]]);
});

test("FA-E-28: eine Platzierung ohne Prop oder ohne prop.svg wird nicht gezeichnet, der Rest schon", () => {
  const { content, state } = setup();
  const room = content.rooms.get("testraum");
  room.def = { ...room.def, props: [{ prop: "gibt-es-nicht", x: 500, y: 900 }, ...room.def.props] };
  content.props.set("ohne-svg", { ...content.props.get("hocker"), svg: undefined });
  room.def.props.push({ prop: "ohne-svg", x: 600, y: 900 });
  assert.deepEqual(props(sceneActors(content, "testraum", "start", state).actors).map((a) => a.key), ["prop-1", "prop-2", "prop-3"]);
});

test("FA-E-28: Figuren und Gegenstände bleiben unverändert, Props tragen weder Figur- noch Gegenstandsart", () => {
  const { content, state } = setup();
  const { actors } = sceneActors(content, "testraum", "start", state);
  assert.deepEqual(actors.filter((a) => a.kind !== "prop").map((a) => a.key), ["player", "figur-figur-b", "gegenstand-kugel"]);
  const withoutProps = { ...FILES, [ROOM]: { ...FILES[ROOM], props: undefined } };
  const plain = setup(withoutProps);
  assert.deepEqual(sceneActors(plain.content, "testraum", "start", plain.state).actors.map((a) => a.key), ["player", "figur-figur-b", "gegenstand-kugel"]);
});

// FA-E-29: „Unit-Test: Die Skalierung eines Props bei `depth.far.y` und bei `depth.near.y` weicht höchstens 1 % vom
// `scale` des jeweiligen Tiefenpunkts ab.“ Die Darstellung skaliert mit `placementScale` (render/actorPose.ts).
test("FA-E-29: Skalierung eines Props bei depth.far.y und depth.near.y weicht höchstens 1 % vom scale des Tiefenpunkts ab", () => {
  const { content, state } = setup();
  const room = content.rooms.get("testraum");
  const { far, near } = room.def.depth;
  room.def = { ...room.def, props: [{ prop: "hocker", x: 400, y: far.y }, { prop: "hocker", x: 600, y: near.y, flip: true }] };
  const [atFar, atNear] = props(sceneActors(content, "testraum", "start", state).actors);
  const off = (actual, expected) => Math.abs(actual - expected) / expected;
  for (const [actor, point] of [[atFar, far], [atNear, near]]) {
    const s = placementScale(actor.y, room.def.depth, 1, actor.flip);
    assert.ok(off(s.y, point.scale) <= 0.01, `${actor.key}: senkrecht ${s.y} statt ${point.scale}`);
    assert.ok(off(Math.abs(s.x), point.scale) <= 0.01, `${actor.key}: waagerecht ${s.x} statt ${point.scale}`);
  }
  assert.ok(placementScale(atNear.y, room.def.depth, 1, atNear.flip).x < 0, "flip bleibt beim Skalieren erhalten");
});

test("FA-E-29: zwischen den Tiefenpunkten linear, außerhalb geklemmt", () => {
  const depth = { far: { y: 700, scale: 0.6 }, near: { y: 1060, scale: 1 } };
  assert.ok(Math.abs(placementScale(880, depth).y - 0.8) < 1e-9);
  assert.equal(placementScale(500, depth).y, 0.6);
  assert.equal(placementScale(1080, depth).y, 1);
});
