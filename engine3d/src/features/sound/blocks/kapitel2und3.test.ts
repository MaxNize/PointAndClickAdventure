// Klänge für Kapitel 2 und 3. Dieser Test prüft die Bausteine selbst, wann sie erklingen, `kapitel2und3Klang.test.ts`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { filter, peakOf, rmsOf } from "../dsp.ts";
import { brightness } from "../page/picture.ts";
import { BREAKS_AT, FADING, GROWS } from "./ausklang.ts";
import { BLOCKS, isLooping, renderBlock } from "./index.ts";
import { CELLAR } from "./kellerlabor.ts";
import { WARD_SOUNDS } from "./krankenfluegel.ts";

const db = (x: number) => 20 * Math.log10(x + 1e-12), ALL = { ...FADING, ...WARD_SOUNDS, ...CELLAR };
const takes = (name: string) => Array.from({ length: BLOCKS[name]!.variants ?? 1 }, (_, v) => renderBlock(name, v));
/** Pegel ab Sekunde `from` in dB */
const level = (x: Float32Array, from: number, seconds: number, rate = 48000) => db(rmsOf([x.subarray(Math.round(from * rate), Math.round((from + seconds) * rate))]));
const only = (name: string) => renderBlock(name).channels[0]!;

test("FA-E-36: Neue Klänge für Kapitel 2 und 3 sind sauber: endlich, ohne Knacken am Rand, ohne Gleichanteil, im Pegel", () => {
  for (const [name, block] of Object.entries(ALL)) for (const [v, { channels, rate }] of takes(name).entries()) for (const x of channels) {
    const peak = peakOf([x]), at = `${name}, Fassung ${v}`;
    assert.ok(x.every(Number.isFinite), at);
    assert.ok(peak < (name === "grollen-reisst-ab" ? 0.81 : 0.5), `${at}: Spitze ${peak}`);
    assert.ok(Math.abs(x.reduce((a, b) => a + b, 0) / x.length) < 0.01 * peak, `${at}: Gleichanteil`);
    if (isLooping(block) || name === "grollen-reisst-ab") continue;
    assert.ok(Math.abs(x[0]!) < 0.002 * peak && level(x, block.seconds - 0.03, 0.02, rate) < db(0.03 * peak), `${at}: reißt ab`);
  }
});

test("FA-E-36: Der Staub rieselt länger als jede Szene, und sein Ausklang schließt gleich laut an und wird nur weniger", () => {
  const run = only("staub-rieselt-b"), usual = db(rmsOf([run]));
  assert.ok(BLOCKS["staub-rieselt-b"]!.seconds > 12);
  for (const { channels: [end] } of takes("staub-setzt-sich-b")) {
    const steps = [0.1, 0.7, 1.3, 1.9].map((at) => level(end!, at, 0.5));
    assert.ok(Math.abs(steps[0]! - usual) < 4, `${steps[0]!.toFixed(1)} gegen ${usual.toFixed(1)} dB`);
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i]! < steps[i - 1]! - 1, steps.map((s) => s.toFixed(1)).join(", "));
  }
});

test("FA-E-36: Lied und Grollen enden mitten im Klang: Kurz davor ist es laut, kurz danach still", () => {
  const box = only("lied-bricht-ab-b"), roar = only("grollen-reisst-ab");
  assert.ok(level(box, BREAKS_AT - 0.05, 0.05) > db(peakOf([box])) - 30 && level(box, BREAKS_AT + 0.08, 0.3) < -100, "Spieldose");
  assert.ok(level(roar, GROWS - 0.2, 0.18) > level(roar, 0.2, 0.3) + 18, "Grollen wächst nicht");
  assert.ok(level(roar, GROWS - 0.05, 0.035) > level(roar, GROWS - 0.6, 0.3) - 2, "Grollen klingt vorher aus");
  assert.ok(Math.abs(roar.at(-1)!) < 0.002, "Grollen knackt");
});

/** Größter Abfall zwischen zwei Fenstern von 60 ms, solange der Klang noch hörbar ist (40 dB unter der Spitze) */
function steepest(x: Float32Array): number {
  const floor = db(peakOf([x])) - 40, count = Math.floor(x.length / 2880), at = Array.from({ length: count }, (_, i) => level(x, i * 0.06, 0.06));
  return Math.max(...at.slice(1).map((now, i) => (at[i]! > floor ? at[i]! - Math.max(now, floor - 20) : 0)));
}
test("FA-E-36: Weiche Klänge reißen auch mitten im Baustein nirgends ab", () => {
  // Nur Klänge ohne Schläge: Bei Zinn, Rohr und Schlucken fällt der Pegel von Natur aus so schnell.
  for (const name of ["tiefer-laut"]) for (const [v, { channels: [x] }] of takes(name).entries()) {
    assert.ok(steepest(x!) < 9, `${name}, Fassung ${v}: ${steepest(x!).toFixed(1)} dB`);
    for (const cut of [1.5, 3, 3.6]) assert.ok(steepest(x!.map((s, i) => (i < cut * 48000 ? s : 0))) > 12, `Gegenprobe: Abriss bei ${cut} s`);
  }
});

test("FA-E-36: Tiefe Klänge sind auch auf kleinen Lautsprechern noch da, und jeder Stoff klingt nach sich", () => {
  for (const name of ["tiefer-laut", "grollen-reisst-ab", "becken-schluckt", "rohr-klopft"]) for (const { channels: [x] } of takes(name)) {
    const small = filter(filter(x!.slice(), 48000, "high", 180), 48000, "high", 180), lost = db(rmsOf([x!])) - db(rmsOf([small]));
    assert.ok(lost < 18, `${name}: über 180 Hz fehlen ${lost.toFixed(1)} dB`);
  }
  const tone = (name: string) => { const c = renderBlock(name); return brightness(c.channels[0]!, c.rate); };
  assert.ok(tone("tiefer-laut") < tone("becken-gurgelt") && tone("schale-abgestellt") * 2 < tone("loeffel-klappert") && tone("bett-knarrt") * 3 < tone("leinen-raschelt"));
});
