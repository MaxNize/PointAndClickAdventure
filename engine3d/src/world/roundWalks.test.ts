// Schrittrunden in den Prüfungen der 3D-Fassung (FA-E-71, FA-E-72): Ihre Folgen führen in andere Räume, und ihre Figuren brauchen Zeit.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyContentIndex, type ContentIndex } from "@engine/core/content/load.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import { effectSources, effectsIn } from "../features/director/scenes/checkTimes.ts";
import { roomChanges } from "./roomChanges.ts";
import { timeWalk } from "./timeWalk.ts";

const STEP: Effect = { type: "stepRound", round: "gang" }, go = (room: string): Effect => ({ type: "changeRoom", room, spawn: "start" });
const WALK = { id: "gang", rule: "walk", tasks: {}, bell: { after: 3 }, onTime: [], late: [] }, POST = { id: "gang", rule: "post", tasks: {}, spotted: [] };
const LISTS: Record<string, (list: Effect[]) => object> = {
  "tasks.lampe.done": (done) => ({ ...WALK, tasks: { lampe: { done } } }), "bell.effects": (effects) => ({ ...WALK, bell: { after: 3, effects } }),
  onTime: (onTime) => ({ ...WALK, onTime }), late: (late) => ({ ...WALK, late }), spotted: (spotted) => ({ ...POST, spotted }),
};

function content(def: object, use: Effect[] = [STEP]): ContentIndex {
  const room = (id: string, verbs: object) => [id, { def: { id, hotspots: { "hotspot-kiste": { verbs } } }, svg: "", file: "" }];
  return { ...emptyContentIndex(), rooms: new Map([room("a", { use }), room("b", {})] as never), rounds: new Map([["gang", { def, file: "" }]] as never) };
}

test("FA-E-71, FA-E-72: Ein Raumwechsel in jeder Liste der Runde wird gefunden, mit Datei und Stelle", () => {
  for (const [part, lists] of Object.entries(LISTS)) {
    const all = content(lists([go("b")]), [STEP, go("c")]), found = roomChanges(all);
    // Entdeckt wird sie später, die Liste mit dem Schritt geht vorher in ihrem Raum zu Ende.
    assert.deepEqual(found.map(({ from, to }) => `${from} ${to}`).sort(), part === "spotted" ? ["a b", "a c"] : ["a b", "a c", "b c"], part);
    assert.equal(found.find(({ to }) => to === "b")!.where, `rounds/gang.json ${part}`);
    assert.ok(effectsIn([STEP], all).some((e) => e.type === "changeRoom" && e.room === "b"), part);
    assert.equal(effectsIn(effectSources(content(lists([go("b")]), [])), all).length, 1, part);
  }
});

test("FA-E-71: Ein Schritt lässt Zeit vergehen, und eine Farbwelt darf in keiner Liste offen bleiben", () => {
  const clear: Effect = { type: "clearFlag", flag: "zeit.tag" }, set: Effect = { type: "setFlag", flag: "zeit.nacht" };
  const torn = (def: object, use: Effect[]) => timeWalk(content(def, use), new Set(["zeit.tag", "zeit.nacht"])).torn;
  assert.equal(torn(WALK, [clear, STEP, set]).length, 1);
  assert.deepEqual(torn(WALK, [STEP, clear, set]), []);
  for (const [part, lists] of Object.entries(LISTS)) assert.ok(torn(lists([clear]), [STEP]).length > 0, part);
});
