// Das Zimmer in zwei Farbwelten: im Prolog Schwarzviolett mit roter Glut, in Kapitel 1 Silber. Gebacken wird es einmal, blass.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";
import { composePalettes, factorOf, linearOf, type Role } from "./palettes.ts";

const { worlds } = loadGame(GAMES.hauptspiel!), room = worlds.get("zimmer")!, { palettes } = composePalettes(loadGame(GAMES.kapitel1!).world.files);
type Lamp = { color: string; role?: Role; layer?: string; intensity: number };
const lamps = Object.entries(room.lights) as unknown as [string, Lamp][], lamp = (name: string) => room.lights[name] as unknown as Lamp;
/** Farbe mal Stärke einer Lampe in einer Farbwelt */
const shown = (palette: string, name: string): number[] => { const { color, role, intensity } = lamp(name), by = role ? factorOf(palettes.get(palette)!, palettes.get(room.look!.palette!)!, role) : [1, 1, 1]; return linearOf(color).map((c, i) => c * intensity * by[i]!); };

test("FA-E-55: Im Zimmer hat jede Schicht genau eine Rolle, Sonne und Himmel liegen getrennt", () => {
  assert.equal(room.look!.palette, "vorlage");
  const layers = new Map<string, Set<Role | undefined>>();
  for (const [, { layer, role }] of lamps) if (layer) layers.set(layer, (layers.get(layer) ?? new Set()).add(role));
  assert.deepEqual([...layers].map(([layer, roles]) => [layer, [...roles].join()]).sort(), [["abend", "nacht"], ["lampe", "lampe"], ["tag-himmel", "himmel"], ["tag-sonne", "sonne"]]);
});

test("FA-E-55: Splitter und Box leuchten im Zimmer in jeder Farbwelt gleich, sonst hat jede Lampe eine Rolle", () => {
  assert.deepEqual(lamps.filter(([, l]) => !l.role).map(([name, l]) => [name, l.color, l.intensity]), [["splitterschein", "#8dffbd", 2.6], ["boxschein", "#ffb45c", 1.1]]);
});

test("FA-E-55: Die Sonne fällt im Prolog tiefrot ins Zimmer und in Kapitel 1 silbern, die Lampe bleibt überall warm", () => {
  const [r, g, b] = shown("nigredo", "sonne") as [number, number, number], silver = shown("albedo", "sonne") as [number, number, number];
  assert.ok(r > 5 * g && r > 10 * b, `Prolog ${[r, g, b].map((v) => v.toFixed(2)).join(" ")}`);
  assert.ok(silver[2] > silver[1] && silver[1] > silver[0] && silver[0] > 0.4 * silver[2], "Kapitel 1");
  for (const palette of ["nigredo", "albedo"]) { const [red, green, blue] = shown(palette, "lampe") as [number, number, number], [wr, wg] = linearOf(lamp("lampe").color); assert.ok(Math.abs(green / red - wg / wr) < 1e-9 && red > 5 * blue, palette); }
});

test("FA-E-55: Am Abend tönt keine Stimmung das Zimmer, sie regelt nur Belichtung und Kontrast", () => {
  const { moods } = JSON.parse(fs.readFileSync(new URL("../../hauptspiel/world3d/effekte/stimmungen.json", import.meta.url), "utf8")) as { moods: Record<string, object> };
  assert.deepEqual(Object.keys(moods["zimmer-abend"]!).sort(), ["contrast", "exposure"]);
});
