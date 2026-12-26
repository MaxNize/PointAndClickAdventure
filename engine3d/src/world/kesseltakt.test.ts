// Der Takt des Kessels zum Mitzählen (K1-R03): Wie deutlich hebt sich jeder Schlag ab, solange Vita rührt? Gerechnet mit den Klängen,
// Lautstärken und Flags des Spiels, ohne Orte und Nachhall.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { renderBlock } from "../features/sound/blocks/index.ts";
import { planRoom, type Cue } from "../features/sound/cues.ts";
import { filter, mix, rmsOf } from "../features/sound/dsp.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const RATE = 48000, SECONDS = 30, /** Fenster, in dem das Ohr einen Schlag hört (s) */ EAR = 0.05;
/** Darunter geben Notebooks und Handys kaum etwas wieder */
const SMALL_SPEAKER = 250;
const STIRS = ["zeit.s1w2", "k1.w2.freunde", "k1.r03.begonnen", "k1.r03.dominae-haelt"], T2 = "k1.r03.takt-2", T3 = "k1.r03.takt-3";
const { worlds, content } = loadGame(GAMES.kapitel1!), room = worlds.get("lehrsaal")!, cues = planRoom(room);
const db = (x: number) => 20 * Math.log10(x);

/** Was im Lehrsaal mit diesen Flags zusammen klingt, dazu die Zeitpunkte der Schläge */
function listen(flags: string[]): { sum: Float32Array; hits: number[] } {
  const drives = createRoomDrives(room, content.rooms.get("lehrsaal")!.def), sum = new Float32Array(SECONDS * RATE), on = (c: Cue) => drives.isOn("sounds", c.key);
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  for (const { def } of cues.loops.filter(on)) {
    const x = renderBlock(def.sound).channels[0]!;
    for (let i = 0; i < sum.length; i++) sum[i] = sum[i]! + def.gain * x[i % x.length]!;
  }
  const beats = cues.timed.filter(on);
  assert.equal(beats.length, 1, "beim Rühren schlägt nur der Kessel");
  const { sound, gain, at, phase } = beats[0]!.def, turn = 60 / room.phases[phase!]!.rpm;
  const hits = Array.from({ length: SECONDS / turn }, (_, k) => at!.map((share) => (k + share) * turn)).flat().filter((t) => t < SECONDS - 1);
  hits.forEach((t, n) => mix(sum, RATE, renderBlock(sound, n % 2).channels[0]!, t, gain));
  return { sum, hits };
}
/** Leisester Schlag gegen den Grund zwischen den Schlägen, im Mittel und an seiner lautesten Stelle (dB) */
function lift(sum: Float32Array, hits: number[]): { mean: number; worst: number } {
  const level = (from: number, seconds = EAR) => rmsOf([sum.subarray(Math.round(from * RATE), Math.round((from + seconds) * RATE))]);
  const beat = Math.min(...hits.map((t) => level(t))), ground = hits.flatMap((t) => Array.from({ length: 10 }, (_, i) => level(t + 0.4 + i * EAR)));
  return { mean: db(beat / Math.hypot(...ground) * Math.sqrt(ground.length)), worst: db(beat / Math.max(...ground)) };
}
const high = (x: Float32Array) => filter(filter(x.slice(), RATE, "high", SMALL_SPEAKER), RATE, "high", SMALL_SPEAKER);
const rounds: Record<string, string[]> = { eins: STIRS, zwei: [...STIRS, T2], drei: [...STIRS, T2, T3] };

test("FA-E-36: Beim Rühren hebt sich jeder Schlag des Kessels klar vom Blubbern ab, auch auf kleinen Lautsprechern", () => {
  for (const [name, flags] of Object.entries(rounds)) {
    // Vorher: 14,5 und 11 dB im Ganzen, 4 und 1,5 dB über 250 Hz
    const { sum, hits } = listen(flags), all = lift(sum, hits), small = lift(high(sum), hits);
    assert.ok(all.mean > 22 && all.worst > 14, `Runde ${name}: ${all.mean.toFixed(1)} und ${all.worst.toFixed(1)} dB`);
    assert.ok(small.mean > 19 && small.worst > 15, `Runde ${name}, über ${SMALL_SPEAKER} Hz: ${small.mean.toFixed(1)} und ${small.worst.toFixed(1)} dB`);
  }
  // Nach einem Fehler steht Schaum darüber. Mitzählen muss man trotzdem können.
  const { sum, hits } = listen([...STIRS, "k1.r03.schaum"]), small = lift(high(sum), hits);
  assert.ok(small.mean > 14 && small.worst > 11, `mit Schaum: ${small.mean.toFixed(1)} und ${small.worst.toFixed(1)} dB`);
});

test("FA-E-36: Ein Schlag des Kessels ist kurz, danach ist Pause", () => {
  for (const variant of [0, 1]) {
    const x = renderBlock("kessel-schlag", variant).channels[0]!, part = (from: number, to: number) => rmsOf([x.subarray(from * RATE, to * RATE)]);
    assert.ok(db(part(0.15, 0.3) / part(0, EAR)) < -25, `Fassung ${variant}: ${db(part(0.15, 0.3) / part(0, EAR)).toFixed(1)} dB`);
  }
});
