import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import test from "node:test";
import { openLight, packLight, unpackLight } from "./codec.ts";
import { LIGHT_VERSION, LIGHT_WIDTH, packDirection, packRgb9e5, parseLight, PROBE_WIDTH, releaseLight, sections, unpackDirection, unpackRgb9e5, type LightHeader } from "./lightFile.ts";
import { plainLight } from "./plainLight.ts";

const SIZE = 32, HEAD: LightHeader = { version: LIGHT_VERSION, room: "saal", hashes: {}, layers: ["a", "b", "lampe"], base: 2, count: 2000, height: 2, map: { size: SIZE, small: SIZE / 2, corners: 5 }, probes: { min: [0, 0, 0], count: [2, 2, 2], spacing: 1 }, doors: [], entries: [], words: 0 };
const AT = sections(HEAD);
HEAD.words = AT.end + 40;

/** Je Schicht ein Stück: drei für die Ecken, zwei große Karten, eine kleine für die schaltbare */
const LAYERS = [[AT.data, 3, LIGHT_WIDTH], [AT.mapData, 2, SIZE], [AT.smallData, 1, SIZE / 2]] as const;
const PARTS = LAYERS.flatMap(([{ color, direction }, count, width], kind) => Array.from({ length: count }, (_, i) => { const n = color[1] / count; return { color: color[0] + i * n, direction: direction[0] + i * n, n, width, map: kind === 1, small: kind === 2 }; }));

/** Weicher Verlauf mit einer Kante. Rechts in der Karte liegt keine Insel, in Schicht b ist ein Eck ganz dunkel. */
function example(): Uint32Array {
  const words = new Uint32Array(HEAD.words), floats = new Float32Array(words.buffer);
  PARTS.forEach(({ color, direction, n, width, map, small }, part) => {
    for (let i = 0; i < n; i++) {
      const x = i % width, y = Math.floor(i / width), k = (x > 9 ? 0.02 : 3) * (1 + 0.3 * Math.sin(x / 7) + y / 60);
      if (map && x > 25) { words[direction + i] = packDirection(0, 0, 0, 0); continue; }
      // Eine ausgeschaltete Lampe lässt halbe Räume schwarz, auch mitten auf einer Insel.
      words[color + i] = (part % 2 && y === 0 && x < 4) || (small && x > 9) ? 0 : packRgb9e5(k, k * 0.5, k * 0.25);
      words[direction + i] = x % 5 ? packDirection(Math.sin(x / 9), -0.4, Math.cos(y), 0.7) : packDirection(0, 0, 0, 1);
    }
  });
  for (let i = 0; i < AT.uv[1]; i++) floats[AT.uv[0] + i] = 3.25 + i * 1.5;
  AT.probeData.forEach(([start, n]) => { for (let i = 0; i < n; i++) floats[start + i] = Math.sin(i) * 7; });
  for (let i = 0; i < 40; i++) words[AT.end + i] = (i * 7919) % 501;
  return words;
}

test("FA-E-33: Die gepackte Lichtdatei zeigt dasselbe Licht, höchstens 1,2 % daneben", async () => {
  const words = example(), file = await openLight(HEAD, new Uint8Array(gzipSync(packLight(HEAD, words))).buffer);
  PARTS.forEach((field, part) => {
    const { map } = field;
    for (let i = 0; i < field.n; i++) {
      if (map && i % SIZE > 25) continue;
      const was = unpackRgb9e5(words[field.color + i]!), is = unpackRgb9e5(file.words32[field.color + i]!), sum = was[0] + was[1] + was[2];
      was.forEach((v, c) => assert.ok(Math.abs(v - is[c]!) <= 0.012 * sum, `Schicht ${part}, Wert ${i}: ${is.join()} statt ${was.join()}`));
      const from = unpackDirection(words[field.direction + i]!), to = unpackDirection(file.words32[field.direction + i]!);
      from.forEach((v, c) => assert.ok(v === 0 ? to[c] === 0 : Math.abs(v - to[c]!) < 0.009, `Richtung ${i}: ${to.join()} statt ${from.join()}`));
    }
  });
  for (let i = 0; i < file.uv.length; i++) assert.equal(file.uv[i], 3.25 + i * 1.5);
  file.probeData.forEach((data) => { assert.equal(data.length, 8 * PROBE_WIDTH); data.forEach((v, i) => assert.ok(Math.abs(v - Math.sin(i) * 7) < 0.002 * Math.abs(v) + 1e-6)); });
  assert.deepEqual([...file.words32.subarray(AT.end)], [...words.subarray(AT.end)], "Verbindungen bleiben genau");
});

test("FA-E-33: Glattes Licht wird klein, und zweimal Packen gibt dieselben Bytes", () => {
  const words = example(), packed = packLight(HEAD, words);
  assert.ok(gzipSync(packed).length < 0.2 * words.byteLength, `${gzipSync(packed).length} von ${words.byteLength} Byte`);
  assert.deepEqual(packLight(HEAD, words), packed);
});

test("FA-E-33: Abgeschnittene und fremde Lichtdateien werden abgelehnt", async () => {
  const packed = packLight(HEAD, example()), whole = new Uint8Array(gzipSync(packed));
  await assert.rejects(openLight(HEAD, whole.slice(0, whole.length - 100).buffer));
  assert.throws(() => unpackLight(HEAD, packed.subarray(0, 100)), /light\.file-broken: .*saal/);
  await assert.rejects(openLight({ ...HEAD, version: 2 }, whole.buffer), /Fassung 2.*npm run licht/);
});

test("FA-E-33: Nach dem Freigeben bleiben die Messpunkte", async () => {
  const file = await openLight(HEAD, new Uint8Array(gzipSync(packLight(HEAD, example()))).buffer);
  releaseLight(file);
  assert.equal(file.words32.length + file.data.color.length + file.mapData.color.length + file.smallData.color.length, 0);
  assert.equal(file.probeData[0]!.buffer.byteLength, 8 * PROBE_WIDTH * 4, "hält den großen Speicher nicht fest");
});

test("FA-E-31, FA-E-33: Der Rechenfaden liest dieselbe Datei wie der direkte Weg und lehnt dieselben ab", async () => {
  const pack = () => new Uint8Array(gzipSync(packLight(HEAD, example()))).buffer;
  assert.deepEqual(parseLight(HEAD, await plainLight(HEAD, pack())), await openLight(HEAD, pack()));
  await assert.rejects(plainLight(HEAD, pack().slice(0, 100)));
  const strange = { ...HEAD, version: 2 }, bin = await plainLight(strange, pack());
  assert.throws(() => parseLight(strange, bin), /Fassung 2.*npm run licht/);
});
