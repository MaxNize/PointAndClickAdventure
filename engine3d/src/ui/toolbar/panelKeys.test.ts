import assert from "node:assert/strict";
import { test } from "node:test";
import { isMuteKey } from "../../features/sound/store.ts";
import { panelKey } from "./panelKeys.ts";

test("FA-E-40: M schaltet auch auf dem Lautstärkeregler genau einmal stumm: Die Tafel lässt die Taste durch, das Spiel hört sie", () => {
  const key = { key: "m", ctrlKey: false, altKey: false, metaKey: false, repeat: false };
  for (const type of ["range", "checkbox"]) assert.ok(isMuteKey({ ...key, target: { tagName: "INPUT", type } }), type);
  assert.deepEqual([panelKey("m", true), panelKey("M", true), panelKey("m", false)], ["pass", "pass", "pass"]);
});

test("FA-E-40: Esc schließt nur die Tafel, Pfeile und Leertaste gehören ihren Reglern, aber nur mit dem Fokus darin", () => {
  assert.deepEqual(["Escape", "ArrowLeft", " ", "Home", "h"].map((k) => panelKey(k, true)), ["close", "keep", "keep", "keep", "pass"]);
  assert.deepEqual(["Escape", "ArrowLeft", " "].map((k) => panelKey(k, false)), ["close", "pass", "pass"]);
});
