// Rezeptbuch und Uhr des Spiels: Das offene Buch hält sie an, jeder Weg hinaus lässt sie weiterlaufen (FA-G-03). Hier mit der
// echten Uhr aus runtimeHost.ts, die Regeln zum Öffnen prüft `render/RecipeBook/bookControl.test.mjs`.
import assert from "node:assert/strict";
import test from "node:test";
import { validateContent } from "@engine/core/content/validate.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { createBookControl } from "@engine/render/RecipeBook/bookControl.ts";
import { createRuntimeHost, type RuntimeHost } from "../../app/runtimeHost.ts";
import { readContent } from "../../../../tools/content/readContent.mjs";

const { files } = readContent(new URL("../../../../e2e/fixtures/content", import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/, "")) as { files: Record<string, unknown> };

/** Spiel mit Trank im Buch, das sich gerade von selbst geöffnet hat */
function opened() {
  const { content, errors } = validateContent(structuredClone(files) as never);
  assert.deepEqual(errors, []);
  const host = createRuntimeHost(createRuntime(content, { room: "testraum", spawn: "start" })), { runtime } = host;
  const book = createBookControl(runtime, { ready: () => !host.held, hold: () => host.hold("rezeptbuch") }), disconnect = book.connect();
  const run = (frames: number) => { for (let i = 0; i < frames; i++) { host.frame(50); book.check(); } };
  runtime.start();
  run(1);
  runtime.runEffects([{ type: "startCutscene", cutscene: "rezepte-erste" }]);
  run(10);
  assert.equal(book.getSnapshot().open, true);
  return { host, runtime, book, disconnect, run };
}
/** Läuft die Uhr? */
const ticks = (host: RuntimeHost) => { const before = host.clock; host.frame(50); return host.clock > before; };

test("FA-G-03: bei offenem Buch steht die Uhr, Herstellen geht trotzdem und die Figur läuft danach weiter", () => {
  const { host, runtime, book } = opened();
  assert.equal(host.held, true);
  assert.equal(ticks(host), false);
  book.close();
  runtime.dispatch({ type: "walkTo", point: [1500, 950] });
  host.frame(100);
  book.toggle();
  const { x } = runtime.state.player;
  book.craft("trank");
  host.frame(500);
  assert.equal(runtime.state.player.x, x, "sie steht, solange das Buch offen ist");
  assert.equal(runtime.state.inventory.get("trank"), 1);
  book.close();
  host.frame(500);
  assert.ok(runtime.state.player.x > x, "und läuft weiter, craft hat den Weg nicht angetastet");
});

test("FA-G-03: jeder Weg aus dem Buch lässt die Uhr weiterlaufen, das Spielende hält sie selbst an", () => {
  const ways: Record<string, (g: ReturnType<typeof opened>) => void> = {
    taste: ({ book }) => book.toggle(),
    schliessen: ({ book }) => book.close(),
    raumwechsel: ({ runtime }) => runtime.runEffects([{ type: "changeRoom", room: "nebenraum", spawn: "von-testraum" }]),
    laden: ({ runtime }) => { runtime.dispatch({ type: "save" }); runtime.dispatch({ type: "load" }); },
    gespraech: ({ runtime }) => runtime.runEffects([{ type: "startDialog", dialog: "figur-b-hallo" }]),
    abhaengen: ({ disconnect }) => disconnect(),
  };
  for (const [name, leave] of Object.entries(ways)) {
    const g = opened();
    leave(g);
    assert.deepEqual([g.book.getSnapshot().open, g.host.held, ticks(g.host)], [false, false, true], name);
  }
  const g = opened();
  g.runtime.runEffects([{ type: "endGame" }]);
  assert.deepEqual([g.book.getSnapshot().open, g.host.held], [false, false]);
});

test("FA-G-03: klappt das Buch vor der Kamera noch zu, bleibt der Raum stehen, und es geht erst danach wieder auf", () => {
  const { host, book } = opened(), shutting = host.hold("rezeptbuch");
  book.close();
  assert.deepEqual([host.heldBy("rezeptbuch"), ticks(host)], [true, false]);
  book.toggle();
  assert.equal(book.getSnapshot().open, false);
  shutting();
  assert.deepEqual([host.heldBy("rezeptbuch"), ticks(host)], [false, true]);
});

test("FA-G-03: hält schon jemand die Uhr, z. B. die Fahrt durch eine Tür, bleibt das Buch zu", () => {
  const { host, book } = opened();
  book.close();
  const release = host.hold("transit");
  book.toggle();
  assert.equal(book.getSnapshot().open, false);
  release();
  book.toggle();
  assert.equal(book.getSnapshot().open, true);
});
