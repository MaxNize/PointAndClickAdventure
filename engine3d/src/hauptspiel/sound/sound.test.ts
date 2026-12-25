// Klang der Eröffnung und des Abschieds (FA-E-40) als Rechnung, ohne Ton.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../../tools/lib/games.mjs";
import { createSoundBoard } from "../../features/sound/board.ts";
import { BLOCKS } from "../../features/sound/blocks/index.ts";
import { checkCues, planRoom } from "../../features/sound/cues.ts";
import { flowsOf } from "../../features/director/scenes/flow.ts";
import { loadGame } from "../../world/loadGame.ts";
import { cartAt, CUTS, lookAt } from "../opening/ride.ts";
import { ARRIVAL, CUES, LAST, partingAir, WIND } from "./farewell.ts";
import { airAt, ridePlan, treadAt } from "./ride.ts";
import { dueIn, towards } from "./timed.ts";

const { worlds, content } = loadGame(GAMES.hauptspiel!);
const known = { cutscenes: [...content.cutscenes.keys()], animations: [...content.characters.values()].flatMap((c) => Object.keys((c as { animations?: object }).animations ?? {})), items: [...content.items.keys()] };
/** Marken der Szene in szenen.json und ihre Dauer im Spielkern (s) */
const marksOf = (room: string, id: string) => worlds.get(room)!.scenes[id]!.marks as Record<string, number>, lasts = (id: string) => flowsOf(content, "cutscene", id)[0]!.t;
const cues = (room: string) => planRoom(worlds.get(room)!);
const airOf = (cut: (typeof CUTS)["lang"], t: number) => { const [x, y, z] = lookAt(cut, t).position; return airAt(cut, t, { x, y, z }, 3); };
const farOf = (cut: (typeof CUTS)["lang"], t: number) => { const [x, , z] = lookAt(cut, t).position, [cx, cz] = cartAt(cut, t); return Math.hypot(x - cx, z - cz); };

