// Der Fels passt hinter die Bögen: In jedem steht ein Riss, und er bleibt auf der anderen Seite des Grabens.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MathUtils, Vector3 } from "three";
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
test("FA-E-34: Das Hauptlicht hinter dem Fels brennt die Glut nirgends weiß", () => {
  // Die Glut nimmt Licht an. Stand die Lampe 30 cm hinter dem Riss, leuchtete eine Bruchfläche im dritten Bogen reinweiß.
  const { lights } = JSON.parse(readFileSync(new URL("../../kapitel2/world3d/wachgang/lights.json", import.meta.url), "utf8")) as { lights: { rissschein: { position: [number, number, number]; target: [number, number, number]; angle: number; soft: number; intensity: number; decay: number } } };
  const { position, target, angle, soft, intensity, decay } = lights.rissschein, lamp = new Vector3(...position), aim = new Vector3(...target).sub(lamp).normalize(), { position: at, normal } = rockOf(kit, WATCH).glow.attributes, p = new Vector3(), n = new Vector3();
  let most = 0;
  // Sichtbar ist die Glut nur über der Sohle des Grabens.
  for (let i = 0; i < at!.count; i++) {
    const to = lamp.clone().sub(p.fromBufferAttribute(at!, i)), far = to.length();
    if (p.y > TRENCH.floor && p.y < WATCH.seen[1]) most = Math.max(most, (intensity * far ** -decay * MathUtils.smoothstep(-to.dot(aim) / far, Math.cos(angle * MathUtils.DEG2RAD), Math.cos(angle * (1 - soft) * MathUtils.DEG2RAD)) * to.dot(n.fromBufferAttribute(normal!, i))) / far);
  }
  assert.ok(most < 1.5, `bis ${most.toFixed(1)}`);
});
