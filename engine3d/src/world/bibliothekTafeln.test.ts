// Die beiden Tafeln vor dem Magazin stimmen mit Raum und Text überein, verraten aber nichts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { AISLES, SHELVES } from "../../assets-src/lageplan/index.ts";
import { ROWS, SMALL, TITLE } from "../../assets-src/schild-magazin/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";

type Placed = { id: string; at: [number, number] };
const read = (path: string) => JSON.parse(readFileSync(`${ROOT}kapitel1/${path}.json`, "utf8"));
const look = (id: string): string => read("content/rooms/bibliothek/room").hotspots[id].verbs.look.map((e: { text: string }) => e.text).join(" ");

test("FA-E-40: Der Lageplan liegt genauso herum wie das Magazin", () => {
  const racks = (read("world3d/magazin/base").assets as Placed[]).filter((a) => a.id.startsWith("magazin-regal-")), drawn = AISLES.flatMap((aisle) => SHELVES.map((s) => ({ id: `magazin-regal-${aisle.sign.toLowerCase()}${s.no}`, x: aisle.x * 10 + s.x, back: s.y })));
  assert.equal(drawn.length, racks.length);
  const at = (id: string) => racks.find((r) => r.id === id)!.at, order = (list: typeof drawn, by: (d: (typeof drawn)[number]) => number) => [...list].sort((a, b) => by(a) - by(b)).map((d) => d.id);
  for (const back of new Set(drawn.map((d) => d.back))) {
    const row = drawn.filter((d) => d.back === back);
    assert.deepEqual(order(row, (d) => d.x), order(row, (d) => at(d.id)[0]), "von links nach rechts");
  }
  for (const a of drawn) for (const b of drawn) if (a.back > b.back) assert.ok(at(a.id)[1] < at(b.id)[1], `${a.id} steht hinter ${b.id}`);
});

test("FA-E-40: Auf dem Schild steht Wort für Wort, was Vita vorliest, und kein Beispiel mit der Lösung", () => {
  const plain = (s: string) => s.replace(/[„“]/g, "").replace(/\s+/g, " ").trim();
  const board = [TITLE, ...ROWS.map((row) => row.join(" ")), SMALL], heard = plain(look("hotspot-schild")).replace("Und ganz klein: ", "");
  assert.equal(plain(board.join(" ")), heard);
  assert.equal(ROWS.length, 3);
  for (const line of board) assert.doesNotMatch(line, /409|\bG\b|\b3\b/);
});
