// Lesbares Buch und Uhr des Spiels (FA-E-78): Beim Lesen läuft sie weiter, nur das Rezeptbuch hält sie an.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { validateContent } from "@engine/core/content/validate.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { createRuntimeHost } from "./runtimeHost.ts";

const { content } = validateContent(readContent(fileURLToPath(new URL("../../../e2e/fixtures/content", import.meta.url))).files);

test("FA-E-78: 10 s im offenen Buch sind 10 s Spielzeit, auch beim Blättern", () => {
  const host = createRuntimeHost(createRuntime(content, { room: "testraum", spawn: "start" })), { runtime } = host;
  runtime.runEffects([{ type: "openBook", book: "probe" }]);
  runtime.speak("player", 10_000);
  for (let i = 0; i < 200; i++) {
    assert.equal(runtime.state.speaking.has("player"), true);
    host.frame(50);
    if (i % 50 === 0) assert.deepEqual(runtime.dispatch({ type: "turnPage", by: i % 100 ? -1 : 1 }), { ok: true });
  }
  assert.deepEqual([host.clock, host.held, runtime.state.speaking.has("player"), runtime.state.book?.book], [10_000, false, false, "probe"]);
});

test("FA-E-78: die Oberfläche gibt nur dem Rezeptbuch die Uhr zum Anhalten", () => {
  const app = fs.readFileSync(new URL("../App3D.tsx", import.meta.url), "utf8");
  assert.deepEqual(app.match(/<ReadingBook .*\/>/g), ["<ReadingBook runtime={runtime} />"]);
  assert.match(app, /<RecipeBook .*hold=\{holdForBook\}/);
  const folder = new URL("../../../src/engine/render/ReadingBook/", import.meta.url);
  for (const file of fs.readdirSync(folder)) assert.doesNotMatch(fs.readFileSync(new URL(file, folder), "utf8"), /\bhold\b/, file);
});

test("FA-E-78: Nach einer Tür erscheint das Buch wie die Antworten erst, wenn die Fahrt vorbei ist", () => {
  const app = fs.readFileSync(new URL("../App3D.tsx", import.meta.url), "utf8");
  for (const part of ["ReadingBook", "DialogChoices"]) assert.match(app, new RegExp(`\\{!held && <${part} runtime=\\{runtime\\} />\\}`), part);
});
