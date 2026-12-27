// Neue Klänge für Professorenzimmer, Bibliothek und Magazin: Was man hören soll, als Zahl. Jede Prüfung trägt ihre Gegenprobe bei sich.
import assert from "node:assert/strict";
import { test } from "node:test";
import { filter, rmsOf } from "../dsp.ts";
import { brightness } from "../page/picture.ts";
import { renderBlock } from "./index.ts";
import { PAGE_FLIGHT } from "./magazin.ts";
import { KNOCKS } from "./professorenzimmer.ts";

const RATE = 48000, db = (x: number) => 20 * Math.log10(x + 1e-9);
const wave = (name: string, variant = 0) => renderBlock(name, variant).channels[0]!;
/** Pegel in dB zwischen zwei Sekunden */
const level = (x: Float32Array, from: number, to: number) => db(rmsOf([x.subarray(Math.round(from * RATE), Math.round(to * RATE))]));
const above = (x: Float32Array, hz: number) => filter(x.slice(), RATE, "high", hz);

/** Lautester Moment, größtes Loch bis zum Hinlegen und Rest danach, in Schritten von 50 ms */
function flight(x: Float32Array) {
  const row = Array.from({ length: 24 }, (_, i) => level(x, i * 0.05, (i + 1) * 0.05)), top = Math.max(...row), peak = row.indexOf(top) * 0.05;
  return { peak, hole: top - Math.min(...row.slice(row.indexOf(top), Math.round(PAGE_FLIGHT / 0.05))), rest: top - row.at(-1)! };
}
test("FA-E-52: Die Seite schwingt in der Mitte ihres Flugs am lautesten und liegt nach 0,9 s", () => {
  for (const v of [0, 1, 2]) {
    const { peak, hole, rest } = flight(wave("seite-fliegt", v));
    assert.ok(peak >= 0.3 && peak <= 0.5, `Fassung ${v}: am lautesten bei ${peak.toFixed(2)} s`);
    assert.ok(hole < 32, `Fassung ${v}: Loch von ${hole.toFixed(0)} dB vor dem Hinlegen`);
    assert.ok(rest > 40, `Fassung ${v}: nach dem Hinlegen klingt noch etwas nach`);
  }
  assert.ok(flight(wave("buch-blatt")).hole > 32, "Gegenprobe: das umgeschlagene Blatt liegt lange vor 0,9 s");
});

test("FA-E-52: Der Professor klopft jeden Schlag hörbar einzeln, der letzte kommt zu spät und zu leise", () => {
  for (const [v, knocks] of KNOCKS.entries()) {
    const x = above(wave("professor-klopft", v), 150), hits = knocks.map(([at]) => level(x, at, at + 0.03));
    for (const [i, [at]] of knocks.entries()) if (i) assert.ok(hits[i]! - level(x, at - 0.03, at - 0.005) > 5, `Fassung ${v}: Schlag ${i + 1} geht im vorigen unter`);
    assert.ok(knocks.at(-1)![0] - knocks.at(-2)![0] > 0.35 && Math.max(...hits) - hits.at(-1)! > 5, `Fassung ${v}: letzter Schlag`);
    assert.ok(level(x, 0.63, 0.66) < hits[0]! - 20, `Fassung ${v}: Gegenprobe, zwischen den Anläufen ist Ruhe`);
  }
});

test("FA-E-52: Das Eisengitter summt nach dem Schlag, auch auf kleinen Lautsprechern, und verstummt", () => {
  // Abstand zwischen Schlag und Nachklang, nur was über 250 Hz liegt
  const falls = (name: string, v = 0) => { const x = above(wave(name, v), 250); return level(x, 0, 0.1) - level(x, 0.5, 0.9); };
  for (const v of [0, 1]) {
    assert.ok(falls("gitter-faellt", v) < 26, `Fassung ${v}: ${falls("gitter-faellt", v).toFixed(0)} dB unter dem Schlag`);
    const x = wave("gitter-faellt", v);
    assert.ok(level(x, 0, 0.1) - level(x, 2.1, 2.4) > 40, `Fassung ${v}: Es summt zu lange`);
  }
  assert.ok(falls("gitter-zu") > 32, "Gegenprobe: das Gitter von heute summt nicht");
});

test("FA-E-52: Drei Bücherstapel knarren hörbar verschieden", () => {
  const bright = (name: string, v: number) => brightness(wave(name, v), RATE), [brett, leder, stapel] = [0, 1, 2].map((v) => bright("buecherstapel-knarrt", v)) as [number, number, number];
  assert.ok(leder > 1.4 * brett && leder > 1.4 * stapel, `Leder ist das hellste: ${[brett, leder, stapel].map(Math.round).join(", ")} Hz`);
  // Nur der ganze Stapel setzt sich mit einem dumpfen Schlag.
  const deep = (v: number) => { const x = filter(wave("buecherstapel-knarrt", v).slice(), RATE, "low", 150); return level(x, 0.48, 0.6); };
  assert.ok(deep(2) > deep(0) + 15 && deep(2) > deep(1) + 15, [0, 1, 2].map((v) => deep(v).toFixed(0)).join(", "));
});

/** Sekunden, in denen über 1500 Hz etwas aus dem Raumton herausragt */
function clinks(name: string): number[] {
  const { rate, channels } = renderBlock(name), x = filter(filter(channels[0]!.slice(), rate, "high", 1500), rate, "high", 1500), step = rate / 20;
  const row = Array.from({ length: Math.floor(x.length / step) }, (_, i) => db(rmsOf([x.subarray(i * step, (i + 1) * step)]))), usual = [...row].sort((a, b) => a - b)[row.length >> 1]!;
  return [...new Set(row.flatMap((v, i) => (v > usual + 12 ? [Math.floor(i / 20)] : [])))];
}
test("FA-E-52: Im Professorenzimmer klirren die Flaschen selten", () => {
  const at = clinks("raumton-professorenzimmer");
  assert.ok(at.length >= 2 && at.length <= 4, `Klirren in den Sekunden ${at.join(", ")}`);
  for (const [i, s] of at.entries()) if (i) assert.ok(s - at[i - 1]! >= 8, `zu dicht: ${at.join(", ")}`);
  assert.deepEqual(clinks("raumton-magazin"), [], "Gegenprobe: ein Raumton ohne Flaschen");
});
