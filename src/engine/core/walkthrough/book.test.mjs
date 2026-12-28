// Lösungsweg mit lesbaren Büchern (FA-E-78): Der Abspieler blättert nicht, er schließt das Buch und hängt nicht. Der Rekorder
// zeichnet „Lesen“ auf, Blättern und Schließen nicht.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { playWalkthrough } from "../../../../tools/content/demoPlay.mjs";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../content/validate.ts";
import { createRuntime } from "../runtime/runtime.ts";
import { recordWalkthrough } from "./recorder.ts";
import { DEFAULTS, settle } from "./settle.ts";

const FILES = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const LEAVE = { do: "exit", target: "hotspot-ausgang" }, shelf = (verb) => ({ do: "interact", target: "hotspot-regal", verb }), READ = { do: "read", item: "heft" };

test("FA-E-78: ein Lösungsweg mit openBook und „Lesen“ hängt nicht und läuft bis zum Ende", () => {
  const files = structuredClone(FILES);
  files["content/rooms/testraum/room.json"].hotspots["hotspot-kiste"].verbs.open = [{ type: "endGame" }];
  const steps = [LEAVE, shelf("use"), { do: "skip" }, shelf("take"), READ, LEAVE, { do: "interact", target: "hotspot-kiste", verb: "open" }];
  const r = playWalkthrough(files, { schemaVersion: 1, steps });
  assert.equal(r.failure, undefined, r.failure?.message);
  assert.deepEqual([r.ended, r.errors, r.state.inventory], [true, [], { heft: 1 }]);
});

test("FA-E-78: der Rekorder zeichnet „Lesen“ auf, Blättern und Schließen verfälschen den Lösungsweg nicht", () => {
  const rt = createRuntime(validateContent(FILES).content, { room: "nebenraum", spawn: "von-testraum" }), recorder = recordWalkthrough(rt);
  const send = (command) => assert.deepEqual(rt.dispatch(command), { ok: true });
  send({ type: "interact", target: "hotspot-regal", verb: "take" });
  settle(rt, DEFAULTS);
  send({ type: "read", item: "heft" });
  assert.equal(recorder.recording().atRest, false);
  send({ type: "turnPage", by: 1 });
  send({ type: "closeBook" });
  const { walkthrough, untracked, atRest } = recorder.recording();
  assert.deepEqual([walkthrough.steps, untracked, atRest], [[shelf("take"), READ], [], true]);
});
