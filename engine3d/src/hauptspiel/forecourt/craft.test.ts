// Zaun und Laternen ohne Grafik: Faser läuft der Stange nach, der Schein der Flamme endet am Schaft, die Scheibe kennt ihre Mitte.
import assert from "node:assert/strict";
import test from "node:test";
import { finish } from "../../world/steps.ts";
import { STEP } from "./academy/skin.ts";
import { CRAFT } from "./craft.ts";
import { WALL } from "./shapes.ts";
import { LAMPS, wayside } from "./wayside.ts";

const { position, look } = finish(wayside()).attributes, near = (layer: number) => Array.from({ length: position!.count }, (_, i) => i).filter((i) => Math.abs(look!.getX(i) - WALL - STEP * layer) < STEP / 4);

test("FA-E-40: Zaun aus Holz, Laternen aus Eisen und Glas, und die Faser läuft längs der Stangen", () => {
  const wood = near(CRAFT.holz);
  assert.ok(wood.length > 1000 && near(CRAFT.eisen).length > 1000 && near(CRAFT.glas).length === LAMPS.length * 36);
  let longest = 0;
  for (let i = 0; i < wood.length; i += 3) {
    const [a, b] = [wood[i]!, wood[i + 1]!], far = Math.hypot(position!.getX(a) - position!.getX(b), position!.getY(a) - position!.getY(b), position!.getZ(a) - position!.getZ(b));
    if (far > 0.5) { longest = Math.max(longest, far); assert.ok(Math.abs(Math.abs(look!.getW(a) - look!.getW(b)) / 10 - far) < 0.08, `Stange ${far.toFixed(2)} m, Muster ${(Math.abs(look!.getW(a) - look!.getW(b)) / 10).toFixed(2)} m`); }
  }
  assert.ok(longest > 1.5, `längste Stange ${longest.toFixed(2)} m`);
});

test("FA-E-40: Der Schein der Flamme ist am Kopf der Laterne hell und am Boden aus", () => {
  const [x, y, z] = LAMPS[0]!, shaft = near(CRAFT.eisen).filter((i) => Math.hypot(position!.getX(i) - x, position!.getZ(i) - z) < 0.2), glow = (low: number, high: number) => shaft.filter((i) => position!.getY(i) - y >= low && position!.getY(i) - y < high).map((i) => look!.getY(i));
  assert.ok(Math.max(...glow(-0.3, 0.3)) > 0.6, `am Kopf ${Math.max(...glow(-0.3, 0.3)).toFixed(2)}`);
  assert.ok(Math.max(...glow(-2, -1)) < 0.05, `am Boden ${Math.max(...glow(-2, -1)).toFixed(2)}`);
});
