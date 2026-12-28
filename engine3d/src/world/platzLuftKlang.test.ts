// Die Luft am Platz: Im Tor reißen draußen und das ferne Lied mit dem Tageslicht ab, nachts bleibt nur ein wenig Wind, und am Tag setzt selten eine Wache ihre Lanze auf. Gespielt in der echten Regie.
import assert from "node:assert/strict";
import test from "node:test";
import { MID } from "../../assets-src/platz-huelle/plan.ts";
import { direct } from "../features/director/scenes/testScenes.ts";
import { lookOf, type Key } from "../features/director/track.ts";
import { BLOCKS, renderBlock } from "../features/sound/blocks/index.ts";
import { passed, planRoom } from "../features/sound/cues.ts";
import { filter, peakOf, rmsOf } from "../features/sound/dsp.ts";
import { createRoomDrives } from "./drives.ts";
import { content, roomOf, worlds } from "./kapitel1Stage.ts";
import { playWorld } from "./testPassages.ts";

type V3 = readonly [number, number, number];
const ROOM = "platz", SCENE = "platz-ankunft", FIRES = ["feuer-1", "feuer-3", "feuer-5", "feuer-6"], DAY = [...FIRES, "incendium", "lied", "wind"], room = worlds.get(ROOM)!, { loops, timed } = planRoom(room);
const marks = room.scenes[SCENE]!.marks as Record<string, number>;
/** So lange verklingt ein Dauerklang, dessen Drive ausgeht (`fade` in features/sound/index.ts) */
const FADE = 0.6;
const db = (x: number) => 20 * Math.log10(x + 1e-9);
/** Mittlerer Pegel eines Eintrags ohne Abstand (dB) */
const loud = (key: string) => { const { gain, sound } = room.sounds[key]!; return db(gain * BLOCKS[sound]!.level); };

const NIGHT = ["platz.betreten", "gebet.beginnt", "gebet.gesprochen", "k1.s2.nacht"];
const EXPECTED: [string, string[], string[]][] = [
  ["draußen vor dem Tor", [`szene.${SCENE}`], ["draussen", "incendium", "lied"]],
  ["im Tor", [`szene.${SCENE}`, `szene.${SCENE}.im-tor`], ["incendium"]],
  ["der Blick hebt sich", [`szene.${SCENE}`, `szene.${SCENE}.im-tor`, `szene.${SCENE}.auf-dem-platz`], [...FIRES, "incendium", "lied"]],
  ["auf dem Platz", ["platz.betreten"], DAY],
  ["im Gebet", ["platz.betreten", "gebet.beginnt"], DAY.filter((k) => k !== "lied")],
  ["in der Nacht", NIGHT, ["incendium", "wind-nacht"]],
  ["nach dem Schnitt auf Schwarz", [...NIGHT, "k1.s2.schwarz"], []],
];
for (const [when, flags, expected] of EXPECTED) test(`FA-E-36: Platz, ${when}: genau diese Klänge laufen`, () => {
  const drives = createRoomDrives(room, roomOf(ROOM));
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  assert.deepEqual(loops.filter((c) => drives.isOn("sounds", c.key)).map((c) => c.key).sort(), expected);
});

/** Anteil des Bilds, in dem Tageslicht auf dem Boden im Tor liegt */
function daylight(t: number): number {
  const { position: lamp, target, angle } = room.lights.torlicht as unknown as { position: V3; target: V3; angle: number }, path = (room.scenes[SCENE]!.shots[0] as unknown as { path: Key[] }).path;
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: V3): V3 => { const l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const { position: eye, target: to, fov } = lookOf([path], t), ahead = unit(sub(to, eye)), right = unit(cross(ahead, [0, 1, 0])), up = cross(right, ahead), k = Math.tan((fov * Math.PI) / 360), beam = unit(sub(target, lamp));
  let lit = 0;
  for (let j = 0; j < 36; j++) for (let i = 0; i < 64; i++) {
    const v = k * (1 - (2 * j + 1) / 36), h = (k * ((2 * i + 1) / 64 - 1) * 16) / 9, way = ahead.map((a, n) => a + v * up[n]! + h * right[n]!), far = -eye[1] / way[1]!;
    const p: V3 = [eye[0] + far * way[0]!, 0, eye[2] + far * way[2]!];
    // Der Gang ist 4,6 m breit.
    if (far > 0 && Math.abs(p[0] - MID) < 2.3 && dot(unit(sub(p, lamp)), beam) > Math.cos((angle * Math.PI) / 180)) lit++;
  }
  return lit / (36 * 64);
}
test("FA-E-36: Im Tor reißt der Klang von draußen genau dann ab, wenn das Tageslicht aus dem Bild geht", () => {
  const cut = marks["im-tor"]!, full = daylight(0), left = (t: number) => daylight(t) / full;
  assert.ok(full > 0.35, `am Anfang ${(100 * full).toFixed(0)} % des Bilds hell`);
  assert.ok(left(cut - 1) > 0.75, `eine Sekunde davor noch ${(100 * left(cut - 1)).toFixed(0)} %`);
  assert.ok(left(cut) > 0.25 && left(cut) < 0.5, `beim Abreißen noch ${(100 * left(cut)).toFixed(0)} %`);
  assert.ok(left(cut + FADE) > 0.02 && left(cut + FADE + 0.3) < 0.02, `verklungen bei ${(100 * left(cut + FADE)).toFixed(0)} %`);
});

