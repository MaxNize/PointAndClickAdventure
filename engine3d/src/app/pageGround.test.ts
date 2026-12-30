import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path: string) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
/** Grund von `body`: der Wert von `background` in der Regel, die mit `body {` beginnt */
const groundOf = (css: string) => /(?:^|\s)body \{[^}]*?background: ([^;]+);/.exec(css)?.[1];

test("FA-E-94: Zwischen dem schwarzen Schleier am Kapitelende und dem Ladebild bleibt die Seite schwarz", () => {
  assert.equal(/\.chapter-veil \{[^}]*background: ([^;]+);/.exec(read("../ui/styles/end.css"))?.[1], "#000");
  assert.equal(groundOf(read("../../index.html")), "#000", "index.html, bevor die Oberfläche geladen ist");
  assert.equal(groundOf(read("../ui/styles/theme.css")), "#000", "theme.css, bis der Titel steht");
});