test("FA-E-40: sounds.json des Hauptspiels nennt nur, was es gibt und erklingt", () => {
  for (const [id, room] of worlds) assert.deepEqual(checkCues(room, content.rooms.get(id)!.def, known), [], id);
});
test("FA-E-40: Jedes Geräusch, das eine Szene ruft, steht in ihrem Raum", () => {
  const ride = Object.values(CUTS).flatMap((cut) => ridePlan(cut).flatMap(({ do: c }) => ("key" in c ? [c.key] : [])));
  for (const key of [...ride, "szene-insekt", "szene-tritt", "szene-knarrt"]) assert.ok(cues("vorplatz").named.has(key), key);
  for (const { scene, mark, key } of CUES) { const room = scene === LAST ? "vorplatz" : "zimmer"; assert.ok(cues(room).named.has(key) && marksOf(room, scene)[mark] !== undefined, `${scene}: ${mark}`); }
  for (const key of Object.keys(airOf(CUTS.lang, 0))) assert.ok(cues("vorplatz").loops.some((c) => c.key === key), key);
});
test("FA-E-40: Unter dem Zitat läuft ein Insekt, neben der Linse das Gefährt", () => {
  for (const [name, cut] of Object.entries(CUTS)) {
    const quote = treadAt(farOf(cut, cut.marks.ride - 1)), close = treadAt(Math.min(...Array.from({ length: 60 }, (_, i) => farOf(cut, cut.marks.ride + i * 0.4))));
    assert.ok(quote.insect.gain > 0.98 && quote.cart.gain < 0.2, `${name}: ${JSON.stringify(quote)}`);
    assert.ok(close.insect.gain < 0.02 && close.cart.gain > 0.98, `${name}: ${JSON.stringify(close)}`);
  }
  for (let far = 1; far < 300; far += 3) { const a = treadAt(far), b = treadAt(far + 3); assert.ok(b.insect.gain >= a.insect.gain && b.cart.gain <= a.cart.gain, `${far} m`); }
});
test("FA-E-40: Der Wind öffnet sich mit dem Abend und tritt unter dem Bauch und am Fenster zurück", () => {
  const cut = CUTS.lang, at = (t: number) => airOf(cut, t);
  assert.ok(at(17).wind > 2.5 * at(10).wind, "Blende auf");
  assert.ok(at(30).wind < 0.7 * at(20).wind, "unter dem Bauch");
  assert.ok(at(39).wind < 0.4 * at(20).wind && at(39)["szene-innen"] > 0.8, "am Fenster");
  assert.ok(at(44).wind > 0.95 && at(44)["szene-innen"] === 0, "Ankunft");
  for (let t = 0; t < 54; t += 0.05) assert.ok(Math.abs(at(t + 0.05).wind - at(t).wind) < 0.06, `${t.toFixed(1)} s springt`);
});
test("FA-E-40: Das Incendium summt gleichmäßig und kaum hörbar, nichts daran wirkt lebendig", () => {
  const { gain } = worlds.get("vorplatz")!.sounds.incendium!, clip = BLOCKS["glut-summt"]!.render({ rate: 8000, length: 72000, variant: 0, rng: () => 0.5 })[0]!;
  assert.ok(20 * Math.log10(gain * BLOCKS["glut-summt"]!.level) < -48, "zu laut");
  const loud = Array.from({ length: 17 }, (_, i) => Math.sqrt(clip.subarray(i * 4000, i * 4000 + 8000).reduce((s, v) => s + v * v, 0) / 8000));
  assert.ok(Math.max(...loud) / Math.min(...loud) < 1.02, "der Ton pulsiert");
});
test("FA-E-40: Der Schnitt bricht Wind, Glocke und Ton ab, solange sie klingen", () => {
  const marks = marksOf("vorplatz", LAST), cut = lasts(LAST), parting = CUES.filter((c) => c.scene === LAST), ends = parting.map(({ mark, key }) => marks[mark]! + BLOCKS[worlds.get("vorplatz")!.sounds[key]!.sound]!.seconds);
  assert.ok(ends.at(-1)! > cut + 1 && ends[1]! > cut, "beim Schnitt muss noch etwas klingen");
  assert.ok(parting.every(({ mark }) => marks[mark]! < cut) && partingAir(cut - marks[WIND]!) > 1.69 && partingAir(0) === 1);
  assert.ok(Object.values(marksOf("zimmer", ARRIVAL)).every((t) => t <= lasts(ARRIVAL)), "die Tür fällt zu, bevor die Szene endet");
});
test("FA-E-40: Ein Sprung holt keine Geräusche nach und bricht laufende ab", () => {
  const list = [{ at: 1, do: "a" }, { at: 1.02, do: "b" }];
  assert.deepEqual([dueIn(list, 0.99, 1.02), dueIn(list, 1.02, 1.05), dueIn(list, 0, 5)], [["a", "b"], [], []]);
  const board = createSoundBoard(), stopped: number[] = [], heard: string[] = [], voice = { setGain() {}, setRate() {}, stop: (s = 0) => void stopped.push(s) };
  const play = ({ key }: { key: string }) => { heard.push(key); return voice; };
  board.play({ key: "a" }); board.flush(0, play);
  board.play({ key: "b" }); board.hush(); board.play({ key: "c" }); board.flush(1, play);
  assert.deepEqual([heard, stopped.length], [["a", "c"], 1]);
});
test("FA-E-40: Szenenklänge schweigen ohne Szene, alles andere bleibt, wie es in sounds.json steht", () => {
  const board = createSoundBoard();
  assert.deepEqual([board.level("szene-innen"), board.level("wind"), board.atCamera], [0, 1, false]);
  const stop = board.lead({ atCamera: true, level: (k) => (k === "wind" ? 0.3 : undefined) });
  assert.deepEqual([board.level("wind"), board.level("gras"), board.atCamera], [0.3, 1, true]);
  stop();
  assert.equal(board.level("wind"), 1);
});
test("FA-E-40: Was sehr fern ist, kommt aus seiner Richtung", () => {
  const { at, gain } = towards({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -200 }, 30);
  assert.ok(Math.abs(at.z + 30) < 1e-9 && Math.abs(gain - 5.55) < 0.01);
});
