// Der Prüfungssaal in zwei Farbwelten: im Prolog Schwarzviolett mit roter Glut, in Kapitel 1 Silber. Gebacken wird er einmal, blass.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";
import { composePalettes, factorOf, linearOf, type Role } from "./palettes.ts";

const { worlds } = loadGame(GAMES.hauptspiel!), room = worlds.get("pruefungssaal")!, { palettes } = composePalettes(loadGame(GAMES.kapitel1!).world.files);
type Lamp = { color: string; role?: Role; layer?: string; intensity: number; bake?: string };
type Rgb = [number, number, number];
const lamps = Object.entries(room.lights) as unknown as [string, Lamp][], lamp = (name: string) => room.lights[name] as unknown as Lamp;
/** Farbe mal Stärke einer Lampe in einer Farbwelt */
const shown = (palette: string, name: string): Rgb => { const { color, role, intensity } = lamp(name), by = role ? factorOf(palettes.get(palette)!, palettes.get(room.look!.palette!)!, role) : [1, 1, 1]; return linearOf(color).map((c, i) => c * intensity * by[i]!) as Rgb; };

test("FA-E-55: Im Prüfungssaal hat jede Schicht genau eine Rolle, Sonne, Himmel und Abend liegen getrennt", () => {
  assert.equal(room.look!.palette, "vorlage");
  const layers = new Map<string, Set<Role | undefined>>();
  for (const [, { layer, role }] of lamps) if (layer) layers.set(layer, (layers.get(layer) ?? new Set()).add(role));
  assert.deepEqual([...layers].map(([layer, roles]) => [layer, [...roles].join()]).sort(), [["abend", "nacht"], ["daemmerung", ""], ["sonne-1", "sonne"], ["sonne-2", "sonne"], ["sonne-3", "sonne"], ["tag-himmel", "himmel"]]);
});

test("FA-E-55: Splitter, Glas und Tränke leuchten im Prüfungssaal in jeder Farbwelt gleich, sonst hat jede Lampe eine Rolle", () => {
  const plain = lamps.filter(([, l]) => !l.role).map(([name]) => name).sort();
  assert.deepEqual(plain, ["glas-links-gruen", "glas-links-rot", "glas-links-violett", "glas-rechts-gruen", "glas-rechts-kupfer", "glas-rechts-wasser", "gestuehl-glas", "kupferglanz", "metalle-daemmerung", "schein-links", "schein-pfeiler-links", "schein-pfeiler-rechts", "schein-rechts", "splitterschein", "splitterstrahl", "tisch-bindeleim", "tisch-klaerwasser"].sort());
  // Der Strahl gleicht mit weniger Rot den rötlichen Putz aus: An der Wand steht so das Grün des Splitters.
  assert.deepEqual([lamp("splitterschein").color, lamp("splitterstrahl").color], ["#8dffbd", "#46ffb6"]);
});

test("FA-E-55: Jeder Stand der Sonne ist im Prolog tiefrot und in Kapitel 1 silbern", () => {
  for (const name of ["sonne", "sonne-2", "sonne-3", "sonne-4"]) {
    const [r, g, b] = shown("nigredo", name), silver = shown("albedo", name);
    assert.ok(r > 5 * g && r > 10 * b, `${name}, Prolog ${[r, g, b].map((v) => v.toFixed(2)).join(" ")}`);
    assert.ok(silver[2] > silver[1] && silver[1] > silver[0] && silver[0] > 0.4 * silver[2], `${name}, Kapitel 1`);
  }
  for (const palette of ["nigredo", "albedo"]) assert.ok(shown(palette, "nachtluft")[2] > 2 * shown(palette, "nachtluft")[0], `Abend in ${palette} ist kühl`);
});

test("FA-E-55: Keine Stimmung des Prüfungssaals tönt das Bild, sie regeln nur Belichtung und Kontrast", () => {
  const { moods } = JSON.parse(fs.readFileSync(new URL("../../hauptspiel/world3d/effekte/stimmungen.json", import.meta.url), "utf8")) as { moods: Record<string, object> };
  for (const name of ["sonne-tiefer", "sonne-tief", "sonne-letzte", "glimmen", "splitterlicht", "angehaltener-atem"]) assert.deepEqual(Object.keys(moods[name]!).sort(), ["contrast", "exposure"], name);
});
