import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { area, flatten } from "./pen.mjs";
import { facets, outline } from "./facets.mjs";
import { letter, set } from "./set.mjs";
import { styles } from "./styles.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));

test("FA-E-40: Schriftzug, Zeichen und Menüwörter passen zu den gezeichneten Buchstaben", () => {
  const run = spawnSync(process.execPath, [path.join(HERE, "build.mjs"), "--pruefen"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
});

test("FA-E-40: Die Flanken decken jeden Buchstaben des Namens ganz", () => {
  for (const name of new Set("MEMENTOAURI")) {
    const shapes = letter(styles.majuskel, name), whole = outline(shapes).reduce((sum, p) => sum + area(p), 0);
    const cut = facets(shapes).reduce((sum, f) => sum + Math.abs(area(f.points)), 0);
    assert.ok(Math.abs(cut / whole - 1) < 0.08, `${name}: ${(cut / whole).toFixed(3)} der Fläche`);
  }
});

test("FA-E-40: Buchstaben des Namens berühren sich nicht und stehen auf der Grundlinie", () => {
  const word = set(styles.majuskel, "MEMENTO AURI"), span = word.map((l) => l.shapes.flatMap((s) => flatten(s, 2)));
  for (const [i, points] of span.entries()) assert.ok(Math.abs(Math.min(...points.map((p) => p[1]))) <= styles.majuskel.over + 0.5, word[i].name);
  const near = (a, b) => Math.min(...a.map((p) => Math.min(...b.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))));
  for (let i = 1; i < span.length; i++) assert.ok(near(span[i - 1], span[i]) > 60, `${word[i - 1].name}${word[i].name}`);
});

test("FA-E-40: Ein Buchstabe, den es nicht gibt, wird beim Namen genannt", () => {
  assert.throws(() => letter(styles.majuskel, "Q"), /brand\.letter-missing.*„Q“/);
});
