// Prüfwerkzeuge der 3D-Fassung sehen in die Effektlisten einer Waage hinein (FA-E-67): Raumwechsel, Farbwelten und Abläufe der Szenen.
import test from "node:test";
import assert from "node:assert/strict";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { flowsOf } from "../features/director/scenes/flow.ts";
import { roomChanges } from "./roomChanges.ts";
import { timeWalk } from "./timeWalk.ts";

const go = (room: string) => ({ type: "changeRoom", room, spawn: "x" }), cut = (cutscene: string) => ({ type: "startCutscene", cutscene });
const on = (item: string) => ({ type: "putOn", scale: "w", item }), off = (item: string) => ({ type: "takeOff", scale: "w", item }), CLEAR = { type: "clearScale", scale: "w" };
/** Räume a bis d mit einem Hotspot, je Raum die Effekte beim Benutzen. Ziel der Waage: 10 */
function contentOf(use: Record<string, object[]>, { balanced = [go("b")], tooMuch = [go("c")] }: Record<string, object[]> = {}, steps: object[] = []): ContentIndex {
  const room = (id: string) => [id, { def: { id, hotspots: { h: { verbs: { use: use[id] ?? [] } } } } }] as const;
  return {
    rooms: new Map(["a", "b", "c", "d"].map(room)), dialogs: new Map(), items: new Map(), counters: new Map(), characters: new Map(),
    cutscenes: new Map([["s", { steps }], ["gleich", { steps: [] }], ["schwer", { steps: [] }]]),
    scales: new Map([["w", { def: { id: "w", target: 10, values: { zehn: 10, sechs: 6, vier: 4 }, balanced, tooMuch } }]]),
  } as unknown as ContentIndex;
}
const changes = (use: Record<string, object[]>) => roomChanges(contentOf(use)).map(({ from, to, where }) => `${from} ${to} ${where}`).sort();

test("FA-E-67: Raumwechsel bei Gleichstand und bei zu viel zählen ab dem Raum, in dem jemand auflegt", () => {
  assert.deepEqual(changes({ a: [on("sechs")] }), ["a b scales/w.json balanced", "a c scales/w.json tooMuch"]);
  assert.deepEqual(changes({ d: [off("sechs")] }), ["d b scales/w.json balanced"], "leichter wird sie nie zu schwer");
  assert.deepEqual(changes({ a: [CLEAR] }), [], "leeren löst nichts aus");
  assert.ok(changes({ a: [on("vier"), go("d")] }).includes("a d rooms/a/room.json hotspots.h.verbs.use"), "meist bleibt sie im Raum");
});

test("FA-E-67: die Prüfung der Farbwelten kennt Sequenzen, die eine Waage startet", () => {
  const lists = { balanced: [cut("gleich")], tooMuch: [cut("schwer")] };
  const starts = (effect: object) => [...timeWalk(contentOf({ a: [effect] }, lists), new Set()).starts].map(([id, rooms]) => `${id} ${[...rooms].join()}`).sort();
  assert.deepEqual([starts(on("sechs")), starts(off("sechs")), starts(CLEAR)], [["gleich a", "schwer a"], ["gleich a"], []]);
});

test("FA-E-67: Abläufe einer Szene zeigen jeden möglichen Stand der Waage mit seinen Effekten", () => {
  const told = (...steps: object[]) => flowsOf(contentOf({}, { balanced: [go("b")], tooMuch: [{ type: "setFlag", flag: "schwer" }] }, steps), "cutscene", "s")
    .map(({ events }) => events.filter((e) => e.kind !== "clear").map((e) => `${e.kind} ${e.name}`).join(", ").replace("room b, room b", "room b"));
  assert.deepEqual(told(CLEAR, on("sechs")), ["set scale.w.on.sechs, remove sechs"], "ab leer steht der Stand fest");
  assert.deepEqual(told(CLEAR, on("sechs"), on("vier")), ["set scale.w.on.sechs, remove sechs, set scale.w.on.vier, remove vier, set scale.w.equal, room b"]);
  assert.deepEqual(told(CLEAR, on("zehn"), on("vier"), CLEAR).map((t) => t.split(", ").slice(-3).join(", ")), ["set schwer, add zehn, add vier"]);
  const open = told(on("vier")).map((t) => t.split(", ").slice(2).join(", "));
  assert.deepEqual(open.sort(), ["", "set scale.w.equal, room b", "set scale.w.over", "set scale.w.over, set schwer"], "was schon darauf liegt, weiß niemand");
});

test("FA-E-67: im Gespräch wartet „balanced“ auf dessen Ende, „tooMuch“ nicht", () => {
  const flag = (name: string) => ({ type: "setFlag", flag: name }), lists = { balanced: [flag("gleich")], tooMuch: [flag("schwer")] }, begin = { type: "startDialog", dialog: "d" };
  const told = (on: "cutscene" | "dialog", steps: object[], effects: object[]) => {
    const content = contentOf({}, lists, steps);
    (content.dialogs as Map<string, unknown>).set("d", { start: "a", nodes: { a: { lines: [], options: [{ id: "o", text: "o", effects, next: "b" }] }, b: { lines: [], effects: [flag("letzter")] } } });
    return flowsOf(content, on, on === "dialog" ? "d" : "s").map(({ events }) => events.filter(({ kind, name }) => kind === "room" || (kind === "set" && !name.startsWith("scale."))).map(({ name }) => name).join());
  };
  assert.deepEqual(told("cutscene", [begin, flag("danach")], [CLEAR, on("zehn")]), ["letzter,gleich,danach"]);
  assert.deepEqual(told("dialog", [], [CLEAR, on("zehn")]), ["letzter"], "zur Szene des Gesprächs gehört es nicht mehr");
  assert.deepEqual(told("cutscene", [begin], [CLEAR, on("zehn"), CLEAR]), ["letzter"], "der Gleichstand ist schon vorbei");
  assert.deepEqual(told("cutscene", [begin], [CLEAR, on("sechs"), on("zehn")]), ["schwer,letzter"]);
  assert.deepEqual(told("cutscene", [begin], [CLEAR, go("b"), on("zehn")]).map((t) => t.replace("b,b", "b").split(",letzter")[0]), ["b,gleich"], "ein Raumwechsel schließt es");
});
