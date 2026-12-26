// Ungeduldiger Klick neben das Buch (FA-G-03): Gleich nach dem Aufgehen von selbst gilt er noch dem Gespräch davor.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../../core/content/validate.ts";
import { createRuntime } from "../../core/runtime/runtime.ts";
import { createBookControl, IMPATIENT_MS } from "./bookControl.ts";

const { content } = validateContent(readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files);

/** Buch, das sich nach der ersten Sequenz gerade von selbst geöffnet hat. `clock.ms` ist die Uhr des Browsers. */
function opened() {
  const rt = createRuntime(content, { room: "testraum", spawn: "start" }), clock = { ms: 0 };
  const book = createBookControl(rt, { ready: () => true, now: () => clock.ms }), view = () => book.getSnapshot();
  book.connect();
  rt.start();
  const frame = (n) => { for (let i = 0; i < n; i++) { rt.tick(50); book.check(); } };
  frame(1);
  rt.runEffects([{ type: "startCutscene", cutscene: "rezepte-erste" }]);
  frame(20);
  assert.deepEqual([view().open, view().byItself], [true, true]);
  return { book, clock, view };
}

test("FA-G-03: ein ungeduldiger Klick daneben schließt das Buch nicht, das eben von selbst aufging, und nichts gilt als gelesen", () => {
  const { book, clock, view } = opened();
  book.dismiss();
  clock.ms += IMPATIENT_MS - 1;
  book.dismiss();
  assert.deepEqual([view().open, [...view().fresh]], [true, ["trank"]]);
  clock.ms += 1;
  book.dismiss();
  assert.equal(view().open, false, "danach schließt er");
  book.toggle();
  book.dismiss();
  assert.equal(view().open, false, "selbst geöffnet: sofort");
});

test("FA-G-03: Esc, R und der Knopf schließen das Buch auch gleich nach dem Aufgehen", () => {
  for (const way of ["close", "toggle"]) {
    const { book, view } = opened();
    book[way]();
    assert.equal(view().open, false, way);
  }
});
