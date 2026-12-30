// Die Dinge aus Kapitel 3: Lesbar ist auf ihnen nur, was der Text im Spiel nennt, und wo ein Raum fertig ist, steht keines mehr als grauer Klotz.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { STATIONS } from "../../assets-src/korridor-karte/plan.ts";
import { evalCondition, initialState } from "../../../src/engine/core/state/conditions.ts";
import { NAME } from "../../assets-src/plakette/index.ts";
import { NOTE } from "../../assets-src/zimmer-bett-zettel/index.ts";
import { LETTER, SHEET } from "../../assets-src/zimmer-tischbrief/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { greyExtras, hasModel, looseBodies } from "./greyExtras.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), { content } = game;
/** Räume mit Dingen aus Kapitel 3, dazu die, die dort noch als Graukasten stehen dürfen */
const ROOMS: Readonly<Record<string, readonly string[]>> = { korridor: [], zimmer: [], halle: ["halle-sockel"], buero: [], kellerfluegel: ["kellerfluegel-fackel"] };

/** Was Kapitel 3 selbst in den Raum stellt. In grauen Räumen stehen daneben noch Klötze aus Kapitel 2. */
const idsOf = (room: string) => new Set((JSON.parse(readFileSync(new URL(`../../kapitel3/world3d/${room}/beigabe.json`, import.meta.url), "utf8")) as { assets: { id: string }[] }).assets.map(({ id }) => id));

for (const [room, open] of Object.entries(ROOMS)) test(`FA-E-32: Im Raum „${room}“ steht kein Ding aus Kapitel 3 als Graukasten, das fertig sein soll`, () => {
  const ids = idsOf(room);
  assert.deepEqual(greyExtras(game, room).filter((id) => ids.has(id)), [...open].sort());
});

for (const room of Object.keys(ROOMS)) test(`FA-E-32: Im Raum „${room}“ passen die Klickkörper aus Kapitel 3 zu ihren Graukästen`, async () => {
  const ids = idsOf(room);
  const things = game.worlds.get(room)!.assets.filter(({ id }) => ids.has(id) && hasModel(id));
  assert.ok(things.length > 0, "keine Modelle gefunden");
  assert.deepEqual(await looseBodies(things), []);
});

test("FA-E-32: Auf der Plakette steht der Vorname und sonst nichts", () => {
  assert.equal(content.items.get("plakette")!.def.description, `„${NAME[0]}${NAME.slice(1).toLowerCase()}.“ Darunter ist Platz.`);
});

test("FA-E-32: Der Hausplan im Korridor nennt genau die Stationen vom Brett und aus Vitas Text", () => {
  const names = STATIONS.map(({ name }) => name), look = content.rooms.get("korridor")!.def.hotspots!["hotspot-karte"]!.verbs!.look!;
  const lines = look.flatMap((step) => (step.type === "say" ? [step.text] : []));
  assert.deepEqual(names, lines.map((line) => line.split(".")[0]));
  assert.deepEqual(names, content.boards.get("k3-weg")!.def.places!.map((place) => ("text" in place ? place.text : undefined)));
});

test("FA-E-32: Auf den Papieren im Zimmer steht Wort für Wort, was die Bücher vorlesen", () => {
  for (const [book, lines] of Object.entries({ "s5f-brief-tuer": LETTER, "s5f-blatt": SHEET, "s5f-zettel": NOTE })) {
    assert.equal(lines.join(" "), content.books.get(book)!.def.pages.map(({ text }) => text.replaceAll("\n", " ")).join(" "), book);
  }
});

/** Kästen eines Dings im Raum: je Achse x und z Anfang und Ende in Metern */
const footprints = (room: string, id: string) => {
  const { at, grey } = game.worlds.get(room)!.assets.find((asset) => asset.id === id)!, span = (px: number, mid: number, size: number) => [px / 200 + mid - size / 2, px / 200 + mid + size / 2] as const;
  return grey!.map(({ box, at: [x, , z] }) => ({ x: span(at![0], x, box[0]), z: span(at![1], z, box[2]) }));
};

test("FA-E-32: Der Kohlenschacht steht neben dem Weg und schneidet nichts im Kellerflügel", () => {
  const [shaft] = footprints("kellerfluegel", "kellerfluegel-schacht"), { def } = content.rooms.get("kellerfluegel")!;
  assert.ok(shaft!.x[0] > Math.max(...def.walkable.outer.map(([x]) => x)) / 200, "steht auf der begehbaren Fläche");
  assert.ok(shaft!.z[0] >= 5.7 && shaft!.z[1] <= 6.9, `ragt aus dem freien Streifen: z ${shaft!.z.join(" bis ")}`);
  const cut = game.worlds.get("kellerfluegel")!.assets.filter(({ id }) => id !== "kellerfluegel-schacht").filter(({ id }) => footprints("kellerfluegel", id).some(({ x, z }) => x[0] < shaft!.x[1] && x[1] > shaft!.x[0] && z[0] < shaft!.z[1] && z[1] > shaft!.z[0]));
  assert.deepEqual(cut.map(({ id }) => id), []);
});

test("FA-E-32: Kohlenschacht und Klickziel gibt es nur in der Nacht auf dem Umweg", () => {
  const { parts, hotspots } = content.rooms.get("kellerfluegel")!.def, both = ["k3.w4.nacht", "k3.r03.s2.umweg"];
  for (const cond of [parts!["k3-schacht"]!.visibleIf!, hotspots!["hotspot-schacht"]!.visibleIf!]) {
    const at = (flags: readonly string[]) => evalCondition(cond, { ...initialState(), flags: new Set([1, 2, 3].map((n) => `kapitel${n}.begonnen`).concat(flags)) });
    const shown = [[], both.slice(0, 1), both.slice(1), both].map(at);
    assert.deepEqual(shown, [false, false, false, true]);
  }
});
