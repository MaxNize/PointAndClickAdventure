// Der Knall in Woche 6: Schlag, Glas, Stille, einzelne Scherben. Jede Prüfung trägt ihre Gegenprobe bei sich.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRoomDrives } from "../../../world/drives.ts";
import { loadGame } from "../../../world/loadGame.ts";
import { GAMES } from "../../../../tools/lib/games.mjs";
import { planRoom } from "../cues.ts";
import { filter, rmsOf } from "../dsp.ts";
import { KNEE } from "../mixer.ts";
import { loudness } from "../store.ts";
import { BLOCKS, renderBlock } from "./index.ts";
import { BANG, HUSH } from "./unfall.ts";

const RATE = 48000, STEP = RATE / 20, db = (x: number) => 20 * Math.log10(x + 1e-9);
const wave = (name: string) => renderBlock(name).channels[0]!;
const level = (x: Float32Array, from: number, to: number) => db(rmsOf([x.subarray(Math.round(from * RATE), Math.round(to * RATE))]));
/** Pegel je 50 ms ab Beginn der Stille */
const quiet = (x: Float32Array) => Array.from({ length: Math.floor((x.length - HUSH * RATE) / STEP) }, (_, i) => level(x, HUSH + i / 20, HUSH + (i + 1) / 20));
/** Anteil der Stille, in dem nichts zu hören ist: 60 dB unter dem Schlag */
const silent = (x: Float32Array) => quiet(x).filter((d) => d < level(x, 0, 0.2) - 60).length / quiet(x).length;

test("FA-E-36: Der Kolben birst mit Druck und Glas, danach ist es still bis auf einzelne Scherben", () => {
  const x = wave("kolben-birst"), bang = level(x, 0, 0.2), band = (from: number, to: number) => level(filter(filter(x.slice(), RATE, "low", to), RATE, "high", from), 0, 0.2);
  const parts = [band(20, 150), band(250, 2000), band(2000, 16000)];
  assert.ok(parts.every((part) => bang - part < 20), `Tiefe, Mitte und Glas: ${[bang, ...parts].map(Math.round).join(", ")} dB`);
  assert.ok(Math.max(...quiet(x)) < bang - 22 && silent(x) >= 1 / 3, "In der Stille ist zu viel los");
  for (const [at] of BANG.after) assert.ok(at > HUSH + 0.2 && level(x, at, at + 0.05) > -50, `Scherbe bei ${at} s`);
  assert.ok(silent(wave("stahltuer-zu")) < 1 / 3, "Gegenprobe: eine Stahltür klingt nach");
});

test("FA-E-36: Beim Unfall schweigt der Lehrsaal, vorher und nachher ist er zu hören", () => {
  const { worlds, content } = loadGame(GAMES.kapitel1!), room = worlds.get("lehrsaal")!, { loops, timed, switched } = planRoom(room);
  const heard = (...flags: string[]) => { const d = createRoomDrives(room, content.rooms.get("lehrsaal")!.def); d.sync({ flags: new Set(["zeit.s2w5", "k1.s2.w6", ...flags]), inventory: new Map() }, { snap: true }); return [...loops, ...timed, ...switched].map((c) => c.key).filter((k) => d.isOn("sounds", k)); };
  assert.deepEqual(heard("k1.r06.knall").filter((k) => !k.startsWith("laden")), ["unfall"]);
  for (const key of ["ofen", "planetenwerk", "kessel"]) assert.ok(heard().includes(key), `Gegenprobe: ${key}`);
});

test("FA-E-36: Der Knall ist das lauteste Geräusch im Lehrsaal und lässt der Mischung trotzdem Luft", () => {
  const { sounds } = loadGame(GAMES.kapitel1!).worlds.get("lehrsaal")!, power = (key: string) => sounds[key]!.gain * BLOCKS[sounds[key]!.sound]!.level;
  const others = Math.max(...Object.keys(sounds).filter((key) => key !== "unfall" && BLOCKS[sounds[key]!.sound]!.kind === "hit").map(power));
  assert.ok(db(power("unfall") / others) > 5, `nur ${db(power("unfall") / others).toFixed(1)} dB über dem Nächsten`);
  // Bei Lautstärke 0,7 bleibt gut ein Drittel bis zur Begrenzung für alles, was zugleich klingt. `npm run check -- klang` misst die ganze Mischung.
  assert.ok(power("unfall") * loudness({ muted: false, volume: 0.7 }) < 0.65 * KNEE, `${power("unfall")}`);
});
