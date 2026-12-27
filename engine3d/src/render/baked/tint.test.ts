import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three/webgpu";
import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import type { Rgb } from "../../world/palettes.ts";
import { LIGHT_WIDTH, PROBE_WIDTH, type LightFile } from "./lightFile.ts";
import { createMixer } from "./mixer.ts";
import { layerFactor } from "./mixProgram.ts";
import { sampleProbes, wallLight } from "./probes.ts";
import { seatLight } from "./seatLight.ts";
import { tintProbes } from "./tint.ts";

const BY: Rgb = [0.5, 2, 1.25], NONE: Rgb = [1, 1, 1];
const words = (n: number) => ({ color: new Uint32Array(n), direction: new Uint32Array(n) });
const numbers = (seed: number, n: number) => Array.from({ length: n }, (_, i) => 0.1 + ((seed * 7 + i * 13) % 17) / 10);
const probes = { min: [0, 0, 0], count: [2, 2, 2], spacing: 1 } as LightFile["probes"];
const pointsOf = (): Pick<LightFile, "layers" | "probes" | "probeData" | "doors"> => ({
  layers: ["a", "b"], probes, probeData: [1, 2].map((s) => new Float32Array(numbers(s, 8 * PROBE_WIDTH))), doors: [{ asset: "tuer", low: [numbers(3, 7), numbers(4, 7)], high: [numbers(5, 7), numbers(6, 7)] }],
});

const at = new Vector3(0.3, 0.6, 0.2), colorOf = (file: ReturnType<typeof pointsOf>, weights: number[]) => [...sampleProbes(file, weights, at, true, new Float32Array(6))].slice(0, 3);
const near = (a: readonly number[], b: readonly number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]!) < 1e-5, `${v} statt ${b[i]}`));

test("FA-E-55: Messpunkte und Türlicht einer Schicht bekommen je Kanal den Faktor, die andere bleibt, und zurück ist alles wie gebacken", () => {
  const file = pointsOf(), before = pointsOf(), tint = tintProbes(file);
  tint("a", BY);
  near(colorOf(file, [1, 0]), colorOf(before, [1, 0]).map((v, c) => v * BY[c]!));
  assert.deepEqual([file.probeData[1], file.doors[0]!.low[1]], [before.probeData[1], before.doors[0]!.low[1]]);
  // Farbe je Richtung: Der Mischer teilt durch die Form, sie ändert sich mit der Leuchtdichte nicht.
  const wall = (f: typeof file) => [...wallLight([f.doors[0]!.high[0]!], [1], new Float32Array(6))];
  near(wall(file).slice(3), wall(before).slice(3));
  tint("a", BY); // aus dem Original, nicht noch einmal obendrauf
  near(colorOf(file, [1, 0]), colorOf(before, [1, 0]).map((v, c) => v * BY[c]!));
  tint("a", NONE);
  assert.deepEqual(file, before);
});

test("FA-E-55: Ohne Farbe bekommt der Mischer je Kanal genau das Gewicht, mit Farbe das Gewicht mal Faktor, und mischt nur bei einer Änderung", async () => {
  const gpu = await createFakeGpu(), light = seatLight({ parts: new Map() });
  const file = { ...pointsOf(), room: "probe", base: 2, count: 1, height: 1, map: { size: 0, small: 0, corners: 0 }, entries: [], uv: new Float32Array(2), data: words(LIGHT_WIDTH * 2), mapData: words(0), smallData: words(0) } as unknown as LightFile;
  light.sit(file);
  const mixer = createMixer(gpu.renderer, file, light);
  mixer.set("a", 0.37);
  const { version } = mixer;
  mixer.tint("a", NONE); mixer.tint("b", NONE);
  assert.equal(mixer.version, version, "Faktor 1 ist keine Änderung");
  mixer.tint("b", BY);
  assert.equal(mixer.version, version + 1);
  assert.deepEqual(mixer.weights(), [0.37, 1], "Die Messpunkte lesen das Gewicht ohne Farbe");
  assert.deepEqual([NONE, BY].map((by) => layerFactor(new Vector3(), 0.37, by).toArray()), [[0.37, 0.37, 0.37], BY.map((v) => 0.37 * v)]);
  assert.throws(() => mixer.tint("c", BY), /bake\.layer-unknown/);
});
