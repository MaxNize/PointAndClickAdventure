// Welche Räume geladen und welche freigegeben werden.
import assert from "node:assert/strict";
import test from "node:test";
import { neighbours, openWays, planRooms, rings, type Budget } from "./residency.ts";

type Rooms = Parameters<typeof rings>[0];
/** `a: "b c"`: Türen von a nach b und c, `a: ">b"`: ohne Tür */
const house = (plan: Record<string, string>): Rooms => new Map(Object.entries(plan).map(([id, ways]) => {
  const to = ways.split(" ").filter(Boolean);
  return [id, { def: { hotspots: Object.fromEntries(to.filter((w) => !w.startsWith(">")).map((room) => [`t-${room}`, { name: room, exit: { room, spawn: "s" } }])) }, world: { passages: Object.fromEntries(to.filter((w) => w.startsWith(">")).map((w) => [w.slice(1), { how: "schnitt" }])) } }];
})) as unknown as Rooms;
const plan = (rooms: Rooms, active: string, resident: Record<string, number>, budget: Budget, seen: readonly string[] = [], pinned = [active], sizes: Record<string, number> = {}) =>
  planRooms({ pinned, resident: Object.entries(resident).map(([id, megabytes]) => ({ id, megabytes })), rings: rings(rooms, active), lastSeen: (id) => seen.indexOf(id) + 1, size: (id) => sizes[id] }, budget);

test("FA-E-31: Nachbarn sind Räume hinter Türen und ohne Tür, danach zählt die Zahl der Wechsel, Unverbundenes kommt zuletzt", () => {
  const rooms = house({ a: "b >c", b: "a d", c: "", d: "b e", e: "d", insel: "" });
  assert.deepEqual(neighbours(rooms, "a"), ["b", "c"]);
  assert.deepEqual(rings(rooms, "a"), [["b", "c"], ["d"], ["e"], ["insel"]]);
});

test("FA-E-31: In jedem Ring kommt zuerst, wohin offene Türen führen, der erste bleibt ganz vor dem zweiten, das zuletzt Besuchte vorn", () => {
  const rooms = house({ a: "b c d", b: "a e", c: "a f g", d: "a h", e: "", f: "", g: "", h: "" }), shut = new Set(["a>b", "c>f"]), open = (from: string, to: string) => !shut.has(`${from}>${to}`);
  assert.deepEqual(rings(rooms, "a"), [["b", "c", "d"], ["e", "f", "g", "h"]], "ohne Angabe wie die Daten");
  assert.deepEqual(rings(rooms, "a", open), [["c", "d", "b"], ["g", "h", "f", "e"]], "„e“ liegt hinter der verschlossenen Tür nach „b“");
  const now = { pinned: ["a"], resident: [{ id: "a", megabytes: 1 }], rings: rings(rooms, "a", open), size: () => 1 };
  assert.deepEqual(planRooms({ ...now, lastSeen: (id) => (id === "d" ? 1 : 0) }, { megabytes: 2048 }).load, ["d", "c", "b", "g", "h", "f", "e"]);
});

test("FA-E-31: Offen ist ein Nachbar mit einer sichtbaren Tür, deren Bedingung gilt, und immer ohne Tür", () => {
  const door = (room: string, visibleIf?: string, unless?: string) => ({ name: room, ...(visibleIf && { visibleIf: { flag: visibleIf } }), exit: { room, spawn: "s", ...(unless && { if: { flag: unless } }) } });
  const rooms = new Map([["a", { def: { hotspots: { bild: { name: "Bild" }, zu: door("b", "da", "auf"), "zweite-tuer": door("b", "spaet"), frei: door("c") } }, world: { passages: { d: { how: "schnitt" } } } }]]) as unknown as Rooms;
  const from = (...flags: string[]) => { const open = openWays(rooms, (c) => c === undefined || flags.includes((c as { flag: string }).flag)); return ["b", "c", "d", "e"].filter((to) => open("a", to)); };
  assert.deepEqual([from(), from("da"), from("auf"), from("da", "auf"), from("spaet")], [["c", "d"], ["c", "d"], ["c", "d"], ["b", "c", "d"], ["b", "c", "d"]]);
});

test("FA-E-31: Reicht der Speicher, laden alle Räume, der zuletzt besuchte Nachbar zuerst, und keiner geht", () => {
  const rooms = house({ a: "b c", b: "a d", c: "a", d: "b" });
  assert.deepEqual(plan(rooms, "a", { a: 70 }, { megabytes: 2048 }, ["b", "c"]), { load: ["c", "b", "d"], drop: [] });
});

test("FA-E-31: Über der Grenze geht nur, was kein Nachbar und nicht festgehalten ist, das am längsten nicht besuchte zuerst", () => {
  const rooms = house({ a: "b c", b: "a d", c: "a", d: "b e", e: "d f", f: "e" }), all = { a: 100, b: 100, c: 100, d: 100, e: 100, f: 100 };
  assert.deepEqual(plan(rooms, "a", all, { megabytes: 500 }, ["f", "e", "d"]).drop, ["f"]);
  assert.deepEqual(plan(rooms, "a", all, { megabytes: 500 }).drop, ["f"], "nie besucht: das Entfernteste");
  assert.deepEqual(plan(rooms, "a", all, { megabytes: 50 }, ["d"]).drop, ["f", "e", "d"], "Nachbarn bleiben, auch wenn es nicht reicht");
  assert.deepEqual(plan(rooms, "a", all, { megabytes: 50 }, [], ["a", "f"]).drop, ["e", "d"]);
});

test("FA-E-31: Nachbarn laden auch über der Grenze, Entferntes nur, wenn es mit seiner gemessenen Größe noch passt", () => {
  const rooms = house({ a: "b", b: "a c", c: "b d", d: "c" });
  assert.deepEqual(plan(rooms, "a", { a: 300 }, { megabytes: 200 }), { load: ["b"], drop: [] });
  assert.deepEqual(plan(rooms, "a", { a: 100, b: 100 }, { megabytes: 300 }, [], ["a"], { c: 150, d: 90 }), { load: ["d"], drop: [] });
});

test("FA-E-31: Mit 20 Räumen und höchstens 3, 5 oder 8 im Speicher ist man nie darüber, Festgehaltenes bleibt, und es kommt zur Ruhe", () => {
  const ids = Array.from({ length: 20 }, (_, i) => `r${i}`), rooms = house(Object.fromEntries(ids.map((id, i) => [id, [ids[i - 1], ids[i + 1], i % 5 ? undefined : ids[i + 7]].filter(Boolean).join(" ")])));
  for (const most of [3, 5, 8]) {
    const standing = new Set<string>(), seen: string[] = [];
    for (const [i, id] of [...ids, ...ids.toReversed()].entries()) {
      const pinned = i ? [seen.at(-1)!, id] : [id];
      for (const step of [pinned, [id]]) for (let turn = 0; ; turn++) {
        assert.ok(turn < 30, "kommt und geht ohne Ende");
        const { load, drop } = plan(rooms, id, Object.fromEntries([...standing].map((r) => [r, 60])), { megabytes: 2048, rooms: most }, seen, step);
        assert.ok(drop.every((r) => !step.includes(r)));
        for (const r of drop) standing.delete(r);
        if (!load.length) break;
        standing.add(load[0]!);
        assert.ok(standing.size <= most, `${standing.size} von ${most}`);
      }
      assert.ok(standing.has(id));
      seen.push(id);
    }
  }
});
