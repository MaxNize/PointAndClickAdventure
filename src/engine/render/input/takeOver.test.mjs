// Menüs, Gegenstand in der Hand, „Ansehen“ und Rezeptbuch schließen sich, sobald das Spiel das Bild übernimmt.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../../core/content/validate.ts";
import { createRuntime } from "../../core/runtime/runtime.ts";
import { onTakeOver } from "./takeOver.ts";

const files = readContent(path.join(repoRoot(), "demo")).files;

function closedBy(...effects) {
  const { content, errors } = validateContent(files);
  assert.deepEqual(errors, []);
  const rt = createRuntime(content, { room: "buehne", spawn: "von-foyer" });
  let closed = 0;
  const off = onTakeOver(rt, () => { closed++; });
  rt.runEffects(effects);
  const first = closed;
  off();
  rt.events.emit("epilogStep", { epilog: "schattenspiel", step: 1 });
  assert.equal(closed, first, "abgemeldet");
  return first;
}

test("FA-E-79, FA-E-63, FA-E-68: Epilog, Zeitspiel, Brett, Gespräch und Sequenz schließen, was über dem Bild liegt, ein Flag nicht", () => {
  assert.equal(closedBy({ type: "setFlag", flag: "buehne.besucht" }), 0);
  for (const effect of [
    { type: "startEpilog", epilog: "schattenspiel" }, { type: "startTiming", timing: "sprechprobe" }, { type: "openBoard", board: "schautafel" },
    { type: "startDialog", dialog: "kolben-buehne" }, { type: "startCutscene", cutscene: "applaus" },
  ]) assert.ok(closedBy(effect) > 0, effect.type);
});
