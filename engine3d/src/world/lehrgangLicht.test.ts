// Licht und Einbauten im Lehrgang: nach jedem Zeitsprung ein Sonnenstand, eine Aussicht, höchstens eine Baumhülle. Dazu die Grenzen, die
// Laufweg und Kameras den Möbeln setzen (docs/licht-lehrgang.md).
import assert from "node:assert/strict";
import test from "node:test";
import { BEAM, DADO, PLATE, ROOM } from "../../assets-src/lehrgang-huelle/measures.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel1!), world = worlds.get("lehrgang")!, { def } = content.rooms.get("lehrgang")!;
const SUNS = ["sonne", "sonne-winter", "mond"], VIEWS = ["part:aussicht-herbst", "part:aussicht-schnee", "part:aussicht-abend"], HULLS = ["part:laub-hell", "part:schnee-baum"];
const at = (flags: string[]) => {
  const d = createRoomDrives(world, def);
  d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); d.update(0);
  return { sun: SUNS.filter((l) => d.isOn("lights", l)), view: VIEWS.filter((n) => (d.shown.get(n) ?? 1) > 0), hull: HULLS.filter((n) => (d.shown.get(n) ?? 1) > 0), mood: [...d.moods].filter(([, share]) => share > 0).map(([name]) => name) };
};
type Look = ReturnType<typeof at>;
const look = (sun: string, view: string, hull: string[], mood: string[]): Look => ({ sun: [sun], view: [`part:aussicht-${view}`], hull: hull.map((h) => `part:${h}`), mood });
/** Frühling und Sommernacht leihen sich Sonne und Aussicht, bis sie eigene haben. */
const TIMES: [string[], Look][] = [
  [["zeit.s1w1"], look("sonne", "herbst", ["laub-hell"], [])], [["zeit.s1w2"], look("sonne", "herbst", ["laub-hell"], [])],
  [["zeit.s1w4"], look("sonne", "herbst", [], [])], [["zeit.s1w6"], look("sonne", "herbst", [], [])],
  [["zeit.s1w2", "tag.abend"], look("mond", "abend", [], ["gang-abend"])],
  [["zeit.s1w19"], look("sonne-winter", "schnee", ["schnee-baum"], ["gang-winter"])], [["zeit.s1w20"], look("sonne-winter", "schnee", ["schnee-baum"], ["gang-winter"])],
  [["zeit.s1w20", "k1.w20.abend"], look("mond", "abend", ["schnee-baum"], ["gang-abend"])], [["zeit.s1w20-morgen", "k1.w20.abend"], look("sonne-winter", "schnee", ["schnee-baum"], ["gang-winter"])],
  [["zeit.s2w1"], look("sonne", "herbst", [], ["gang-fruehling"])], [["zeit.s2w14"], look("mond", "abend", [], ["gang-nacht"])],
];
test("FA-E-41: Im Lehrgang ist nach jedem Zeitsprung genau eine Sonne oder der Mond an, und dahinter steht genau eine Aussicht", () => {
  for (const [flags, wanted] of TIMES) {
    const seen = at(flags);
    // Das Laub vor dem Abendhimmel leuchtet nicht, dort bleibt nur die dunkle Krone.
    assert.deepEqual({ ...seen, hull: wanted.sun[0] === "mond" ? wanted.hull : seen.hull }, wanted, flags.join());
    assert.ok(seen.hull.length <= 1, `${flags.join()}: ${seen.hull.join()}`);
  }
});
test("FA-E-34: Lampen einer Tageszeit im Lehrgang gehen zusammen an und aus", () => {
  const { lights = {} } = world as { lights?: Record<string, { layer?: string }> };
  for (const [flags, { sun: [sun] }] of TIMES) {
    const d = createRoomDrives(world, def), layer = lights[sun!]!.layer;
    d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
    for (const [name, lamp] of Object.entries(lights)) if (["herbst", "winter", "abend"].includes(lamp.layer ?? "")) assert.equal(d.isOn("lights", name), lamp.layer === layer, `${flags.join()}: ${name}`);
  }
});

/** Kästen eines Möbels, raumfest in Metern */
const boxes = world.assets.flatMap(({ id, at: place = [0, 0], grey = [] }) => grey.map((g) => {
  const middle = [g.at![0] + place[0] / 200, g.at![1], g.at![2] + place[1] / 200];
  return { id, low: g.box.map((size, i) => middle[i]! - size / 2), high: g.box.map((size, i) => middle[i]! + size / 2) };
}));
const FURNITURE = ["lehrgang-bank", "vitrine", "aushang"];
test("FA-E-40: Die Möbel im Lehrgang lassen den Laufweg frei und stoßen an keine Tür", () => {
  const own = boxes.filter((b) => FURNITURE.includes(b.id));
  assert.deepEqual([...new Set(own.map((b) => b.id))].sort(), [...FURNITURE].sort());
  for (const b of own) {
    assert.ok(b.high[2]! <= 0.6 || b.low[1]! >= 2.4, `${b.id} ragt bis z ${b.high[2]!.toFixed(2)} in den Laufweg`);
    for (const x of [4.9, 7.6, 9]) assert.ok(b.high[0]! <= x - 0.55 || b.low[0]! >= x + 0.55, `${b.id} steht vor der Tür bei x ${x}`);
  }
});
type Path = { position: number[]; target: number[] };
const pathsOf = (value: unknown): Path[] => (typeof value !== "object" || value === null ? [] : [...("position" in value && "target" in value ? [value as Path] : []), ...Object.values(value).flatMap(pathsOf)]);
/** Zu nah an einer der vier Wände, unten zählt der Sockel mit */
const walled = (x: number, y: number, z: number): boolean => Math.min(x, ROOM.w - x, z) < 0.1 || z > ROOM.d - 0.08 - (y < DADO.top ? 0.04 : 0);
test("FA-E-41: Keine Kamera im Lehrgang steckt in Wand, Balken oder Möbeln, auch nicht unterwegs", () => {
  const { cameras, scenes = {} } = world as unknown as { cameras: Record<string, Path>; scenes?: Record<string, { shots?: { path?: Path[] }[] }> }, out: string[] = [];
  const check = (name: string, [x, y, z]: number[]) => {
    // `standard` und `einfahrt` stehen vor dem Raum, dort ist die Vorderwand durchsichtig.
    if (z! > ROOM.d + 1) return;
    if (walled(x!, y!, z!)) out.push(`${name}: in der Wand`);
    if (y! > PLATE.y - PLATE.h / 2 - 0.05 && BEAM.x.some((b) => Math.abs(b - x!) < BEAM.w / 2 + 0.05)) out.push(`${name}: im Balken`);
    for (const b of boxes) if ([x!, y!, z!].every((v, i) => v > b.low[i]! - 0.05 && v < b.high[i]! + 0.05)) out.push(`${name}: in ${b.id}`);
  };
  for (const [name, c] of Object.entries(cameras)) check(name, c.position);
  const shots = Object.entries(scenes).flatMap(([name, s]) => (s.shots ?? []).map((shot) => ({ name, path: pathsOf(shot) })));
  assert.ok(shots.length > 10, `nur ${shots.length} Einstellungen gefunden`);
  for (const { name, path } of shots) for (const [i, a] of path.entries()) {
    const b = path[i + 1] ?? a;
    for (let k = 0; k <= 8; k++) check(name, a.position.map((v, axis) => v + ((b.position[axis]! - v) * k) / 8));
  }
  assert.deepEqual([...new Set(out)], []);
});
