import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { createKit } from "../kit/index.ts";
import { weeks } from "./floor.ts";
import { LINE, markOf, MOON, type Season, WINDOW, ROOM } from "./measures.ts";
import { plinth, STAND } from "./walls.ts";

type Sun = { position: [number, number, number]; target: [number, number, number] };
const file = new URL("../../kapitel1/world3d/lehrgang/lights.json", import.meta.url);
const { lights } = JSON.parse(fs.readFileSync(file, "utf8")) as { lights: Record<string, Sun> };
const STANDS: Record<Season, string> = { herbst: "sonne", winter: "sonne-winter", fruehling: "sonne-fruehling" };

for (const [season, name] of Object.entries(STANDS) as [Season, string][]) {
  test(`FA-E-34: Lehrgang, ${season}: Der Schatten des Fensterkreuzes trifft die Marke der Mittagslinie auf 5 cm`, () => {
    const { position: p, target: t } = lights[name], [x, y, z] = p.map((v, i) => t[i] - v);
    // Vom Querholz in Richtung des Lichts bis auf den Boden
    const way = -WINDOW.bar / y, hit = { x: ROOM.w + WINDOW.sash + x * way, z: WINDOW.z + z * way };
    assert.ok(Math.abs(hit.x - markOf(season)) < 0.05, `Schatten bei x ${hit.x.toFixed(2)}, Marke bei ${markOf(season).toFixed(2)}`);
    assert.ok(Math.abs(hit.z - LINE.z) < 0.02, `Schatten des Pfostens bei z ${hit.z.toFixed(2)}, Linie bei ${LINE.z}`);
  });
}
test("FA-E-34: Lehrgang, Sommernacht: Das Mondlicht kommt aus der Richtung, in der der Mond am Himmel steht, und fällt vor Guttas Tür", () => {
  const { position: p, target: t } = lights["mond-sommer"], [x, y, z] = p.map((v, i) => v - t[i]), deg = 180 / Math.PI;
  assert.ok(Math.abs(Math.atan2(y, Math.hypot(x, z)) * deg - MOON.up) < 0.1 && Math.abs(Math.atan2(z, x) * deg - MOON.around) < 0.1);
  const way = WINDOW.bar / y, hit = ROOM.w - x * way;
  assert.ok(Math.abs(hit - 9) < 1.2 && WINDOW.z - z * way < 2, `Mitte des Flecks bei x ${hit.toFixed(2)}, z ${(WINDOW.z - z * way).toFixed(2)}`);
});
test("FA-E-34: Lehrgang: Die Sonne steht so nah, dass die Schattenkarte bis zur Lehrsaaltür reicht", () => {
  for (const name of [...Object.values(STANDS), "mond-sommer"]) {
    const { position: p, target: t } = lights[name], d = p.map((v, i) => t[i] - v), far = Math.hypot(...d);
    const deepest = Math.max(...[0, ROOM.h].map((y) => ([0 - p[0], y - p[1], 0].reduce((sum, v, i) => sum + (v * d[i]) / far, 0))));
    assert.ok(deepest < 18.5, `${name}: Die linke Wand liegt ${deepest.toFixed(1)} m hinter der Lampe, die Karte endet bei 19 m`);
  }
});
test("FA-E-40: Lehrgang: Die Wochenstriche der Mittagslinie stehen nie dichter als 12 cm, und keiner liegt in einem Zeichen", () => {
  const xs = weeks().sort((a, b) => a - b), half = LINE.plate[0] / 2;
  assert.ok(xs.length > 15, `nur ${xs.length} Striche`);
  for (const [i, x] of xs.slice(1).entries()) assert.ok(x - xs[i] >= 0.12, `Striche bei x ${xs[i].toFixed(2)} und ${x.toFixed(2)}`);
  for (const x of xs) for (const season of ["herbst", "winter", "fruehling"] as const) assert.ok(Math.abs(x - markOf(season)) > half, `Strich bei x ${x.toFixed(2)} liegt im Zeichen ${season}`);
});
test("FA-E-34: Lehrgang: Kein Stein des Sockels steht vor der Scheibe, sonst fällt nur durch die Fugen Licht", () => {
  const { kit } = createKit("lehrgang-huelle"), stones = plinth(kit, "right").map((g) => kit.place(g, STAND.right));
  for (const g of stones) {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!, across = min.z < WINDOW.z + WINDOW.half && max.z > WINDOW.z - WINDOW.half;
    assert.ok(!across || max.y <= WINDOW.sill, `Stein bei z ${min.z.toFixed(2)} bis ${max.z.toFixed(2)} reicht bis y ${max.y.toFixed(2)}, die Bank liegt bei ${WINDOW.sill}`);
  }
});
