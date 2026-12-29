// Bretter in den Prüfungen der 3D-Fassung (FA-E-68): Was nach dem Schließen läuft, führt in andere Räume und reißt die Farbwelt auf.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyContentIndex, type ContentIndex } from "@engine/core/content/load.ts";
import type { Board, Effect } from "@engine/core/schema/index.ts";
import { effectsIn } from "../features/director/scenes/checkTimes.ts";
import { roomChanges } from "./roomChanges.ts";
import { timeWalk } from "./timeWalk.ts";

const OPEN: Effect = { type: "openBoard", board: "ablage" }, go = (room: string): Effect => ({ type: "changeRoom", room, spawn: "start" });
const flag = (type: "setFlag" | "clearFlag", name: string): Effect => ({ type, flag: name });

function content(lists: Partial<Board>, use: Effect[] = [OPEN]): ContentIndex {
  const room = (id: string, verbs: object) => [id, { def: { id, hotspots: { "hotspot-kiste": { verbs } } }, svg: "", file: "" }];
  const def = { id: "ablage", solved: [], wrong: [], ...lists };
  return { ...emptyContentIndex(), rooms: new Map([room("a", { use }), room("b", {})] as never), boards: new Map([["ablage", { def, file: "" }]] as never) };
}
const LISTS: Record<string, (list: Effect[]) => Partial<Board>> = {
  solved: (solved) => ({ solved }), wrong: (wrong) => ({ wrong }),
  "limit.effects": (effects) => ({ limit: { count: 3, effects } }), "needs.else": (list) => ({ needs: { if: { flag: "leim" }, else: list } }),
};

test("FA-E-68: Ein Raumwechsel in jeder Liste des Bretts wird gefunden, mit Datei und Stelle, und die Liste danach geht in beiden Räumen weiter", () => {
  for (const [part, lists] of Object.entries(LISTS)) {
    const found = roomChanges(content(lists([go("b")]), [OPEN, go("c")]));
    assert.deepEqual(found.map(({ from, to }) => `${from} ${to}`).sort(), ["a b", "a c", "b c"], part);
    assert.equal(found.find(({ to }) => to === "b")!.where, `boards/ablage.json ${part}`);
  }
});

test("FA-E-68: Ein offenes Brett lässt Zeit vergehen, und was es auslöst, zählt zu den Effekten der Aktion", () => {
  const torn = (use: Effect[], solved: Effect[] = []) => timeWalk(content({ solved }, use), new Set(["zeit.tag", "zeit.nacht"])).torn;
  assert.deepEqual(torn([flag("clearFlag", "zeit.tag"), OPEN, flag("setFlag", "zeit.nacht")]).length, 1);
  assert.deepEqual(torn([OPEN, flag("clearFlag", "zeit.tag"), flag("setFlag", "zeit.nacht")]), []);
  assert.ok(torn([OPEN], [flag("clearFlag", "zeit.tag")]).length > 0);
  assert.ok(effectsIn([OPEN], content({ solved: [go("b")] })).some((e) => e.type === "changeRoom"));
});
