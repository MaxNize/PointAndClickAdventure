// Fokus nach „Lesen“ mit der Tastatur (FA-E-78), im Spiel mit echtem Kern. Im Browser: e2e/readingBook.mjs.
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { validateContent } from "@engine/core/content/validate.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { bindBookFocus } from "./bookFocus.ts";

const { content } = validateContent(readContent(fileURLToPath(new URL("../../../e2e/fixtures/content", import.meta.url))).files);
Object.assign(globalThis, { CSS: { escape: (s: string) => s } });

/** `keys`: Das Menü kam mit der Tastatur. */
function play(keys: boolean) {
  const host = createRuntimeHost(createRuntime(content, { room: "testraum", spawn: "start" })), { runtime } = host, focused: string[] = [], frames: (() => void)[] = [];
  const body = { matches: () => false }, entry = { matches: () => keys };
  const page = { body, activeElement: entry as object, querySelector: (selector: string) => ({ focus: () => focused.push(selector) }) };
  runtime.runEffects([{ type: "addItem", item: "heft" }]);
  bindBookFocus(host, page as never, (then) => frames.push(then));
  /** Nächstes Bild. Der Fokus liegt dann auf `on`. */
  const next = (on: object = body) => { page.activeElement = on; for (const then of frames.splice(0)) then(); };
  const read = () => { page.activeElement = entry; assert.deepEqual(runtime.dispatch({ type: "read", item: "heft" }), { ok: true }); page.activeElement = body; };
  const shut = () => assert.deepEqual(runtime.dispatch({ type: "closeBook" }), { ok: true });
  return { runtime, focused, next, read, shut };
}
const HEFT = '[data-goal-item="heft"]';

test("FA-E-78: Nach „Lesen“ mit der Tastatur liegt der Fokus wieder auf dem Gegenstand, aber erst, wenn das Buch weg ist", () => {
  const { focused, next, read, shut } = play(true);
  read(); next();
  assert.deepEqual(focused, []);
  shut();
  assert.deepEqual(focused, [], "das offene Fenster ließe ihn nicht durch");
  next();
  assert.deepEqual(focused, [HEFT]);
});

test("FA-E-78: Mit der Maus, bei einem Buch aus dem Raum und wenn schon etwas anderes den Fokus hat, bleibt er, wo er ist", () => {
  const mouse = play(false);
  mouse.read(); mouse.shut(); mouse.next();
  assert.deepEqual(mouse.focused, []);
  const { runtime, focused, next, read, shut } = play(true);
  read(); shut(); next({});
  assert.deepEqual(focused, [], "der Fokus liegt schon woanders");
  runtime.runEffects([{ type: "openBook", book: "probe" }]); shut(); next();
  assert.deepEqual(focused, [], "das Regal gehört nicht zum Heft");
});
