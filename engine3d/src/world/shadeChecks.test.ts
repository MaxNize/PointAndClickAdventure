// Vertrag „Figur im Schatten“: Schema, Dateiregel und jeder Fehlercode einmal.
import assert from "node:assert/strict";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import { composeRooms } from "./room3d.ts";
import { checkShades } from "./shadeChecks.ts";
import { shade } from "./shadeSchema.ts";
import { worlds } from "./testWorld.ts";

const FILE = "world3d/foyer/effekte.json", base = { schemaVersion: 1, id: "foyer", frame: worlds.get("foyer")!.frame, assets: [{ id: "putto" }] };
const compose = (fragment: object, file = FILE) => composeRooms({ "world3d/foyer/base.json": base, [file]: { schemaVersion: 1, ...fragment } });
const DEF = { characters: [{ character: "testfigur", x: 600, y: 1000 }] } as unknown as Pick<Room, "characters">;
const DARK = { flag: "test.schatten" }, NOT = { not: DARK }, PLAYER = { actor: "player", when: DARK };
/** `code path` je Fund */
const find = (fragment: object) => {
  const { rooms, issues } = compose(fragment);
  assert.deepEqual(issues, []);
  return checkShades(rooms.get("foyer")!, DEF).map((i) => { assert.deepEqual([i.level, i.file], ["error", FILE]); return `${i.code} ${i.path}`; });
};
const dissolves = (when: object, actor = "player") => ({ dissolves: { weg: { actor, to: "staub", from: "oben", sec: 4 } }, signals: { weg: { when, drives: [{ do: "dissolve", dissolve: "weg" }] } } });
const snow = (figures?: number) => ({ emitters: { schnee: { effect: "snow", node: "anchor:putto", rate: 1, top: 3, area: [[0, 0], [100, 100]], ...(figures && { figures }) } } });

test("FA-E-96: `actor` und `when` sind Pflicht, `fear` ist frei, Unbekanntes wird abgelehnt", () => {
  const ok = (v: object) => shade.safeParse(v).success;
  assert.deepEqual([PLAYER, { ...PLAYER, fear: NOT }].map(ok), [true, true]);
  assert.deepEqual([{ actor: "player" }, { when: DARK }, { ...PLAYER, sec: 2 }, { ...PLAYER, fear: true }].map(ok), [false, false, false, false]);
});

test("FA-E-96: Einträge stehen nur in effekte.json, andere Raumdateien ohne sie bleiben ohne Fund", () => {
  const codes = (fragment: object) => compose(fragment, "world3d/foyer/presse.json").issues.map((i) => `${i.code} ${i.path}`);
  assert.deepEqual(codes({ shades: { eins: PLAYER } }), ["room3d.effects-only shades"]);
  assert.deepEqual(codes({ parts: {} }), []);
});

test("FA-E-96: Spielfigur und Figur des Raums ohne Fund, eine fremde Figur ist ein Fehler", () => {
  assert.deepEqual(find({ shades: { eins: PLAYER, zwei: { ...PLAYER, actor: "testfigur", fear: { flag: "test.angst" } } } }), []);
  assert.deepEqual(find({ shades: { eins: { ...PLAYER, actor: "niemand" } } }), ["shade.target-missing shades.eins.actor"]);
});

test("FA-E-96: Zwei Einträge für dieselbe Figur gelten nie zugleich", () => {
  assert.deepEqual(find({ shades: { eins: PLAYER, zwei: { ...PLAYER, when: { flag: "test.zwei" } } } }), ["shade.conflict shades.zwei"]);
  assert.deepEqual(find({ shades: { eins: PLAYER, zwei: { ...PLAYER, when: { all: [{ flag: "test.zwei" }, NOT] } } } }), []);
});

test("FA-E-96: Auflösen derselben Figur nur, wenn beides nie zugleich gilt", () => {
  const shades = { eins: PLAYER };
  assert.deepEqual(find({ shades, ...dissolves({ flag: "test.weg" }) }), ["shade.conflict shades.eins"]);
  assert.deepEqual(find({ shades, ...dissolves({ all: [{ flag: "test.weg" }, NOT] }) }), []);
  assert.deepEqual(find({ shades, ...dissolves({ flag: "test.weg" }, "testfigur") }), []);
  assert.deepEqual(find({ shades, ...dissolves({ all: Array.from({ length: 13 }, (_, i) => ({ flag: `test.f${i}` })) }) }), ["shade.conflict shades.eins"], "zu groß zum Durchprobieren");
});

test("FA-E-96: Kein Eintrag, wo Schnee auf Figuren liegen bleibt. Fällt er nur, geht es", () => {
  assert.deepEqual([find({ shades: { eins: PLAYER }, ...snow(0.5) }), find({ shades: { eins: PLAYER }, ...snow() })], [["shade.conflict shades.eins"], []]);
});

test("FA-E-96: `when` und `fear` fragen nie nach einer laufenden Sequenz oder ihrer Marke", () => {
  assert.deepEqual(find({ shades: { eins: { actor: "player", when: { all: [DARK, { flag: "szene.probe" }] }, fear: { not: { flag: "szene.probe.riss" } } } } }), ["room3d.invalid shades.eins.when", "room3d.invalid shades.eins.fear"]);
});
