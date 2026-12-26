// Licht und Einbauten im Lehrgang: nach jedem Zeitsprung ein Sonnenstand, eine Aussicht, höchstens eine Baumhülle.
// Die Möbel prüft lehrgangMoebel.test.ts (docs/licht-lehrgang.md).
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel1!), world = worlds.get("lehrgang")!, { def } = content.rooms.get("lehrgang")!;
const SUNS = ["sonne", "sonne-winter", "sonne-fruehling", "mond", "mond-sommer", "wolken"], HULLS = ["laub-hell", "restlaub", "schnee-baum", "bluete", "laub-nacht"].map((h) => `part:${h}`);
/** Gezeichnet wird die erste Kulisse, die steht. Fehlt eine in `covers`, stünde sie hinter allen anderen. */
const VIEWS = world.covers["aussicht"]!;
const at = (flags: string[]) => {
  const d = createRoomDrives(world, def);
  d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); d.update(0);
  return { sun: SUNS.filter((l) => d.isOn("lights", l)), view: VIEWS.filter((n) => (d.shown.get(n) ?? 1) > 0).slice(0, 1), hull: HULLS.filter((n) => (d.shown.get(n) ?? 1) > 0), mood: [...d.moods].filter(([, share]) => share > 0).map(([name]) => name) };
};
type Look = ReturnType<typeof at>;
const look = (sun: string, view: string, hull: string[], mood: string[]): Look => ({ sun: [sun], view: [`part:aussicht-${view}`], hull: hull.map((h) => `part:${h}`), mood });
const TIMES: [string[], Look][] = [
  [["zeit.s1w1"], look("sonne", "herbst", ["laub-hell"], [])], [["zeit.s1w2"], look("sonne", "herbst", ["laub-hell"], [])],
  [["zeit.s1w4"], look("sonne", "herbst", ["restlaub"], [])], [["zeit.s1w6"], look("wolken", "regen", ["restlaub"], ["gang-regen"])],
  [["zeit.s1w2", "tag.abend"], look("mond", "abend", [], ["gang-abend"])],
  [["zeit.s1w19"], look("sonne-winter", "schnee", ["schnee-baum"], ["gang-winter"])], [["zeit.s1w20"], look("sonne-winter", "schnee", ["schnee-baum"], ["gang-winter"])],
  [["zeit.s1w20", "k1.w20.abend"], look("mond", "schneeabend", ["schnee-baum"], ["gang-abend"])], [["zeit.s1w20-morgen", "k1.w20.abend"], look("sonne-winter", "schnee", ["schnee-baum"], ["gang-winter"])],
  [["zeit.s2w1"], look("sonne-fruehling", "fruehling", ["bluete"], ["gang-fruehling"])], [["zeit.s2w14"], look("mond-sommer", "sommernacht", ["laub-nacht"], ["gang-nacht"])],
];
test("FA-E-41: Im Lehrgang ist nach jedem Zeitsprung genau eine Sonne oder der Mond an, und dahinter steht genau eine Aussicht", () => {
  for (const [flags, wanted] of TIMES) {
    assert.deepEqual(at(flags), wanted, flags.join());
  }
});
type Lamp = { layer?: string };
/** Gebackene Schichten je Hauptlicht. Der Regen nimmt nur den Himmel des Winters, dessen Sonne bleibt aus. */
const LAYERS: Record<string, string[]> = {
  sonne: ["herbst"], "sonne-winter": ["winter", "winter-himmel"], "sonne-fruehling": ["fruehling", "fruehling-himmel"], mond: ["abend"], "mond-sommer": ["sommernacht", "sommernacht-himmel"], wolken: ["winter-himmel"],
};
const { lights: lamps } = world as unknown as { lights: Record<string, Lamp> };
test("FA-E-34: Lampen einer Tageszeit im Lehrgang gehen zusammen an und aus", () => {
  const daily = new Set(Object.values(LAYERS).flat());
  assert.deepEqual([...daily].filter((layer) => !Object.values(lamps).some((l) => l.layer === layer)), [], "Schicht ohne Lampe");
  for (const [flags, { sun: [sun] }] of TIMES) {
    const d = createRoomDrives(world, def);
    d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
    for (const [name, lamp] of Object.entries(lamps)) if (daily.has(lamp.layer ?? "") && name !== "wolken") assert.equal(d.isOn("lights", name), LAYERS[sun!]!.includes(lamp.layer!), `${flags.join()}: ${name}`);
  }
});
test("FA-E-34: In den Schichten von Frühling, Sommernacht und Regen liegt nur Sonne oder nur Himmel, damit jede für sich umzufärben ist", () => {
  const split = Object.entries(lamps).filter(([, { layer = "" }]) => /^(fruehling|sommernacht|winter-himmel)/.test(layer));
  assert.ok(split.length >= 8, `nur ${split.length} Lampen`);
  for (const [name, { layer = "" }] of split) {
    assert.equal(/^(himmel-|wand-|wolken)/.test(name), layer.endsWith("-himmel"), `${name} in ${layer}`);
  }
});
