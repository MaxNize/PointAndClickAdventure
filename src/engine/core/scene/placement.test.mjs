// Mehrere Plätze je Figur (FA-E-49): Kern und 2D-Darstellung lesen denselben Eintrag, den ersten sichtbaren.
import test from "node:test";
import assert from "node:assert/strict";
import { room as roomSchema } from "../schema/room.ts";
import { createRuntime } from "../runtime/runtime.ts";
import { findTarget } from "../interaction/targets.ts";
import { resolveSpeaker, speechPoint } from "../speech/speech.ts";
import { bindPlaces } from "../../render/figurePlaces.ts";
import { sceneActors } from "./actors.ts";
import { castOf, homeOf, placementOf } from "./placement.ts";

const BANK = { x: 100, y: 200 }, TISCH = { x: 600, y: 200 };
const say = (text) => [{ type: "say", text }];
const place = (at, facing, text, visibleIf) => ({ character: "gast", ...at, facing, walkTo: at, verbs: { look: say(text) }, ...(visibleIf && { visibleIf }) });
const ENTRIES = [place(TISCH, "left", "Am Tisch.", { flag: "woche2" }), place(BANK, "right", "Auf der Bank.", { not: { flag: "fort" } })];
const depth = { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } }, start = { x: 300, y: 300, facing: "front" };
const roomOf = (id, characters) => roomSchema.parse({ schemaVersion: 1, id, name: id, walkable: { outer: [[0, 0], [1000, 0], [1000, 500], [0, 500]] }, depth, spawns: { start }, characters });
const figure = (id) => [id, { file: id, def: { schemaVersion: 1, id, name: id, height: 100, speed: 100, textColor: "#ffffff", pivots: { side: {}, front: {}, back: {} } } }];

function setup(characters = ENTRIES) {
  const none = () => new Map(), rooms = new Map([["r", { file: "r", def: roomOf("r", characters) }], ["s", { file: "s", def: roomOf("s", []) }]]);
  const content = { game: { player: "held", defaults: {}, text: { minMs: 1, msPerChar: 1 } }, clocks: new Map(), rounds: new Map(), rooms, characters: new Map([figure("held"), figure("gast")]), items: none(), dialogs: none(), cutscenes: none(), props: none(), recipes: none() };
  const rt = createRuntime(content, { room: "r", spawn: "start" });
  const spots = () => sceneActors(content, "r", "start", rt.state).actors.filter((a) => a.ref === "gast").map(({ x, y, facing }) => ({ x, y, facing }));
  const run = (...effects) => { rt.runEffects(effects); for (let i = 0; i < 200 && rt.busy; i++) rt.tick(100); };
  const pose = () => { const p = rt.state.figures.get("figur-gast"); return p && { x: p.x, y: p.y, facing: p.facing }; };
  return { content, rt, room: rooms.get("r").def, spots, run, pose };
}

test("FA-E-49: es gilt der erste sichtbare Platz, je Zustand 1 Akteur am erwarteten Punkt", () => {
  const { content, rt, spots } = setup(), look = () => findTarget(content, rt.state, "gast")?.verbs.look[0].text;
  assert.deepEqual([spots(), look()], [[{ ...BANK, facing: "right" }], "Auf der Bank."]);
  rt.setFlag("woche2");
  assert.deepEqual([spots(), look()], [[{ ...TISCH, facing: "left" }], "Am Tisch."], "beide Bedingungen gelten, der erste Eintrag gewinnt");
  assert.deepEqual(findTarget(content, rt.state, "gast").walkTo, TISCH);
  rt.setFlag("fort");
  rt.setFlag("woche2", false);
  assert.deepEqual([spots(), look()], [[], undefined], "kein Eintrag sichtbar: kein Akteur, kein Ziel");
});

test("FA-E-49: am zweiten Platz spricht die Figur, und die Blase steht über ihr", () => {
  const { content, rt } = setup(), line = { actor: "figur-gast", character: "gast" };
  assert.deepEqual(resolveSpeaker(content, rt.state, "gast"), line);
  assert.deepEqual(speechPoint(content, rt.state, line), [100, 100]);
  rt.setFlag("woche2");
  assert.deepEqual(speechPoint(content, rt.state, line), [600, 100]);
  rt.setFlag("fort");
  rt.setFlag("woche2", false);
  assert.equal(resolveSpeaker(content, rt.state, "gast").error.code, "effect.speaker-missing");
});

test("FA-E-49: beim Platzwechsel verfällt eine ruhende Pose aus walkTo, face und playAnimation", () => {
  for (const effect of [{ type: "face", character: "gast", facing: "back" }, { type: "walkTo", character: "gast", x: 200, y: 200 }, { type: "playAnimation", character: "gast", animation: "winken" }]) {
    const { rt, run, pose } = setup();
    run(effect);
    assert.ok(pose(), `${effect.type} legt eine Pose an`);
    rt.setFlag("anderes");
    assert.ok(pose(), "ein Flag ohne Platzwechsel lässt sie stehen");
    rt.setFlag("woche2");
    assert.equal(pose(), undefined, effect.type);
    run({ type: "face", character: "gast", facing: "back" });
    assert.deepEqual(pose(), { ...TISCH, facing: "back" }, "die nächste Pose beginnt am neuen Platz");
  }
});

test("FA-E-49: wer beim Platzwechsel läuft, geht seinen Weg zu Ende und bleibt dort bis zum nächsten Wechsel", () => {
  const { rt, run, pose } = setup();
  rt.runEffects([{ type: "walkTo", character: "gast", x: 400, y: 200 }]);
  rt.tick(500);
  rt.setFlag("woche2");
  for (let i = 0; i < 100 && rt.busy; i++) rt.tick(100);
  rt.setFlag("anderes");
  assert.deepEqual([pose().x, pose().y], [400, 200]);
  run({ type: "clearFlag", flag: "woche2" });
  assert.equal(pose(), undefined);
});

test("FA-E-49: mit einem einzigen Eintrag bleibt eine Pose, auch wenn die Figur kurz weg ist", () => {
  const { rt, run, pose } = setup([ENTRIES[1]]);
  run({ type: "face", character: "gast", facing: "back" });
  rt.setFlag("fort");
  rt.setFlag("fort", false);
  assert.deepEqual(pose(), { ...BANK, facing: "back" });
});

test("FA-E-49: jede Figur zählt einmal, und wer nicht zu sehen ist, hat den Platz des ersten Eintrags", () => {
  const { rt, room } = setup();
  assert.deepEqual(castOf(room), ["gast"]);
  rt.setFlag("fort");
  assert.equal(placementOf(room, "gast", rt.state), undefined);
  assert.equal(homeOf(room, "gast", rt.state), room.characters[0]);
});

test("FA-E-49: die 2D-Darstellung versetzt nur Figuren mit mehreren Plätzen und lässt eine eigene Pose stehen", () => {
  const moves = (characters, act) => { const { rt, run } = setup(characters), out = [], off = bindPlaces((actor, { x, facing }) => out.push([actor, x, facing]), rt); act(rt, run, out); off(); rt.setFlag("danach"); return out; };
  assert.deepEqual(moves(ENTRIES, (rt) => rt.setFlag("woche2")), [["figur-gast", 600, "left"]]);
  assert.deepEqual(moves([ENTRIES[1]], (rt) => rt.setFlag("woche2")), []);
  assert.deepEqual(moves(ENTRIES, (rt, run, out) => { run({ type: "walkTo", character: "gast", x: 200, y: 200 }); rt.setFlag("anderes"); assert.deepEqual(out, []); rt.setFlag("woche2"); }), [["figur-gast", 600, "left"]]);
});
