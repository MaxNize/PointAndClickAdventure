// Räume gegen Farbwelten: ein guter Raum, dann je Regel genau ein Fehler darin, dazu beide Spiele.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { readAssetNodes } from "../../tools/world3d/readWorld.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { composeEffects } from "./effects.ts";
import { loadGame } from "./loadGame.ts";
import { checkPalettes, coarsePalettes, type PaintedVersions, type PaletteOptions } from "./paletteChecks.ts";
import { composePalettes, PALETTE_FILE } from "./palettes.ts";
import { composeRooms } from "./room3d.ts";

const HOME = { sonne: ["#f2e0e8", 1], himmel: ["#f0e4f0", 1], nacht: ["#a8b4f4", 1], schatten: ["#8c84c8", 1], dunst: ["#f0e0e0", 1], lampe: 1, glas: 1 }, SILVER = { ...HOME, sonne: ["#c6dcff", 1] };
const PALETTES = { schemaVersion: 1, palettes: { vorlage: HOME, rot: { ...HOME, sonne: ["#d8502a", 0.5] }, silber: SILVER, winter: { base: "silber" } }, rules: [{ palette: "rot" }, { palette: "silber", when: { flag: "kapitel" } }, { palette: "winter", when: { flag: "winter" } }] };
const LOOK = { palette: "vorlage", ambient: { sky: "#94809c", ground: "#5e4a78", intensity: 0.7 }, environment: { from: [0, 1, 0], intensity: 0.6 }, picture: { exposure: 1, bloom: 0, godrays: 0, haze: "#ffffff", vignette: 0, occlusion: 0 } };
const lamp = (more: object) => ({ type: "point", position: [0, 1, 0], color: "#f2e0e8", intensity: 1, bake: "full", ...more });
const LAMPS = { sonne: lamp({ role: "sonne", layer: "tag" }), stein: lamp({}), saum: lamp({ role: "sonne", figures: true }), feuer: lamp({ role: "lampe", bake: "none" }) };
const MOODS = { hell: { exposure: 1.2, contrast: 1.1, saturation: 1 }, blau: { tint: "#8a9cf0" }, blass: { saturation: 0.5 } }, SHOW = { signals: { tag: { when: { flag: "tag" }, drives: [{ do: "show", node: "part:aussicht" }] } } };

type Change = { look?: object | undefined; lights?: object; room?: object; moodRules?: object[]; rules?: object[]; painted?: Record<string, string[]>; known?: string[] };
/** Funde an einem Raum, der ohne Änderung fehlerfrei ist */
function found({ look = {}, lights = {}, room = {}, moodRules = [], rules = PALETTES.rules, painted = { "part:aussicht": ["rot", "silber"] }, known }: Change = {}): string[] {
  const files = {
    "world3d/stube/base.json": { schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "fenster" }], cameras: { standard: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 } } },
    "world3d/stube/lights.json": { schemaVersion: 1, look: { ...LOOK, ...look }, lights: { ...LAMPS, ...lights } }, "world3d/stube/licht.json": { schemaVersion: 1, ...SHOW, ...room },
    "world3d/effekte/stimmungen.json": { schemaVersion: 1, moods: MOODS, rules: moodRules }, [PALETTE_FILE]: { ...PALETTES, rules },
  };
  const { rooms, issues } = composeRooms(files), palettes = composePalettes(files), { effects, issues: broken } = composeEffects(files), options: PaletteOptions = { painted: new Map([["fenster", painted]]) as PaintedVersions, ...(known && { known }) };
  assert.deepEqual([issues, palettes.issues, broken], [[], [], []]);
  return checkPalettes(rooms.get("stube")!, palettes, effects, options).map((i) => `${i.code} ${i.file.split("/").at(-1)} ${i.path}`);
}
const mood = (name: string) => ({ signals: { ...SHOW.signals, abend: { when: { flag: "abend" }, drives: [{ do: "mood", mood: name, ms: 0 }] } } });

/** Raum ohne Farbwelt und ohne Rollen, dessen Fenster gemalte Fassungen hat */
const BARE: Change = { look: { palette: undefined }, lights: { sonne: lamp({ layer: "tag" }), saum: lamp({ figures: true }), feuer: lamp({}) } };

test("FA-E-55: Ein Raum nach den Regeln ist fehlerfrei, auch ohne Farbwelt, ohne Fassungen und mit einer Lampe ohne Rolle in eigener Schicht", () => {
  assert.deepEqual(found(), []);
  assert.deepEqual(found({ ...BARE, painted: {} }), []);
  assert.deepEqual(found({ room: mood("hell"), painted: {} }), [], "Belichtung und Kontrast sind erlaubt");
});

