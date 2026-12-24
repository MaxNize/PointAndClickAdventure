import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fitArea } from "./playArea.ts";

test("FA-E-38: Die Fläche füllt jedes Fenster von 4:3 bis 21:9, außerhalb steht sie mittig zwischen Rändern", () => {
  for (const [w, h] of [[1440, 1080], [1728, 1080], [1920, 1080], [2520, 1080], [2560, 1080], [3440, 1440], [1367, 771]] as const) assert.deepEqual(fitArea(w, h), { x: 0, y: 0, width: w, height: h }, `${w} × ${h}`);
  assert.deepEqual(fitArea(3840, 1080), { x: 624, y: 0, width: 2592, height: 1080 });
  assert.deepEqual(fitArea(1440, 2560), { x: 0, y: 740, width: 1440, height: 1080 });
});

test("FA-E-38: Oberfläche und Spiel messen nie am Fenster, sondern an der Fläche", () => {
  const root = new URL("../", import.meta.url), found: string[] = [];
  for (const file of fs.readdirSync(root, { recursive: true, encoding: "utf8" })) {
    const path = file.replaceAll("\\", "/");
    // Eigene Seiten ohne Spiel, und die Quelle selbst
    if (!/\.(css|tsx?)$/.test(path) || /^(viewer|probe)\/|\.test\.ts$|^app\/playArea\.ts$/.test(path) || fs.statSync(new URL(path, root)).isDirectory()) continue;
    for (const [i, line] of fs.readFileSync(new URL(path, root), "utf8").split("\n").entries()) if (/\binner(Width|Height)\b|\d(d|s|l)?v(w|h|min|max)\b/.test(line) && !/--area-[wh]: 100v[wh]/.test(line)) found.push(`${path}:${i + 1}`);
  }
  assert.deepEqual(found, []);
});
