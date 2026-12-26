// Zeigt, dass der Kern der Engine über den Alias @engine in Node läuft und der Inhaltsprüfer startet.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { loadContent } from "@engine/core/content/load.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { readContent } from "../../tools/content/readContent.mjs";

const at = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));

test("FA-E-31: createRuntime aus @engine lädt die Demo, Lio läuft zum Klickpunkt", () => {
  const { content, errors } = loadContent(readContent(at("../demo")).files);
  assert.deepEqual(errors, []);
  const runtime = createRuntime(content, { room: "werkstatt", spawn: "von-foyer" });
  const { x, y } = runtime.state.player;
  runtime.dispatch({ type: "walkTo", point: [x - 200, y] });
  for (let i = 0; i < 200; i++) runtime.tick(16);
  assert.ok(Math.hypot(runtime.state.player.x - x + 200, runtime.state.player.y - y) <= 2);
});

test("FA-E-31: der Validator der Engine startet und findet die Demo fehlerfrei", () => {
  const out = execFileSync(process.execPath, [at("../tools/content/validate.mjs"), at("../demo")], { encoding: "utf8" });
  assert.match(out, /43 Dateien, 0 Fehler/);
});
