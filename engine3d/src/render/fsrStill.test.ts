// Rechnet nach, was im Stand aus einer geraden Kante wird: mit den Versätzen des Pakets und den Gewichten aus fsrProgram.ts, ohne Grafikeinheit.
import assert from "node:assert/strict";
import { test } from "node:test";
import { generateJitterSequence, getJitterPhaseCount } from "@pmndrs/upscaler";
import { FOLLOW, STEEP, STEEP_RIM, STILL_FRAMES, type History } from "./fsrProgram.ts";
import { UPSCALE } from "./quality.ts";

/** Lage der Messpunkte wie im Paket: Mitte des Bildpunkts der Innenauflösung, um den Versatz verschoben, gemessen in Bildpunkten der Ausgabe */
const samplesOf = (scale: number) => generateJitterSequence(getJitterPhaseCount(1 / scale)).map(([x, y]) => (at: readonly [number, number]) => {
  const near = (v: number, j: number) => { const center = Math.round(v * scale - 0.5 - j); return [-1, 0, 1].map((k) => (center + k + 0.5 + j) / scale - v); };
  return { dx: near(at[0], x), dy: near(at[1], y) };
});

/** So viel von einer Fläche rechts von `edge` sieht der Bildpunkt nach langem Stand, 0 bis 1. Rechnet wie das Sammelprogramm. */
function coverage(scale: number, at: readonly [number, number], edge: number, steep: number): number {
  let sum = 0, all = 0;
  const samples = samplesOf(scale);
  for (let frame = 0; frame < 10 * samples.length; frame++) {
    const { dx, dy } = samples[frame % samples.length]!(at), keep = Math.exp(frame / STILL_FRAMES), row = dy.reduce((s, d) => s + Math.exp(-steep * d * d), 0);
    for (const d of dx) { const w = Math.exp(-steep * d * d) * row * keep; all += w; if (at[0] + d > edge) sum += w; }
  }
  return sum / all;
}
/** Größter Unterschied zwischen Bildpunkten entlang einer senkrechten Kante, über viele Lagen der Kante */
function dots(scale: number, steep: number): number {
  let worst = 0;
  for (let k = 0; k < 8; k++) {
    const seen = Array.from({ length: 21 }, (_, y) => coverage(scale, [500.5, 700.5 + y], 500 + (k + 0.5) / 8, steep));
    worst = Math.max(worst, Math.max(...seen) - Math.min(...seen));
  }
  return worst;
}

test("FA-E-33: im Stand ist ein gerader Umriss in der Vorgabe des Spiels nicht gepunktet", () => {
  const rim = dots(UPSCALE.balanced, STEEP_RIM), flat = dots(UPSCALE.balanced, STEEP);
  assert.ok(rim < 0.15, `Unterschied längs des Umrisses ${rim.toFixed(3)}`);
  assert.ok(rim < flat * 0.6, `Mit dem Gewicht der Flächen wären es ${flat.toFixed(3)}, am Umriss sind es ${rim.toFixed(3)}`);
});

test("FA-E-33: nativ steht an einem geraden Umriss kein Muster, deshalb bleibt dort das scharfe Gewicht", () => {
  assert.ok(dots(UPSCALE.native, STEEP) < 1e-6);
});

/** Bilder des Pakets in Bewegung, so lang ist auch der kurze Verlauf (antialias.ts) */
const QUICK_FRAMES = 8;
/** Wie viel vom Unterschied der Verläufe je Bild ankommt, für ein Muster mit so vielen Schwingungen je Bildpunkt. Die Punkte liegen zwischen vier Bildpunkten und mitteln sie. */
const reply = (fx: number, fy: number) => {
  const c = (f: number, k: number) => Math.cos(Math.PI * f * k), ring = (k: number) => 4 * c(fx, 1) * c(fx, k) * c(fy, 1) * c(fy, k);
  return FOLLOW.inner * ring(1) + FOLLOW.outer * ring(3);
};

test("FA-E-33: Folgt der lange Verlauf dem kurzen, schaukelt sich kein Muster auf, und reine Helligkeit kommt ganz an", () => {
  const replies = Array.from({ length: 51 * 51 }, (_, i) => reply((i % 51) / 100, Math.floor(i / 51) / 100));
  assert.ok(Math.abs(reply(0, 0) - 1) < 1e-9, `reine Helligkeit ${reply(0, 0)}`);
  assert.ok(Math.min(...replies) >= -1e-9, `ein Muster bekommt ${Math.min(...replies).toFixed(3)}, jedes Bild verstärkt es`);
  assert.ok(Math.max(...replies) <= 1 + 1e-9);
});

