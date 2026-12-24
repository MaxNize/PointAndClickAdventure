import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { packageDir } from "../../tools/lib/alias.mjs";
import { improveFsr, sharpenStill } from "./fsrProgram.ts";

const DIR = path.join(packageDir("@pmndrs/upscaler"), "dist/chunks");
const chunk = readdirSync(DIR).map((name) => readFileSync(path.join(DIR, name), "utf8")).find((text) => text.includes("fn sampleHistoryCatmullRom"));

test("FA-E-33: das Sammelprogramm im Paket hat noch jede Stelle, die geändert wird, genau einmal", () => {
  assert.ok(chunk, "Sammelprogramm nicht gefunden");
  const code = sharpenStill(chunk);
  assert.ok(code, "Eine Stelle fehlt: @pmndrs/upscaler hat sein Programm geändert, fsrProgram.ts anpassen und im Bild prüfen");
  assert.match(code, /mix\(C\.maxAccumulation, 32\.0, still\)/);
  assert.match(code, /let baseAlpha = mix\(.*, settled\);/);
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
