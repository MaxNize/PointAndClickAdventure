// Licht und Einbauten im Lehrgang: nach jedem Zeitsprung ein Sonnenstand, eine Aussicht, höchstens eine Baumhülle.
// Die Möbel prüft lehrgangMoebel.test.ts (docs/licht-lehrgang.md).
import assert from "node:assert/strict";
import test from "node:test";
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
