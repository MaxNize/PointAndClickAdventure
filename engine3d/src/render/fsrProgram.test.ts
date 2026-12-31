import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { packageDir } from "../../tools/lib/alias.mjs";
import { improveFsr, LIT, sharpenStill } from "./fsrProgram.ts";

const DIR = path.join(packageDir("@pmndrs/upscaler"), "dist/chunks");
const chunk = readdirSync(DIR).map((name) => readFileSync(path.join(DIR, name), "utf8")).find((text) => text.includes("fn sampleHistoryCatmullRom"));

test("FA-E-33: das Sammelprogramm im Paket hat noch jede Stelle, die geändert wird, genau einmal", () => {
  assert.ok(chunk, "Sammelprogramm nicht gefunden");
  const code = sharpenStill(chunk);
  assert.ok(code, "Eine Stelle fehlt: @pmndrs/upscaler hat sein Programm geändert, fsrProgram.ts anpassen und im Bild prüfen");
  assert.match(code, /mix\(C\.maxAccumulation, 32\.0, still \* \(1\.0 - lit\)\)/);
  assert.match(code, /let baseAlpha = mix\(.*, settled\);/);
});

test("FA-E-33: ob Licht blendet, steht nur im Bruchteil der Verlaufslänge, und ohne ihn bleibt die Rechnung im Stand unverändert", () => {
  const code = sharpenStill(chunk!)!;
  assert.match(code, /let lit = step\(0\.1, fract\(C\.maxAccumulation\)\);/);
  assert.ok(LIT > 0.1 && LIT < 1);
  const uses = (text: string) => text.match(/\blit\b/g)?.length ?? 0;
  assert.equal(uses(code) - uses(chunk!), 3); // wo er entsteht, in `maxCount` und in `newCount`
  // Mit `lit` 0 ist der zweite Teil 0 und ändert das Größere nicht.
  assert.match(code, /max\(maxCount, \(sampleCount - 2\.0\) \* lit \* still\)\);/);
});

test("FA-E-33: am bewegten Umriss gilt die weitere Grenze, sonst die des Pakets", () => {
  const code = sharpenStill(chunk!)!;
  // Ohne Bewegung oder ohne Tiefensprung ist `outline` 0, dann bleibt die Begrenzung des Pakets stehen.
  assert.match(code, /let outline = depthStep \* smoothstep\([\d.]+, [\d.]+, speed\)/);
  assert.match(code, /mix\(clipToAABB\(mean, extents, historyYcc\), clamp\(historyYcc, boxMin, boxMax\), outline\)/);
  // Beide Glättungen laufen vor der Stelle, die ihr Ergebnis braucht, und keine im Stand.
  assert.ok(code.indexOf("let edge = alongEdge(tensor);") < code.indexOf("let historyYcc"));
  assert.match(code, /let bare = .* \* \(1\.0 - still\);/);
  assert.ok(code.indexOf("current = mix(current, sum / total, bare * clear);") < code.indexOf("let result = mix(rectifiedHistory, current, alpha);"));
  assert.ok(!/NaN|undefined/.test(code.slice(code.indexOf("fn alongEdge"), code.indexOf("fn alongEdge") + 20000)));
});

test("FA-E-33: je Achse einmal gerechnet, wiegt jeder Nachbar genau so viel wie im Paket, auch am Bildrand", () => {
  const code = sharpenStill(chunk!)!, main = code.slice(code.indexOf("let srcPos = "), code.indexOf("//* History Reprojection"));
  assert.equal(main.match(/lanczos2\(/g)?.length, 6);
  assert.match(main, /let w = lobeX\[x \+ 1\] \* lobeY\[y \+ 1\];/);
  // Die beiden Zeilen aus dem Programm, eine Achse nach der anderen, gegen den Abstand, den das Paket je Nachbar rechnet
  for (const axis of ["x", "y"]) assert.ok(main.includes(`srcPos.${axis} - vec3f(clamp(vec3i(baseTexel.${axis}) + vec3i(-1, 0, 1), vec3i(0), vec3i(maxCoord.${axis})))`), axis);
  assert.match(main, /let coord = clamp\(baseTexel \+ vec2i\(x, y\), vec2i\(0\), maxCoord\);\s+let d = srcPos - vec2f\(coord\);/);
});

test("FA-E-33: das ruhigere Gewicht gilt nur an Umrissen und nur beim Hochrechnen, der kurze Verlauf bleibt der des Pakets", () => {
  const code = sharpenStill(chunk!)!;
  assert.match(code, /let steep = mix\(5\.0, 2\.5, depthStep \* clamp\(\(ratio\.x - 1\.0\) \* 2\.0, 0\.0, 1\.0\)\);/);
  assert.ok(code.indexOf("let depthStep") < code.indexOf("let steep = mix("));
  assert.match(code, /let nowRange = mix\(0\.25, 0\.5, depthStep\);/);
  assert.match(code, /current = mix\(current, near\.rgb \/ max\(near\.a, 1\.0e-6\), settled\);/);
  assert.match(code, /mix\(quickHeld, upsampled, 1\.0 \/ C\.maxAccumulation\)/);
});

test("FA-E-33: ein fremdes Programm bleibt, wie es ist, und wird gemeldet", (t) => {
  assert.equal(sharpenStill("fn main() {}"), undefined);
  const made: string[] = [], report = t.mock.method(console, "error", () => {});
  const device = { createShaderModule: (d: { code: string }) => { made.push(d.code); return {}; } } as unknown as GPUDevice;
  improveFsr(device);
  improveFsr(device);
  device.createShaderModule({ label: "upscale-rcas", code: "a" });
  assert.equal(report.mock.callCount(), 0);
  device.createShaderModule({ label: "upscale-accumulate", code: "b" });
  assert.equal(report.mock.callCount(), 1);
  assert.deepEqual(made, ["a", "b"]);
});
