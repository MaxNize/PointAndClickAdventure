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
function play(keys: boolean, room = "testraum") {
  const host = createRuntimeHost(createRuntime(content, { room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! })), { runtime } = host, focused: string[] = [], frames: (() => void)[] = [];
  const body = { matches: () => false }, entry = { matches: () => keys };
  const page = { body, activeElement: entry as object, querySelector: (selector: string) => ({ focus: () => focused.push(selector) }) };
  runtime.runEffects([{ type: "addItem", item: "heft" }]);
  bindBookFocus(host, page as never, (then) => frames.push(then));
  /** Nächstes Bild. Der Fokus liegt dann auf `on`. */
  const next = (on: object = body) => { page.activeElement = on; for (const then of frames.splice(0)) then(); };
  const choose = (command: object) => { page.activeElement = entry; assert.deepEqual(runtime.dispatch(command), { ok: true }); page.activeElement = body; };
  const read = () => choose({ type: "read", item: "heft" });
  const shut = () => assert.deepEqual(runtime.dispatch({ type: "closeBook" }), { ok: true });
  return { runtime, focused, next, choose, read, shut };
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

test("FA-E-78: Steht die Figur schon am Regal, liegt der Fokus nach dem Buch wieder auf dem Regal", () => {
  const shelf = { type: "interact", target: "hotspot-regal", verb: "use" };
  for (const [keys, back] of [[true, ['[data-goal="hotspot-regal"]']], [false, []]] as const) {
    const { runtime, focused, next, choose, shut } = play(keys, "nebenraum"), open = () => runtime.state.book?.book;
    choose(shelf);
    assert.equal(open(), undefined, "erst geht sie hin");
    for (let i = 0; i < 400 && !open(); i++) runtime.tick(50);
    assert.equal(open(), "probe");
    shut(); next();
    assert.deepEqual(focused, [], "nach dem Weg führt der Browser den Fokus selbst zurück");
    for (let i = 0; i < 400 && runtime.busy; i++) runtime.tick(50);
    choose(shelf);
    assert.equal(open(), "probe", "jetzt geht es sofort auf");
    shut(); next();
    assert.deepEqual(focused, back);
  }
});

test("FA-E-63: Nach einem Zeitspiel, das ohne Weg begann, liegt der Fokus wieder auf dem Ziel, von dem es kam", () => {
  const { runtime, focused, next, choose } = play(true, "nebenraum"), shelf = { type: "interact", target: "hotspot-regal", verb: "use" };
  for (let i = 0, done = runtime.dispatch(shelf).ok; done && i < 400 && !runtime.state.book; i++) runtime.tick(50);
  runtime.dispatch({ type: "closeBook" });
  while (runtime.busy) runtime.tick(50);
  const def = { schemaVersion: 1, id: "probe", kind: "beat", foam: 3, windowMs: 300, easy: { after: 2, pace: 1, windowMs: 300 }, calm: "probe", rounds: [{ slotMs: 900, slots: "-x", listen: 1, times: 1, calm: "a" }], boiled: [], solved: [] };
  (content.timings as Map<string, unknown>).set("probe", { def, file: "probe" });
  content.rooms.get("nebenraum")!.def.hotspots!["hotspot-regal"]!.verbs.use = [{ type: "startTiming", timing: "probe" }];
  choose(shelf);
  assert.equal(runtime.state.timing?.timing, "probe");
  runtime.dispatch({ type: "calmTiming" }); next();
  assert.deepEqual(focused, ['[data-goal="hotspot-regal"]']);
});
