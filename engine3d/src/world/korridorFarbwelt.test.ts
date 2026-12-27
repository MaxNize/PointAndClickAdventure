// Der Korridor in zwei Farbwelten: im Prolog Schwarzviolett mit roter Glut, in Kapitel 1 Silber. Gebacken wird er einmal, blass.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { withPalette } from "../features/light/palette.ts";
import { readLight } from "../features/light/shared.ts";
import { loadGame } from "./loadGame.ts";
import { composePalettes, factorOf, linearOf, type Rgb, type Role } from "./palettes.ts";

const prolog = loadGame(GAMES.hauptspiel!), room = prolog.worlds.get("korridor")!, first = composePalettes(prolog.world.files), palettes = composePalettes(loadGame(GAMES.kapitel1!).world.files);
type Lamp = { color: string; role?: Role; layer?: string; intensity: number };
const lamps = Object.entries(room.lights) as unknown as [string, Lamp][], roleOf = (name: string) => (room.lights[name] as unknown as Lamp).role;
const now = (name: string, role: Role): Rgb => factorOf(palettes.palettes.get(name)!, palettes.palettes.get("vorlage")!, role);
/** Farbe einer Lampe in einer Farbwelt */
const shown = (name: string, lamp: string): Rgb => { const { color, role } = room.lights[lamp] as unknown as Lamp, by = role ? now(name, role) : [1, 1, 1] as const, c = linearOf(color); return [c[0] * by[0], c[1] * by[1], c[2] * by[2]]; };

test("FA-E-55: Im Korridor hat jede Schicht genau eine Rolle, Sonne, Himmel und Buntglas liegen getrennt", () => {
  const layers = new Map<string, Set<Role | undefined>>();
  for (const [, { layer, role }] of lamps) if (layer) layers.set(layer, (layers.get(layer) ?? new Set()).add(role));
  assert.deepEqual([...layers].map(([layer, roles]) => [layer, [...roles].join()]).sort(), [["abend", "nacht"], ["glas", "glas"], ["kerzen", "lampe"], ["kerzen-hoch", "lampe"], ["tag-glas", "glas"], ["tag-himmel", "himmel"], ["tag-sonne", "sonne"]]);
});

test("FA-E-55: Nur der Splitter hat im Korridor keine Rolle, sein Grün ist in jeder Farbwelt dasselbe. Glas und Kerzen behalten ihre Farbe", () => {
  assert.deepEqual(lamps.filter(([, l]) => !l.role).map(([name, l]) => [name, l.color, l.intensity]), [["splitterschein", "#1cff82", 6]]);
  const values = withPalette(readLight("korridor", room), room.look!.palette);
  assert.equal("by" in values.lights.find(({ name }) => name === "splitterschein")!, false);
  for (const name of ["nigredo", "albedo"]) for (const role of ["lampe", "glas"] as const) { const [r, g, b] = now(name, role); assert.ok(r === g && g === b, `${name}, ${role}`); }
});

test("FA-E-55: Die Sonne fällt im Prolog tiefrot in den Korridor und in Kapitel 1 silbern, die Schatten sind immer blauviolett", () => {
  const [r, g, b] = shown("nigredo", "sonne"), silver = shown("albedo", "sonne");
  assert.ok(r > 5 * g && r > 10 * b, `Prolog ${[r, g, b].map((v) => v.toFixed(2)).join(" ")}`);
  assert.ok(silver[2] > silver[1] && silver[1] > silver[0] && silver[0] > 0.4 * silver[2], "Kapitel 1");
  for (const name of ["nigredo", "albedo"]) { const [red, green, blue] = shown(name, "schatten-mitte"); assert.ok(blue > 3 * red && blue > 3 * green, name); }
  assert.deepEqual([roleOf("mond"), roleOf("himmel-abend-1"), roleOf("saum-sonne")], ["nacht", "nacht", "sonne"]);
});

test("FA-E-55: Prolog und Kapitel 1 rechnen den Korridor aus derselben Vorlage um", () => {
  assert.equal(room.look!.palette, "vorlage");
  assert.deepEqual([first.rules.at(-1)!.palette, palettes.rules.filter((r) => !r.when).map((r) => r.palette)], ["nigredo", ["nigredo"]]);
});
