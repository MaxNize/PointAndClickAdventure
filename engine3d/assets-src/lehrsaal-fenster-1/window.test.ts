// Vita sagt: „Von ihm laufen Seile zu den Läden.“ Der Hebel schickt sie in den Boden, an jedem Fenster muss eines wieder herauskommen.
import assert from "node:assert/strict";
import test from "node:test";
import { type BufferGeometry, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { WINDOW } from "../lehrsaal-huelle/measures.ts";
import { pulley } from "./window.ts";

test("FA-E-40: Ein Seil kommt aus dem Boden, läuft über zwei Rollen und endet am Laden", () => {
  const { papier } = pulley(createKit("lehrsaal-fenster-1").kit), points = (g: BufferGeometry) => Array.from({ length: g.attributes.position.count }, (_, i) => new Vector3().fromBufferAttribute(g.attributes.position, i));
  const [up, over] = papier!.map(points), height = (list: Vector3[]) => [Math.min(...list.map((p) => p.y)), Math.max(...list.map((p) => p.y))];
  assert.ok(height(up!)[0]! <= 0, "Das Seil endet über dem Boden");
  assert.ok(height(up!)[1]! > 4.6 && height(over!)[1]! > 4.6, "Das Seil erreicht die obere Rolle nicht");
  assert.ok(Math.min(...over!.map((p) => Math.abs(Math.hypot(p.x - WINDOW.half, p.z)))) < 0.08, "Das Seil endet nicht am Fenster");
});
