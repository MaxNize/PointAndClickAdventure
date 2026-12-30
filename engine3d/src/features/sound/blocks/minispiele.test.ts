// Klänge der vier Minispiele in Kapitel 1. Sie stehen noch in keinem Raum, deshalb prüft dieser Test nur die Bausteine selbst.
import assert from "node:assert/strict";
import { test } from "node:test";
import { filter, mix, peakOf, rmsOf } from "../dsp.ts";
import { brightness } from "../page/picture.ts";
import { BREWING, DEW_AT, MUSHROOMS_AT } from "./brauen.ts";
import { BLOCKS, isLooping, renderBlock, RATE } from "./index.ts";
import { KETTLE, STROKE, TURN } from "./kesselspiele.ts";
import { KEY_TABLE } from "./legetisch.ts";

const db = (x: number) => 20 * Math.log10(x), wave = (name: string, variant = 0) => renderBlock(name, variant).channels[0]!;
const variants = (name: string) => Array.from({ length: BLOCKS[name]!.variants ?? 1 }, (_, v) => wave(name, v));
const part = (x: Float32Array, from: number, seconds: number) => rmsOf([x.subarray(Math.round(from * RATE), Math.round((from + seconds) * RATE))]);
const bright = (name: string) => variants(name).reduce((sum, x) => sum + brightness(x, RATE), 0) / variants(name).length;
/** Lautheit zur Sekunde, gemittelt über 20 ms */
const envelope = (x: Float32Array) => Array.from({ length: Math.floor(x.length / 960) }, (_, i) => rmsOf([x.subarray(i * 960, (i + 1) * 960)]));

test("FA-E-62, FA-E-63, FA-E-64, FA-E-66: Jede Fassung ist sauber: endlich, ohne Knacken am Rand, ohne Gleichanteil, im Pegel des Bausteins", () => {
  for (const [name, block] of Object.entries({ ...KETTLE, ...BREWING, ...KEY_TABLE })) for (const [v, x] of variants(name).entries()) {
    const peak = peakOf([x]), at = `${name}, Fassung ${v}`;
    assert.ok(x.every(Number.isFinite), at);
    assert.ok(peak < 0.5, `${at}: Spitze ${peak}`);
    assert.ok(Math.abs(x.reduce((a, b) => a + b, 0) / x.length) < 0.01 * peak, `${at}: Gleichanteil`);
    if (!isLooping(block)) assert.ok(Math.abs(x[0]!) < 0.002 * peak && Math.abs(x.at(-1)!) < 0.002 * peak && part(x, block.seconds - 0.03, 0.02) < 0.03 * peak, `${at}: reißt ab`);
  }
});

test("FA-E-63: Der nächste Schlag des Kessels bleibt klar, auch wenn man spät gerührt oder den Kessel getroffen hat", () => {
  // Spätester Treffer: 0,3 s nach dem Schlag, dazu 50 ms Weg auf den Bildschirm. Der nächste Schlag kommt nach 1 s.
  const LATE = 0.35, small = (x: Float32Array) => filter(filter(x.slice(), RATE, "high", 250), RATE, "high", 250);
  for (const name of ["holz-zieht-a", "holz-stoesst-an"]) for (const x of variants(name)) {
    const rest = new Float32Array(2 * RATE), beat = new Float32Array(2 * RATE);
    mix(rest, RATE, x, LATE, 1); mix(beat, RATE, wave("kessel-schlag"), 1, 0.65);
    const lift = db(part(small(beat), 1, 0.05) / (part(small(rest), 1, 0.05) + 1e-9));
    assert.ok(lift > 20, `${name}: nur ${lift.toFixed(1)} dB`);
  }
  assert.equal(BLOCKS["holz-zieht-a"]!.seconds, STROKE);
});

test("FA-E-64: Man hört, wie schnell gerührt wird, und Zinn klingt heller als Holz", () => {
  for (const [name, turn, other] of [["holz-ruehrt-langsam", TURN.calm, TURN.fast], ["holz-ruehrt-schnell", TURN.fast, TURN.calm]] as const) {
    const e = envelope(wave(name)), mean = e.reduce((a, b) => a + b, 0) / e.length;
    const pulse = (period: number) => Math.hypot(...[Math.cos, Math.sin].map((f) => e.reduce((sum, v, i) => sum + (v - mean) * f((2 * Math.PI * i * 0.02) / period), 0))) / e.length / mean;
    assert.ok(pulse(turn) > 0.1 && pulse(turn) > 3 * pulse(other), `${name}: ${pulse(turn).toFixed(2)} gegen ${pulse(other).toFixed(2)}`);
  }
  assert.ok(bright("holz-ruehrt-schnell") > 1.3 * bright("holz-ruehrt-langsam"));
  assert.ok(bright("zinn-schlaegt-an") > 3 * bright("holz-stoesst-an"));
});

test("FA-E-66: Der Sud wird mit jeder Stufe lauter und tiefer, und jede Zutat fällt hörbar an ihrer Stelle", () => {
  const steps = ["kessel-siedet", "sud-perlt", "sud-wallt"];
  for (const [a, b] of [[steps[0]!, steps[1]!], [steps[1]!, steps[2]!]] as const) assert.ok(BLOCKS[b]!.level > 1.3 * BLOCKS[a]!.level && bright(b) < bright(a), `${a}, ${b}`);
  for (const [name, times] of [["pilze-plumpsen", MUSHROOMS_AT], ["mondtau-tropft", DEW_AT]] as const) for (const x of variants(name)) for (const at of times.slice(1))
    assert.ok(part(x, at, 0.04) > 2 * part(x, at - 0.025, 0.02), `${name} bei ${at} s`);
});

test("FA-E-62: Am Geräusch hört man nicht, ob ein Stück richtig liegt, und das Leder dämpft es sofort", () => {
  for (const name of Object.keys(KEY_TABLE)) {
    const all = variants(name), loud = all.map((x) => db(rmsOf([x]))), tone = all.map((x) => brightness(x, RATE));
    assert.ok(Math.max(...loud) - Math.min(...loud) < 2, `${name}: ${loud.map((v) => v.toFixed(1)).join(", ")} dB`);
    assert.ok(Math.max(...tone) < 1.2 * Math.min(...tone), `${name}: ${tone.map(Math.round).join(", ")} Hz`);
    for (const x of all) assert.ok(part(x, 0.27, 0.02) < 0.03 * peakOf([x]), `${name}: klingt nach`);
  }
});