test("FA-E-55: Jede verletzte Regel meldet genau ihren Code, genau einmal, mit Fundstelle", () => {
  const cases: [Change, string][] = [
    [{ look: { palette: "gold" } }, "palette.unknown lights.json look.palette"],
    [{ painted: { "part:aussicht": ["rot", "silber", "gold"] } }, "palette.unknown fenster.glb part:aussicht"],
    [{ look: { palette: undefined }, lights: { saum: lamp({ figures: true }), feuer: lamp({ bake: "none" }) }, painted: {} }, "palette.home-missing lights.json lights.sonne.role"],
    [BARE, "palette.home-missing lights.json look.palette"],
    [{ lights: { mond: lamp({ role: "nacht", layer: "tag" }) } }, "palette.layer-mixed lights.json lights"],
    [{ lights: { kerze: lamp({ layer: "tag" }) } }, "palette.layer-mixed lights.json lights"],
    [{ lights: { kerze: lamp({ role: "lampe" }) } }, "palette.layer-mixed lights.json lights"],
    [{ room: mood("blau") }, "palette.mood-tint licht.json signals.abend.drives[0].mood"],
    [{ room: { ...SHOW, mood: "blass" } }, "palette.mood-tint licht.json mood"],
    [{ moodRules: [{ mood: "blau", when: { flag: "x" }, ms: 0 }] }, "palette.mood-tint stimmungen.json rules[0].mood"],
    [{ painted: { "part:aussicht": ["silber"] } }, "palette.node-missing fenster.glb part:aussicht"],
    [{ painted: { "part:andere": ["rot", "silber"] } }, "palette.node-missing fenster.glb part:andere"],
    [{ rules: PALETTES.rules.slice(1) }, "palette.node-missing fenster.glb part:aussicht"],
    [{ painted: { "": ["rot", "silber"] } }, "palette.node-missing fenster.glb undefined"],
  ];
  for (const [change, code] of cases) assert.deepEqual(found(change), [code], JSON.stringify(change));
});

test("FA-E-55: Ein Asset darf die Fassung für ein anderes Spiel tragen, solange es die Farbwelt dort gibt", () => {
  assert.deepEqual(found({ painted: { "part:aussicht": ["rot", "silber", "gold"] }, known: ["rot", "silber", "winter", "vorlage", "gold"] }), []);
});

test("FA-E-55: Ein gemeinsames Asset mit Fassungen stört in einem Raum ohne Farbwelt nicht, solange er das Teil nicht schaltet", () => {
  assert.deepEqual(found({ ...BARE, room: { signals: {} } }), []);
  assert.deepEqual(found({ ...BARE, painted: { "part:andere": ["silber"] } }), []);
});

test("FA-E-55: Demo, Prolog und alle Kapitel sind fehlerfrei, und wo ein Raum eine Farbwelt hat, tönt keine Stimmung das Bild", () => {
  const { painted } = readAssetNodes(ROOT), known = [...composePalettes(loadGame(GAMES.kapitel3).world.files).palettes.keys()];
  for (const game of [GAMES.demo, GAMES.hauptspiel, GAMES.kapitel1, GAMES.kapitel2, GAMES.kapitel3]) {
    const { rooms, world } = loadGame(game), palettes = composePalettes(world.files), { effects } = composeEffects(world.files);
    for (const composed of rooms.values()) assert.deepEqual(checkPalettes(composed, palettes, effects, { painted, known }), []);
  }
  // Gegenprobe an einem echten Raum: Behielte „dunkel“ im Lehrsaal sein Blau, fiele es auf.
  const { rooms, world } = loadGame(GAMES.kapitel1), { effects } = composeEffects(world.files), moods = new Map(effects.moods).set("dunkel", { ...effects.moods.get("dunkel"), shadows: "#8a9cf0" });
  const issues = checkPalettes(rooms.get("lehrsaal")!, composePalettes(world.files), { ...effects, moods });
  assert.ok(issues.some((i) => i.code === "palette.mood-tint" && i.message.includes("„dunkel“")), JSON.stringify(issues));
});

test("FA-E-55: Der Hinweis auf Streifen kommt bei kräftigem Orange, nicht bei der blassen Vorlage", () => {
  const hints = (sun: string) => {
    const strong = { ...HOME, sonne: [sun, 1] }, files = {
      "world3d/stube/base.json": { schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "fenster" }], cameras: { standard: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 } } },
      "world3d/stube/lights.json": { schemaVersion: 1, look: LOOK, lights: { sonne: lamp({ role: "sonne", color: sun }) } }, [PALETTE_FILE]: { ...PALETTES, palettes: { ...PALETTES.palettes, vorlage: strong } },
    };
    return coarsePalettes(composeRooms(files).rooms.get("stube")!, composePalettes(files));
  };
  assert.deepEqual(hints("#f2e0e8"), []);
  const orange = hints("#ff8a48");
  assert.equal(orange.length, 2, "silber und winter");
  assert.match(orange[0]!, /^stube: „silber“ hebt Blau bei „sonne“ auf das \d+,\d-Fache, es drohen Streifen \(palette\.coarse\)$/);
});
