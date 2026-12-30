// Zeitspiele in den Prüfungen der 3D-Fassung (FA-E-63, FA-E-66, FA-E-85): Folgen und ruhige Fassung führen in andere Räume, starten Gespräche und reißen die Farbwelt auf.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyContentIndex, type ContentIndex } from "@engine/core/content/load.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import { effectsIn, effectSources } from "../features/director/scenes/checkTimes.ts";
import { flowsOf } from "../features/director/scenes/flow.ts";
import { roomChanges } from "./roomChanges.ts";
import { timeWalk } from "./timeWalk.ts";

const OPEN: Effect = { type: "startTiming", timing: "spiel" }, go = (room: string): Effect => ({ type: "changeRoom", room, spawn: "start" });
const flag = (type: "setFlag" | "clearFlag", name: string): Effect => ({ type, flag: name });
type Lists = { solved?: Effect[]; boiled?: Effect[]; round?: object; calm?: Effect[] };

function content({ solved = [], boiled = [], round = {}, calm = [] }: Lists, use: Effect[] = [OPEN]): ContentIndex {
  const room = (id: string, verbs: object) => [id, { def: { id, hotspots: { "hotspot-kiste": { verbs } } }, svg: "", file: "" }];
  const def = { id: "spiel", kind: "beat", calm: "ruhig", rounds: [{ calm: "a", ...round }], boiled, solved };
  const talk = { id: "ruhig", start: "a", nodes: { a: { lines: [{ speaker: "player", text: "Hm." }], effects: calm } } };
  return { ...emptyContentIndex(), rooms: new Map([room("a", { use }), room("b", {}), room("c", {})] as never), dialogs: new Map([["ruhig", talk]] as never), timings: new Map([["spiel", { def, file: "" }]] as never) };
}
const ways = (c: ContentIndex) => roomChanges(c).map(({ from, to }) => `${from} ${to}`).sort();

test("FA-E-63: Ein Raumwechsel in „solved“ wird gefunden, mit Datei und Stelle, und die Liste danach geht in beiden Räumen weiter", () => {
  const found = content({ solved: [go("b")] }, [OPEN, go("c")]);
  assert.deepEqual(ways(found), ["a b", "a c", "b c"]);
  assert.equal(roomChanges(found).find(({ to }) => to === "b")!.where, "timings/spiel.json solved");
});

test("FA-E-85: Ein Raumwechsel im ruhigen Gespräch wird gefunden, auch der aus „solved“ danach", () => {
  assert.deepEqual(ways(content({ calm: [go("b")], solved: [go("c")] })), ["a b", "a c", "b c"]);
});

test("FA-E-63, FA-E-85: Ein offenes Zeitspiel lässt Zeit vergehen, und jede seiner Listen zählt zu den Effekten der Aktion", () => {
  const torn = (use: Effect[], lists: Lists = {}) => timeWalk(content(lists, use), new Set(["zeit.tag", "zeit.nacht"])).torn;
  assert.equal(torn([flag("clearFlag", "zeit.tag"), OPEN, flag("setFlag", "zeit.nacht")]).some((t) => t.endsWith("startTiming")), true);
  assert.deepEqual(torn([OPEN, flag("clearFlag", "zeit.tag"), flag("setFlag", "zeit.nacht")]), []);
  const list = [flag("clearFlag", "zeit.tag")], places: Lists[] = [{ solved: list }, { boiled: list }, { calm: list }, ...["before", "solved", "boiled"].map((part) => ({ round: { [part]: list } }))];
  for (const lists of places) assert.ok(torn([OPEN], lists).length > 0, JSON.stringify(lists));
  assert.ok(effectsIn([OPEN], content({})).some((e) => e.type === "startDialog" && e.dialog === "ruhig"));
  assert.ok(effectSources(content({ solved: [go("b")] })).some((v) => JSON.stringify(v).includes('"changeRoom"')));
});

test("FA-E-63: Kommt ein Zeitspiel in einer Szene doch vor, weiß niemand, wie lange sie dauert", () => {
  const scene = { ...content({}), cutscenes: new Map([["szene", { schemaVersion: 1, id: "szene", steps: [OPEN] }]]) } as unknown as ContentIndex;
  assert.deepEqual(flowsOf(scene, "cutscene", "szene").map((f) => f.open), [true]);
});

test("FA-E-66, FA-E-85: Beim Brauen zählen auch „early“ einer Zutat und jede Liste, ein ruhiges Gespräch gibt es nicht", () => {
  const brewing = (tray: object[], round: object, solved: Effect[] = []) => {
    const base = content({}), def = { id: "spiel", kind: "heat", calm: { flames: [0, 1], tauMs: 100 }, tray, rounds: [round], boiled: [], solved };
    return { ...base, timings: new Map([["spiel", { def, file: "" }]]) } as unknown as ContentIndex;
  };
  const list = [flag("clearFlag", "zeit.tag")], torn = (c: ContentIndex) => timeWalk(c, new Set(["zeit.tag"])).torn.length;
  assert.deepEqual([torn(brewing([{ item: "leim" }], {})), torn(brewing([{ item: "leim", early: list }], {})) > 0, torn(brewing([], { boiled: list })) > 0], [0, true, true]);
  assert.deepEqual(ways(brewing([], {}, [go("b")])), ["a b"]);
  assert.equal(effectsIn([OPEN], brewing([], {})).some((e) => e.type === "startDialog"), false);
});
