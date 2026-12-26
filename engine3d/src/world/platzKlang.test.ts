// Klang am Platz: das Lied vom Bauern gegen Wind und Feuer, und die Feuer untereinander. Gerechnet mit den Klängen, Lautstärken und
// Orten des Spiels, ohne Richtung und Nachhall.
import assert from "node:assert/strict";
import test from "node:test";
import { HEARTHS, POSTS } from "../../assets-src/platz-huelle/plan.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { renderBlock } from "../features/sound/blocks/index.ts";
import { planRoom, type Cue } from "../features/sound/cues.ts";
import { filter, rmsOf } from "../features/sound/dsp.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const RATE = 48000, SECONDS = 48, /** Tonbereich des Lieds (Hz) */ LOW = 280, HIGH = 620;
const { worlds, content } = loadGame(GAMES.kapitel1!), room = worlds.get("platz")!;
const db = (x: number) => 20 * Math.log10(x);
type Place = readonly [number, number, number];
/** Wie in platz-huelle/index.ts: erst die Posten, dann die Schalen im Rücken der Klasse */
const FIRES = [...POSTS.map((p) => p.fire), ...HEARTHS].map(([x, y, z]): Place => [x, y + 1.06, z]);

/** Dauerklänge mit diesen Flags */
function playing(...flags: string[]): Cue[] {
  const drives = createRoomDrives(room, content.rooms.get("platz")!.def);
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  return planRoom(room).loops.filter((c) => drives.isOn("sounds", c.key));
}
/** Lautstärke an diesem Ort, mit der Entfernung wie im Mischpult */
function gainAt({ def }: Cue, ear: Place): number {
  if (!def.node) return def.gain;
  const fire = FIRES[Number(def.node.replace("emit:feuer-", "")) - 1]!, far = Math.hypot(...fire.map((v, i) => v - ear[i]!));
  return (def.gain * 4) / (4 + 0.7 * Math.max(0, far - 4));
}
function blend(cues: Cue[], ear: Place): Float32Array {
  const out = new Float32Array(SECONDS * RATE);
  for (const c of cues) { const x = renderBlock(c.def.sound).channels[0]!, gain = gainAt(c, ear); for (let i = 0; i < out.length; i++) out[i] = out[i]! + gain * x[i % x.length]!; }
  return out;
}
/** Üblicher Pegel im Tonbereich des Lieds: der mittlere von allen Zehntelsekunden */
function tuneLevel(x: Float32Array): number {
  const y = x.slice(), step = RATE / 10;
  for (let pass = 0; pass < 2; pass++) { filter(y, RATE, "high", LOW); filter(y, RATE, "low", HIGH); }
  return Array.from({ length: y.length / step }, (_, i) => rmsOf([y.subarray(i * step, (i + 1) * step)])).sort((a, b) => a - b)[y.length / step / 2]!;
}

test("FA-E-36: Am Platz erkennt man das Lied über Wind und Feuer, und es bleibt fern", () => {
  const cues = playing(), song = cues.filter((c) => c.key === "lied"), rest = cues.filter((c) => c.key !== "lied"), camera = room.cameras.standard!.position;
  assert.equal(song.length, 1);
  // Zwischen Kamera und Vita (EAR und HEAD in features/sound): am Tor und an der Brüstung
  for (const z of [5, 2]) {
    const ear = [19.2, 1.5, z].map((v, i) => camera[i]! + 0.45 * (v - camera[i]!)) as unknown as Place, tune = blend(song, ear), ground = blend(rest, ear);
    const over = db(tuneLevel(tune) / tuneLevel(ground)), whole = db(rmsOf([tune]) / rmsOf([ground]));
    // Vorher: rund 21 dB darunter
    assert.ok(over > 0 && over < 4, `Vita bei ${z} m: im Tonbereich ${over.toFixed(1)} dB über dem Grund`);
    assert.ok(whole < -2, `Vita bei ${z} m: im Ganzen ${whole.toFixed(1)} dB, das Lied muss leiser bleiben als Wind und Feuer zusammen`);
  }
  assert.ok(!playing("gebet.beginnt").some((c) => c.key === "lied"), "das Lied verstummt mit dem Gebet");
});

test("FA-E-36: Die Feuer am Platz knacken nicht im Gleichtakt", () => {
  const fires = playing().filter((c) => c.key.startsWith("feuer-")).map((c) => blend([c], [0, 0, 0]));
  assert.equal(fires.length, 4);
  for (const [i, a] of fires.entries()) for (const b of fires.slice(i + 1)) {
    const same = a.reduce((sum, v, k) => sum + v * b[k]!, 0) / a.length / rmsOf([a]) / rmsOf([b]);
    assert.ok(Math.abs(same) < 0.1, `zwei Feuer gleichen sich zu ${(100 * same).toFixed(0)} %`);
  }
});