/** Der Platz in der echten Regie. `heard`: Einschalten (+) und Ausschalten (−) je Dauerklang, mit Zeit seit dem Betreten */
function enter(t: { after(fn: () => void): void }, flags: readonly string[] = []) {
  const game = direct(t, playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] })), { runtime, stage } = game;
  // Wie app/startGame.ts
  for (const event of ["cutsceneStarted", "cutsceneEnded", "flagChanged"] as const) runtime.events.on(event, () => stage.sync(runtime.state));
  for (const f of ["kapitel1.begonnen", "zeit.s1w1", ...flags]) runtime.setFlag(f);
  let now = 0, before = new Set<string>();
  const heard: { key: string; on: boolean; at: number }[] = [], keys = () => [...before].sort();
  const run = (sec: number, until = () => false) => {
    for (let i = 0; i < Math.round(sec * 60) && !until(); i++) {
      game.step();
      if (stage.active.id !== ROOM) continue;
      const next = new Set(loops.filter((c) => stage.active.drives.isOn("sounds", c.key)).map((c) => c.key));
      now += 1 / 60;
      for (const { key } of loops) if (next.has(key) !== before.has(key)) heard.push({ key, on: next.has(key), at: now });
      before = next;
    }
  };
  game.go(ROOM, "aus-dem-tor");
  run(10, () => stage.active.id === ROOM);
  return { game, run, heard, keys, playing: () => runtime.state.cutscenes.includes(SCENE), of: (key: string) => heard.filter((h) => h.key === key).map((h) => `${h.on ? "+" : "-"}${h.at.toFixed(1)}`) };
}
test("FA-E-36: Bei der Ankunft klingt es erst draußen, dann bricht es mit dem Lied ab, das Lied kommt mit dem Blick auf den Platz zurück und der Wind nach der Szene", (t) => {
  const { run, keys, playing, of, heard } = enter(t);
  run(60, () => !playing() && heard.some((h) => h.key === "wind"));
  assert.deepEqual([of("draussen"), of("feuer-5"), of("incendium"), of("lied")], [["+0.0", `-${marks["im-tor"]!.toFixed(1)}`], [`+${marks["auf-dem-platz"]!.toFixed(1)}`], ["+0.0"], ["+0.0", `-${marks["im-tor"]!.toFixed(1)}`, `+${marks["auf-dem-platz"]!.toFixed(1)}`]]);
  assert.equal(of("wind").length, 1);
  assert.ok(heard.find((h) => h.key === "wind")!.at > 20);
  assert.deepEqual(keys(), DAY);
});
test("FA-E-36: Wer die Ankunft überspringt, hört sofort den Platz und nichts mehr von draußen", (t) => {
  for (const [sec, lied] of [[1, ["+0.0"]], [5, ["+0.0", "-3.0", "+5.0"]], [13, ["+0.0", "-3.0", "+11.0"]]] as const) {
    const { game, run, keys, playing, of } = enter(t);
    run(sec);
    assert.ok(playing(), `${sec} s`);
    game.skip();
    run(1);
    assert.ok(!playing());
    assert.deepEqual([keys(), of("draussen").length, of("wind").length, of("lied")], [DAY, 2, 1, lied], `${sec} s`);
  }
});
test("FA-E-36: Wer mitten auf dem Platz lädt oder in den Raum zurückkehrt, hört ihn ohne die Ankunft", (t) => {
  const { game, run, keys, of } = enter(t, ["platz.betreten"]);
  run(5);
  assert.deepEqual([keys(), of("draussen")], [DAY, []]);
  game.go("lehrgang", "von-platz");
  run(3);
  game.go(ROOM, "aus-dem-tor");
  run(5);
  assert.deepEqual([keys(), of("draussen"), of("wind")], [DAY, [], ["+0.0"]]);
});

