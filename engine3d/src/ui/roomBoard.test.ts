// Am offenen Tisch (FA-E-62) steht nichts, was dort nichts tut: Die Liste in roomBoard.css hält Schritt mit der einer Szene.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

/** Klassen in `:is(…)` der Regel, die mit `head` beginnt */
function hidden(file: string, head: string): string[] {
  const css = fs.readFileSync(new URL(file, import.meta.url), "utf8"), rule = css.split("\n").find((line) => line.startsWith(head) && line.includes("visibility: hidden"));
  assert.ok(rule, `${file}: Regel „${head}“ fehlt`);
  return /:is\(([^)]*)\)/.exec(rule)![1]!.split(",").map((name) => name.trim());
}

test("FA-E-62: Am offenen Tisch verschwindet jeder Knopf, den auch eine Szene ausblendet", () => {
  const scene = hidden("game3d.css", ":root[data-scene-no-ui]"), board = hidden("styles/roomBoard.css", ".game3d.room-board-open");
  assert.ok(scene.includes(".recipe-book-button"));
  // Das Zeichen fürs Speichern ist kein Knopf und darf auch hier kurz aufleuchten.
  assert.deepEqual(scene.filter((name) => name !== ".saved-sign" && !board.includes(name)), []);
});
