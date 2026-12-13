// Leitidee des Testraums (FA-DEV-17), Akzeptanzkriterium: „Unit-Test mit Inhalt ohne `game.json`, Räume und
// `animations.json`: Laufzeitfehler: 0.“ Inhalt laden wie der Validator, Setup aus der URL, abgeleiteter Inhalt,
// Laufzeit des Kerns ohne Speicher, `walkTo`, `tick` bis zur Ankunft.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { validateContent } from "../../../core/content/validate.ts";
import { createRuntime } from "../../../core/runtime/runtime.ts";
import { decodeSetup } from "../setup/url.ts";
import { deriveContent } from "./derive.ts";
import { STAGE_ID, STAGE_SPAWN } from "./studio.ts";

const FIXTURE = new URL("../../../../../e2e/fixtures/content/characters/figur-a/", import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, FIXTURE), "utf8");

/** Nur eine Figur: character.json und character.svg, ohne game.json, Räume und animations.json. */
function onlyCharacter() {
  return {
    "content/characters/figur-a/character.json": JSON.parse(read("character.json")),
    "content/characters/figur-a/character.svg": read("character.svg"),
  };
}

/** Tickt in Schritten von 50 ms, bis die Spielfigur steht (höchstens 30 s Spielzeit). */
function tickUntilArrived(runtime) {
  for (let t = 0; t < 30_000 && runtime.state.player.path.length > 0; t += 50) runtime.tick(50);
}

test("FA-DEV-17: Inhalt ohne game.json, Räume und animations.json: Figur läuft zum Ziel, Laufzeitfehler: 0", () => {
  const { content: base, errors: loadErrors } = validateContent(onlyCharacter());
  assert.deepEqual(loadErrors.map((e) => e.code), ["content.game-missing"]);
  assert.equal(base.characters.get("figur-a").animations, undefined);
  assert.equal(base.rooms.size, 0);

  const { setup, errors: urlErrors } = decodeSetup("?dev=testraum", base);
  assert.deepEqual(urlErrors, []);
  assert.equal(setup.player, "figur-a");
  const runtime = createRuntime(deriveContent(base, setup), { room: STAGE_ID, spawn: STAGE_SPAWN }, []);
  const errors = [];
  runtime.events.on("error", (e) => errors.push(e));
  runtime.start();

  const target = [1400, 950];
  assert.deepEqual(runtime.dispatch({ type: "walkTo", point: target }), { ok: true });
  tickUntilArrived(runtime);
  assert.equal(runtime.state.room, STAGE_ID);
  assert.ok(Math.hypot(runtime.state.player.x - target[0], runtime.state.player.y - target[1]) <= 2, JSON.stringify(runtime.state.player));

  // Hot Reload: neue Definitionen, Zustand bleibt (update → replaceContent).
  runtime.replaceContent(deriveContent(base, setup));
  runtime.dispatch({ type: "walkTo", point: [600, 700] });
  tickUntilArrived(runtime);
  assert.deepEqual([runtime.state.player.x, runtime.state.player.y], [600, 700]);
  assert.deepEqual(errors, []);
});

test("FA-DEV-17: ohne jede Figur entsteht eine Laufzeit ohne Spielfigur, Laufzeitfehler: 0", () => {
  const { content: base } = validateContent({});
  const { setup } = decodeSetup("", base);
  assert.equal(setup.player, "");
  const runtime = createRuntime(deriveContent(base, setup), { room: STAGE_ID, spawn: STAGE_SPAWN }, []);
  const errors = [];
  runtime.events.on("error", (e) => errors.push(e));
  runtime.start();
  runtime.tick(100);
  assert.deepEqual(errors, []);
});