/** Anteile je Oktave ab 60 Hz in dB, gemessen an den angenommenen Hörproben */
const ACCEPTED = { "tor-stille-a-bricht-ab": [-37.4, -23.8, -14.5, -10.4, -8.2, -7.6, -17.6], "nacht-platz-a-nur-wind": [-10.7, -8, -8.8, -12.1, -17.6, -25.2, -34.1], "lanze-setzt-auf": [-45.5, -30.7, -22.3, -12.1, -7, -7.4, -17.5] };
test("FA-E-36: Draußen vor dem Tor, die Nacht am Platz und die Lanze haben die Klangfarbe der angenommenen Hörproben", () => {
  const edges = [60, 125, 250, 500, 1000, 2000, 4000, 8000];
  for (const [name, wanted] of Object.entries(ACCEPTED)) {
    const { rate, channels } = renderBlock(name), all = rmsOf(channels);
    const heard = edges.slice(1).map((high, i) => db(rmsOf(channels.map((c) => [0, 1].reduce<Float32Array>((x) => filter(filter(x, rate, "high", edges[i]!), rate, "low", high), c.slice()))) / all));
    assert.ok(Math.max(...wanted.map((v, i) => Math.abs(v - heard[i]!))) < 2.5, `${name}: ${heard.map((v) => v.toFixed(1)).join(", ")}`);
  }
});
test("FA-E-36: Draußen ragen die Krähen heraus und kommen oft genug, die Nacht ist leiser als der Tag", () => {
  const { rate, channels } = renderBlock("tor-stille-a-bricht-ab"), usual = rmsOf(channels), sec = channels[0]!.length / rate, tenth = rate / 10;
  assert.ok(peakOf(channels) / usual > 9, `Spitze ${(peakOf(channels) / usual).toFixed(1)}`);
  const levels = Array.from({ length: Math.floor(sec * 10) }, (_, i) => rmsOf(channels.map((c) => c.subarray(i * tenth, (i + 1) * tenth)))), loudAt = levels.flatMap((v, i) => (v > 1.5 * Math.min(...[1, 2, 3, 4, 5].map((k) => levels.at(i - k)!)) ? [i / 10] : []));
  // Die Schleife setzt irgendwo ein und läuft nur bis zum Abreißen.
  for (const [i, s] of loudAt.entries()) assert.ok((loudAt[i + 1] ?? loudAt[0]! + sec) - s < marks["im-tor"]!, `keine Krähe nach ${s} s`);
  assert.ok(loud("draussen") > loud("wind") + 3 && loud("wind-nacht") < loud("wind") - 6, `${loud("draussen")}, ${loud("wind")}, ${loud("wind-nacht")}`);
});

const LANCE = ["lanze", "lanze-wieder"];
test("FA-E-36: Am Platz setzt alle zwei Minuten fern eine Lanze auf, zweimal kurz nacheinander, wie in der Hörprobe", () => {
  assert.deepEqual(timed.map((c) => c.key), LANCE);
  const drives = createRoomDrives(room, roomOf(ROOM)), times: { key: string; at: number }[] = [], turnsAt = () => drives.phase("klang-wache").turns;
  drives.sync({ flags: new Set(["platz.betreten"]), inventory: new Map() }, { snap: true });
  for (let i = 0, before = turnsAt(); i < 300 * 30; i++) {
    drives.update(1 / 30);
    const now = turnsAt();
    for (const { key, def } of timed) if (drives.isOn("sounds", key) && def.at!.some((at) => passed(before, now, at))) times.push({ key, at: i / 30 });
    before = now;
  }
  assert.deepEqual(times.map((x) => x.key), [...LANCE, ...LANCE, ...LANCE].slice(0, times.length));
  assert.ok(times.length >= 4 && Math.abs(times[1]!.at - times[0]!.at - 2.7) < 0.1 && Math.abs(times[2]!.at - times[0]!.at - 120) < 0.1, JSON.stringify(times));
});
test("FA-E-36: In Ankunft, Gebet, Gespräch und Nacht bleibt die Lanze still, und was schon klingt, ist bald verklungen", () => {
  const on = (...flags: string[]) => { const d = createRoomDrives(room, roomOf(ROOM)); d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); return LANCE.filter((k) => d.isOn("sounds", k)); };
  for (const flags of [["platz.betreten"], ["platz.betreten", "gebet.beginnt", "gebet.vorbei", "gebet.gesprochen"]]) assert.deepEqual(on(...flags), LANCE);
  for (const flags of [[`szene.${SCENE}`], ["szene.gebet"], ["szene.gebet", "gebet.beginnt", "gebet.vorbei", "gebet.gesprochen"], ["gebet.beginnt"], ["gebet.beginnt", "gebet.vorbei"], NIGHT]) assert.deepEqual(on(...flags), [], flags.join(", "));
  for (const variant of [0, 1]) { const { rate, channels } = renderBlock("lanze-setzt-auf", variant), part = (from: number, to: number) => peakOf(channels.map((c) => c.subarray(from * rate, to * rate))); assert.ok(db(part(1, 2.7) / part(0, 1)) < -40, `Fassung ${variant}: ${db(part(1, 2.7) / part(0, 1)).toFixed(0)} dB`); }
  // Weit weg: leiser als Vitas Schritte
  assert.ok(loud("lanze") < loud("boden") - 3, `${loud("lanze")}, ${loud("boden")}`);
});
