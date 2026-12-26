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
type Lamp = { layer?: string; color: string; bake?: string; figures?: boolean };
/** Je Hauptlicht genau eine gebackene Schicht, darin Sonne oder Mond samt Himmel */
const LAYERS: Record<string, string> = { sonne: "herbst", "sonne-winter": "winter", "sonne-fruehling": "fruehling", mond: "abend", "mond-sommer": "sommernacht", wolken: "regen" };
const { lights: lamps } = world as unknown as { lights: Record<string, Lamp> };
test("FA-E-34: Lampen einer Tageszeit im Lehrgang gehen zusammen an und aus", () => {
  const daily = new Set(Object.values(LAYERS));
  assert.deepEqual([...daily].filter((layer) => !Object.values(lamps).some((l) => l.layer === layer)), [], "Schicht ohne Lampe");
  for (const [flags, { sun: [sun] }] of TIMES) {
    const d = createRoomDrives(world, def);
    d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
    for (const [name, lamp] of Object.entries(lamps)) if (daily.has(lamp.layer ?? "")) assert.equal(d.isOn("lights", name), lamp.layer === LAYERS[sun!], `${flags.join()}: ${name}`);
  }
});
test("FA-E-34: In der Sommernacht brennen im Lehrgang die Laternen, Abendmond, Abendhimmel und das Glas der Lehrsaaltür sind aus", () => {
  const d = createRoomDrives(world, def);
  d.sync({ flags: new Set(["zeit.s2w14"]), inventory: new Map() }, { snap: true });
  assert.deepEqual(["laterne-links", "laterne-mitte", "laterne-treppe", "mond-sommer", "mond", "himmel-abend", "lehrsaalglas", "abend-links", "abend-mitte", "abend-treppe"].map((l) => d.isOn("lights", l)), [true, true, true, true, false, false, false, false, false, false]);
});
const warm = ({ color }: Lamp) => parseInt(color.slice(1, 3), 16) > parseInt(color.slice(5, 7), 16);
test("FA-E-34: Im Lehrgang leuchten nur Laternen, Guttas Tür und das Glas der Lehrsaaltür warm, und keine gebackene Schicht mischt warm und silbern", () => {
  const all = Object.entries(lamps), names = all.filter(([, l]) => warm(l)).map(([n]) => n).sort();
  assert.deepEqual(names, ["abend-links", "abend-mitte", "abend-treppe", "guttafleck", "guttahof", "guttaschein", "laterne-links", "laterne-mitte", "laterne-treppe", "lehrsaalglas", "spaltlicht"]);
  const baked = all.filter(([, l]) => l.bake !== "none" && !l.figures), layers = Map.groupBy(baked, ([, l]) => l.layer ?? "ruhe");
  for (const [layer, list] of layers) assert.equal(new Set(list.map(([, l]) => warm(l))).size, 1, `${layer}: ${list.map(([n]) => n).join(", ")}`);
});
