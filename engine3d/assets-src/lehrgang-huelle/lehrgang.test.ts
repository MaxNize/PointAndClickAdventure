import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { LINE, markOf, type Season, WINDOW, ROOM } from "./measures.ts";

type Sun = { position: [number, number, number]; target: [number, number, number] };
const file = new URL("../../kapitel1/world3d/lehrgang/lights.json", import.meta.url);
const { lights } = JSON.parse(fs.readFileSync(file, "utf8")) as { lights: Record<string, Sun> };
/** Gebaute Stände. Der Frühling kommt mit seiner eigenen Lichtschicht dazu. */
const STANDS: Partial<Record<Season, string>> = { herbst: "sonne", winter: "sonne-winter" };

for (const [season, name] of Object.entries(STANDS) as [Season, string][]) {
  test(`FA-E-34: Lehrgang, ${season}: Der Schatten des Fensterkreuzes trifft die Marke der Mittagslinie auf 5 cm`, () => {
    const { position: p, target: t } = lights[name], [x, y, z] = p.map((v, i) => t[i] - v);
    // Vom Querholz in Richtung des Lichts bis auf den Boden
    const way = -WINDOW.bar / y, hit = { x: ROOM.w + WINDOW.sash + x * way, z: WINDOW.z + z * way };
    assert.ok(Math.abs(hit.x - markOf(season)) < 0.05, `Schatten bei x ${hit.x.toFixed(2)}, Marke bei ${markOf(season).toFixed(2)}`);
    assert.ok(Math.abs(hit.z - LINE.z) < 0.02, `Schatten des Pfostens bei z ${hit.z.toFixed(2)}, Linie bei ${LINE.z}`);
  });
}
test("FA-E-34: Lehrgang: Die Sonne steht so nah, dass die Schattenkarte bis zur Lehrsaaltür reicht", () => {
  for (const name of Object.values(STANDS)) {
    const { position: p, target: t } = lights[name], d = p.map((v, i) => t[i] - v), far = Math.hypot(...d);
    const deepest = Math.max(...[0, ROOM.h].map((y) => ([0 - p[0], y - p[1], 0].reduce((sum, v, i) => sum + (v * d[i]) / far, 0))));
    assert.ok(deepest < 18.5, `${name}: Die linke Wand liegt ${deepest.toFixed(1)} m hinter der Lampe, die Karte endet bei 19 m`);
  }
});
