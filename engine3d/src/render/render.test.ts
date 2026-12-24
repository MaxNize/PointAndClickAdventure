import assert from "node:assert/strict";
import test from "node:test";
import type { WebGPURenderer } from "three/webgpu";
import { readGameOptions } from "../app/options.ts";
import { passGroup, passName } from "./passTimer.ts";
import { QUALITY } from "./quality.ts";
import { applyOutput } from "./renderer.ts";
import { stats } from "./stats.ts";

test("FA-E-33: stats nennt Median und Streuung, ein Ausreißer verschiebt den Median nicht", () => {
  const s = stats([10, 10, 10, 10, 200]);
  assert.equal(s.median, 10);
  assert.equal(s.mean, 48);
  assert.ok(s.p95 > 100 && s.p5 === 10);
  assert.ok(Number.isNaN(stats([]).median));
});

test("FA-E-33: jeder bekannte Pass landet in seiner Zeile, ein unbekannter behält seinen Namen", () => {
  assert.equal(passGroup("AO"), "Umgebungsverdeckung");
  assert.equal(passGroup("TRAA / Resolve"), "Zeitliche Glättung");
  assert.equal(passGroup("compose / RTT"), "Zusammensetzen");
  assert.equal(passGroup("Neuer Pass"), "Neuer Pass");
  assert.equal(passName({ type: "Scene", name: "" }), "Hauptpass");
});

test("FA-E-33: TRAA kann nicht hochskalieren, es braucht volle Innenauflösung", () => {
  for (const q of Object.values(QUALITY)) assert.ok(q.antialias !== "traa" || q.renderScale === 1, q.name);
});

test("FA-E-33: Der Renderer rastert gegen Farbstufen, raster=aus nicht", () => {
  const dithers = (search: string) => {
    const renderer = { library: { addToneMapping() {} } } as unknown as WebGPURenderer;
    applyOutput(renderer, readGameOptions(search).dithering);
    return renderer.dithering;
  };
  assert.equal(dithers(""), true);
  assert.equal(dithers("raster=aus"), false);
  assert.throws(() => readGameOptions("raster=an"), /raster/);
});
