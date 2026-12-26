import assert from "node:assert/strict";
import test from "node:test";
import type { Condition, Room } from "@engine/core/schema/index.ts";
import type { ComposedRoom } from "../../world/room3d.ts";
import type { Light } from "../../world/schema.ts";
import { rooms, worlds } from "../../world/testWorld.ts";
import { standIssues } from "./standIssues.ts";

const sun = { type: "sun", position: [5, 5, 0], target: [0, 0, 5], color: "#ffa050", intensity: 30, layer: "eins" } as Light;
const lights = { sonne: { ...sun, shadow: "static" }, tiefer: { ...sun, with: "sonne", layer: "zwei" }, blau: { type: "sun", with: "sonne", color: "#8080ff", intensity: 3, layer: "drei" } } as Record<string, Light>;
const flag = (name: string): Condition => ({ flag: name }), not = (c: Condition): Condition => ({ not: c });
/** `signals`: Bedingung je Lampe, `parts`: Raumteil je Lampe */
const found = (signals: Record<string, Condition>, parts: Record<string, Condition | undefined> = {}, lamps = lights) => {
  const drive = (light: string) => ({ drives: [{ do: "light" as const, light }] });
  const room = { ...worlds.get("werkstatt")!, lights: lamps, signals: Object.fromEntries(Object.entries(signals).map(([n, when]) => [`s-${n}`, { when, ...drive(n) }])), parts: Object.fromEntries(Object.keys(parts).map((n) => [`p-${n}`, drive(n)])) } as ComposedRoom["room"];
  const def = { parts: Object.fromEntries(Object.entries(parts).map(([n, visibleIf]) => [`p-${n}`, { ...(visibleIf ? { visibleIf } : {}) }])) } as Pick<Room, "parts">;
  return standIssues("probe", { room, origins: new Map() } as ComposedRoom, def);
};
const EVENING = flag("abend"), LATER = flag("später");
const GOOD = { sonne: not({ any: [LATER, EVENING] }), tiefer: { all: [LATER, not(EVENING)] }, blau: EVENING };

test("FA-E-34: In jedem Spielstand ist genau ein Stand der Sonne an, oder die Lampe, die sie ablöst", () => {
  assert.deepEqual(found(GOOD), []);
  assert.deepEqual(found({ sonne: GOOD.sonne, tiefer: GOOD.tiefer }, { blau: EVENING }), [], "Raumteile zählen wie Signale");
  const both = found({ ...GOOD, tiefer: LATER, sonne: not(EVENING) });
  assert.deepEqual(both.map((i) => [i.code, i.path, i.message]), [["room3d.invalid", "lights.sonne", "Genau ein Stand der Sonne darf an sein. Gesetzt: „später“, an: sonne, tiefer"]]);
  assert.match(found({ ...GOOD, tiefer: { all: [LATER, not(EVENING), not(flag("wach"))] } })[0]!.message, /^Kein Stand der Sonne ist an .*„später“, „wach“$/);
  assert.match(found({ sonne: GOOD.sonne, blau: EVENING })[0]!.message, /kein Drive schaltet ihn/);
});

test("FA-E-34: Hängt eine Sonne an mehr Angaben, als sich durchspielen lassen, ist das ein Fund und kein Schweigen", () => {
  const many = (n: number) => found({ ...GOOD, blau: { any: [EVENING, { all: [EVENING, ...Array.from({ length: n - 2 }, (_, i) => flag(`f${i}`))] }] } });
  assert.deepEqual(many(12), []);
  assert.deepEqual(many(13).map((i) => [i.code, i.path]), [["room3d.invalid", "lights.sonne"]]);
  assert.match(many(13)[0]!.message, /13 Flags und Gegenständen, .*höchstens 12/);
});

test("FA-E-47: Eine Sonne kann an einer Mindestzahl hängen, auch hier fällt ein Doppelstand auf", () => {
  const late: Condition = { atLeast: { count: 2, of: [EVENING, LATER, flag("wach")] } };
  assert.deepEqual(found({ sonne: not(late), tiefer: late }), []);
  assert.match(found({ sonne: not({ all: [EVENING, LATER] }), tiefer: late })[0]!.message, /Gesetzt: .*an: sonne, tiefer$/);
});

test("FA-E-34: Teilen sich zwei Stände eine Schicht, trägt nur einer zum Gebackenen bei", () => {
  const share = (more: Partial<Light>) => found(GOOD, {}, { ...lights, tiefer: { ...lights.tiefer!, layer: "eins", ...more } });
  assert.deepEqual(share({}).map((i) => [i.code, i.path]), [["room3d.invalid", "lights.tiefer"]]);
  assert.match(share({})[0]!.message, /Schicht „eins“ mit „sonne“.*bakeGain/);
  assert.deepEqual([...share({ bakeGain: 0.001 }), ...share({ bake: "none" })], []);
});

test("FA-E-34: Räume ohne Stände und die eingecheckten Räume sind fehlerfrei", () => {
  for (const [id, room] of rooms) assert.deepEqual(standIssues(id, room, {} as Pick<Room, "parts">), []);
});