/** Rückstand in Bildern in der Mitte einer Blende von 7,5 s bei 30 Bildern je Sekunde, auf einer Fläche ohne Zeichnung */
function behind(history: History): number {
  let slow = 0, quick = 0; const frames = 225, now = (i: number) => i / frames;
  for (let i = 1; i <= frames / 2; i++) {
    if (history === "folgt") slow += (quick - slow) * reply(0, 0);
    slow += (now(i) - slow) / (history === "kurz" ? QUICK_FRAMES : STILL_FRAMES);
    quick += (now(i) - quick) / QUICK_FRAMES;
  }
  return (now(Math.floor(frames / 2)) - slow) * frames;
}

test("FA-E-33: Blendet Licht, hinkt das Bild mit `folgt` höchstens drei Zehntel so weit nach wie mit `lang`", () => {
  const [lang, kurz, folgt] = (["lang", "kurz", "folgt"] as const).map(behind) as [number, number, number];
  assert.ok(lang > 25, `lang ${lang.toFixed(1)} Bilder`);
  assert.ok(folgt <= lang * 0.3 && folgt < kurz + 1, `folgt ${folgt.toFixed(1)} Bilder, kurz ${kurz.toFixed(1)}, lang ${lang.toFixed(1)}`);
});

/** Wie `dots`, aber Bild für Bild in einem kleinen Feld, mit kurzem Verlauf und der Korrektur daraus. Der kurze nimmt je Bild den nächsten Messpunkt, das ist ungünstiger als im Programm. */
function dotsWhile(history: History, scale: number, steep: number): number {
  const W = 9, H = 21, samples = samplesOf(scale); let worst = 0;
  for (let k = 0; k < 8; k++) {
    const edge = 500 + (k + 0.5) / 8, field = () => new Float64Array(W * H).fill(0.5), slow = field(), quick = field();
    const at = (g: Float64Array, x: number, y: number) => g[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]!;
    /** Punkt zwischen vier Bildpunkten */
    const tap = (g: Float64Array, x: number, y: number) => (at(g, Math.floor(x), Math.floor(y)) + at(g, Math.ceil(x), Math.floor(y)) + at(g, Math.floor(x), Math.ceil(y)) + at(g, Math.ceil(x), Math.ceil(y))) / 4;
    const ring = (g: Float64Array, x: number, y: number, r: number) => [-r, r].reduce((s, v) => s + tap(g, x - r, y + v) + tap(g, x + r, y + v), 0);
    for (let frame = 0; frame < 8 * samples.length; frame++) {
      const before = [slow.slice(), quick.slice()] as const, lag = (x: number, y: number) => [FOLLOW.outer, FOLLOW.inner].reduce((s, w, i) => s + w * (ring(before[1], x, y, 1.5 - i) - ring(before[0], x, y, 1.5 - i)), 0);
      for (let i = 0; i < W * H; i++) {
        const x = i % W, y = Math.floor(i / W), px = 496.5 + x, { dx, dy } = samples[frame % samples.length]!([px, 700.5 + y]); let sum = 0, all = 0;
        for (const e of dy) for (const d of dx) { const w = Math.exp(-steep * (d * d + e * e)); all += w; if (px + d > edge) sum += w; }
        const nearest = dx.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)), weight = all / Math.min(1, Math.PI / steep * scale * scale);
        slow[i]! += history === "folgt" ? lag(x, y) : 0;
        slow[i]! += (sum / all - slow[i]!) * Math.min(1, weight / STILL_FRAMES);
        quick[i]! += (Number(px + nearest > edge) - quick[i]!) / QUICK_FRAMES;
      }
    }
    for (let x = 2; x < W - 2; x++) { const line = Array.from({ length: H - 6 }, (_, y) => at(slow, x, y + 3)); worst = Math.max(worst, Math.max(...line) - Math.min(...line)); }
  }
  return worst;
}

test("FA-E-33: Auch solange Licht blendet, ist ein gerader Umriss nicht gepunktet", () => {
  const lang = dotsWhile("lang", UPSCALE.balanced, STEEP_RIM), folgt = dotsWhile("folgt", UPSCALE.balanced, STEEP_RIM);
  assert.ok(folgt < 0.15, `Unterschied längs des Umrisses ${folgt.toFixed(3)}, mit langem Verlauf ${lang.toFixed(3)}`);
});
