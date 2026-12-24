// Durch das Rost muss man aus der Standardkamera wirklich hinuntersehen, auch durch das äußerste Feld.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { GRATES } from "../maschinenraum-huelle/layout.ts";
import { BAR, DEPTH } from "./layout.ts";

const plan = JSON.parse(fs.readFileSync("tools/content3d/grundriss.json", "utf8")).maschinenraum as { objekte: Record<string, number[]>; kamera: { position: [number, number, number] } };

test("FA-E-32: Gitterroste: Grube so tief wie im Grundriss, Stäbe lassen mindestens ein Drittel frei", () => {
  assert.equal(DEPTH, -plan.objekte["gitterrost-links"]![4]! / 100);
  const [cx, cy, cz] = plan.kamera.position;
  for (const [x0, x1, z0, z1] of GRATES) for (const x of [x0, x1]) for (const z of [z0, z1]) {
    const across = 1 - (BAR.thick + (BAR.high * Math.abs(x - cx)) / cy) / BAR.pitch, along = 1 - (0.007 + (0.007 * (cz - z)) / cy) / BAR.cross;
    assert.ok(across * along > 1 / 3, `nur ${(across * along * 100).toFixed(0)} % frei bei x ${x}, z ${z}`);
  }
});
