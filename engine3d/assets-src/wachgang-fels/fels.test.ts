// Der Fels passt hinter die Bögen: In jedem steht ein Riss, und er bleibt auf der anderen Seite des Grabens.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createKit } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { cracks, CUT } from "../platz-stein/cracks.ts";
import { GAPS } from "../wachgang-huelle/plan.ts";
import { TRENCH, WATCH } from "./plan.ts";
import { rockOf } from "./rock.ts";

const made = createKit("wachgang-fels"), kit = ((made as unknown as { kit?: Kit }).kit ?? made) as Kit, k = WATCH.scale;
/** Kamera aus base.json: Höhe und Abstand, `x` mit der Figur zwischen Anfang und Versteck 3 */
const EYE = { y: 2.5, z: 13.2 };

test("FA-E-31: Durch jeden Bogen des Wachgangs sieht man einen glühenden Riss, egal wo Vita steht", () => {
  const { near } = cracks(kit, kit.rng("fels-nah"), WATCH.courses), far = (EYE.z - WATCH.z + 1) / (EYE.z - 0.6);
  for (const eye of [5.3, 8]) for (const gap of GAPS) {
    let seen = 0;
    for (let dx = -1; dx <= 1; dx += 0.05) for (let y = 0.6; y <= 3; y += 0.1) if (near((eye + (gap + dx - eye) * far - WATCH.x) * k, (EYE.y + (y - EYE.y) * far) * k).n < CUT.foot) seen++;
    assert.ok(seen > 25, `Bogen ${gap} von ${eye}: ${seen} Stellen`);
  }
});
test("FA-E-31: Der Fels bleibt hinter dem Graben, und seine Glut liegt nirgends vor dem Gestein", () => {
  const { stone, glow, front } = rockOf(kit, WATCH);
  for (const g of [stone, glow]) { g.computeBoundingBox(); assert.ok(g.boundingBox!.max.z < TRENCH.floor - 0.7, `reicht bis z ${g.boundingBox!.max.z.toFixed(2)}`); }
  for (let x = -3; x < 19; x += 1) assert.ok(front(x) < TRENCH.floor - 0.7);
  assert.ok(stone.boundingBox!.max.z > glow.boundingBox!.max.z);
});
