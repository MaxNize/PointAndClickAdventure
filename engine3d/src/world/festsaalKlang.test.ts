// Klang des Festsaals: Regen am Fenster in Woche 6, Stimmen der Gäste beim Fest, und beides tritt zurück, wenn es auf Worte ankommt.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { BLOCKS, renderBlock } from "../features/sound/blocks/index.ts";
import { planRoom } from "../features/sound/cues.ts";
import { filter, peakOf, rmsOf } from "../features/sound/dsp.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel1!), room = worlds.get("festsaal")!, { def } = content.rooms.get("festsaal")!, cues = planRoom(room);
const db = (x: number) => 20 * Math.log10(x + 1e-9);
const drives = (flags: string[]) => { const d = createRoomDrives(room, def); d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); return d; };
const running = (...flags: string[]) => { const d = drives(flags); return cues.loops.filter((c) => d.isOn("sounds", c.key)).map((c) => c.key).sort(); };
/** Mittlerer Pegel eines Eintrags im Raum (dB) */
const loud = (key: string) => { const { gain, sound } = room.sounds[key]!; return db(gain * BLOCKS[sound]!.level); };

const W6 = ["zeit.s1w6", "festsaal.betreten"], HANDED = [...W6, "k1.r07.uebergeben"], FEAST = ["zeit.s2w14", "k1.r07.uebergeben", "k1.r07.geloest", "k1.s2.w20"], TALK = "k1.s2.feier-gespraech";
const EXPECTED: [string, string[], string[]][] = [
  ["Woche 6, es regnet", W6, ["lampen", "regen"]],
  ["der Brief ist beim Falschen", [...W6, "k1.r07.beim-falschen"], ["lampen", "regen-leise"]],
  ["Salus hat seinen Brief", HANDED, ["lampen", "regen-leise"]],
  ["Salus geht", [...HANDED, "k1.r07.geht"], ["lampen", "regen-leise"]],
  ["nach dem Botengang", [...HANDED, "k1.r07.geloest", "rettung.salus"], ["lampen", "regen-leise"]],
  ["Fest", FEAST, ["lampen", "stimmen"]],
  ["Fest, ohne jeden Botengang", ["k1.s2.w20"], ["lampen", "stimmen"]],
  ["Fest, im Gespräch", [...FEAST, TALK], ["lampen", "stimmen-leise"]],
];
for (const [when, flags, expected] of EXPECTED) test(`FA-E-36: Festsaal, ${when}: genau diese Klänge laufen`, () => assert.deepEqual(running(...flags), expected));

test("FA-E-36: Im Festsaal hört man Regen genau dann, wenn man ihn sieht, und Gäste nur beim Fest", () => {
  for (const [when, flags] of EXPECTED) {
    const { shown } = drives(flags), keys = running(...flags), seen = (part: string) => (shown.get(`part:${part}`) ?? 0) > 0;
    assert.deepEqual([keys.some((k) => k.startsWith("regen")), keys.some((k) => k.startsWith("stimmen"))], [seen("aussicht-regen"), seen("fest")], when);
  }
});

test("FA-E-36: Wo es auf Worte ankommt, treten Regen und Stimmen zurück, ohne neu einzusetzen", () => {
  for (const key of ["regen", "stimmen"]) {
    assert.equal(room.sounds[key]!.sound, room.sounds[`${key}-leise`]!.sound);
    assert.ok(loud(key) - loud(`${key}-leise`) > 9 && loud(`${key}-leise`) < loud("lampen"), `${key}: ${loud(key)}, ${loud(`${key}-leise`)} dB`);
  }
  // Der Koffer geht zu: Das ist der Klang dieses Augenblicks.
  assert.ok(loud("koffer") > loud("regen-leise") + 25, `${loud("koffer")} dB`);
});

test("FA-E-36: Gespräche beim Fest nehmen die Stimmen gleich am Anfang zurück und geben sie am Ende wieder frei", () => {
  for (const id of ["feier-honor", "feier-regina"]) {
    const { steps } = content.cutscenes.get(id)!;
    assert.deepEqual([steps[0], steps.at(-1)], [{ type: "setFlag", flag: TALK }, { type: "clearFlag", flag: TALK }], id);
  }
});

/** Anteile je Oktave ab 60 Hz in dB, gemessen an den angenommenen Hörproben */
const ACCEPTED = { "regen-am-glas": [-22.7, -16.8, -11.2, -8.7, -8.6, -11.4, -17], "fest-stimmen": [-12.9, -9.9, -12.5, -9, -10.2, -15.4, -20.6] } as const;
function octaves(name: string): number[] {
  const { rate, channels } = renderBlock(name), all = rmsOf(channels), edges = [60, 125, 250, 500, 1000, 2000, 4000, 8000];
  const band = (low: number, high: number) => rmsOf(channels.map((c) => [0, 1].reduce<Float32Array>((x) => filter(filter(x, rate, "high", low), rate, "low", high), c.slice())));
  return edges.slice(1).map((high, i) => db(band(edges[i]!, high) / all));
}
const farthest = (heard: number[], wanted: readonly number[]) => Math.max(...wanted.map((v, i) => Math.abs(v - heard[i]!)));
test("FA-E-36: Regen und Stimmen im Festsaal haben die Klangfarbe der angenommenen Hörproben", () => {
  const rain = octaves("regen-am-glas"), feast = octaves("fest-stimmen");
  for (const [heard, name] of [[rain, "regen-am-glas"], [feast, "fest-stimmen"]] as const) assert.ok(farthest(heard, ACCEPTED[name]) < 1.5, `${name}: ${heard.map((v) => v.toFixed(1)).join(", ")}`);
  assert.ok(farthest(octaves("fenster-regen"), ACCEPTED["regen-am-glas"]) > 5, "Gegenprobe: der Regen im Lehrgang klingt anders");
});

test("FA-E-36: Der Regen steht gleichmäßig, beim Fest ragen einzelne Leute heraus", () => {
  const crest = (name: string) => { const { channels } = renderBlock(name); return peakOf(channels) / rmsOf(channels); };
  assert.ok(crest("regen-am-glas") < 7 && crest("fest-stimmen") > 11, `${crest("regen-am-glas").toFixed(1)}, ${crest("fest-stimmen").toFixed(1)}`);
});
