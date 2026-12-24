import assert from "node:assert/strict";
import test from "node:test";
import { FrameLog, KEPT_FRAMES } from "./frameMeter.ts";
import { busyTime } from "./gpuTime.ts";

const busy = (...passes: [number, number][]) => {
  const stamps = new Uint32Array(passes.flatMap(([a, b]) => [a, b].flatMap((ms) => { const ns = ms * 1e6; return [ns % 2 ** 32, Math.floor(ns / 2 ** 32)]; })));
  return Math.round(busyTime(stamps, passes.length, new Float64Array(passes.length), new Float64Array(passes.length)) * 1000) / 1000;
};

test("FA-E-33: Die GPU-Zeit zählt jeden Augenblick einmal, ohne Pausen und ohne Pässe, die nie liefen", () => {
  assert.equal(busy([10, 12], [12, 15]), 5);
  assert.equal(busy([10, 12], [20, 21]), 3, "Die Pause dazwischen zählt nicht");
  assert.equal(busy([10, 14], [12, 15], [11, 12]), 5, "Überlappung zählt einmal");
  assert.equal(busy([20, 21], [10, 12]), 3, "Die Reihenfolge ist gleich");
  assert.equal(busy([0, 0], [5000, 5002], [9, 8]), 2);
  assert.equal(busy(), 0);
});

test("FA-E-33: Mittel seit dem letzten Aufruf, das langsamste Hundertstel über alle Bilder im Gedächtnis", () => {
  const log = new FrameLog();
  for (let i = 0; i < 99; i++) log.add(10, 4);
  log.add(50, 4);
  log.addGpu(3, 8);
  const { fps, cpu, gpu, worst, interval } = log.summarize();
  assert.deepEqual([Math.round(interval * 10) / 10, Math.round(fps), cpu, gpu, worst], [10.4, 96, 4, 8, 50]);
  log.add(20, 6);
  const next = log.summarize();
  assert.deepEqual([next.interval, next.cpu, next.gpu], [20, 6, 8], "Der letzte Wert gilt noch kurz weiter");
  assert.equal(next.worst, 35, "Bei 101 Bildern zählen zwei");
  for (let i = 0; i < 3; i++) { log.add(10, 4); log.summarize(); }
  assert.ok(Number.isNaN(log.summarize().gpu), "Ohne neue Messung steht dort bald keine Zahl mehr");
});

test("FA-E-33: Eine verspätete GPU-Zeit landet nicht bei einem späteren Bild", () => {
  const log = new FrameLog();
  for (let i = 0; i < KEPT_FRAMES + 5; i++) log.add(10, 4);
  log.addGpu(2, 99);
  assert.ok(log.gpu.every(Number.isNaN));
});
