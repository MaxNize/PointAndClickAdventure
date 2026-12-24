// Museumsschild und Gehörschutz gegen den Grundriss.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { MUFFS, SIGN } from "./index.ts";

test("FA-E-32: Schild: Umriss wie im Grundriss, Gehörschutz bleibt in seinem Kasten unter dem Schild", () => {
  const plan = JSON.parse(fs.readFileSync("tools/content3d/grundriss.json", "utf8")).maschinenraum, near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} statt ${b}`);
  const [x0, x1, , , low, top] = plan.hotspots["hotspot-schild-logik"].box as [number, number, number, number, number, number], box = plan.objekte.gehoerschutz as number[];
  near(SIGN.w, (x1 - x0) * 0.005, "Breite"); near(SIGN.h, (top - low) / 100, "Höhe"); near(SIGN.y, (top + low) / 200, "Mitte");
  assert.ok(MUFFS.low >= box[4]! / 100 && MUFFS.top <= box[5]! / 100 && MUFFS.top < SIGN.y - SIGN.h / 2, "Gehörschutz ragt aus seinem Kasten");
  assert.ok(MUFFS.w <= (box[1]! - box[0]!) * 0.005 + 1e-6, "Gehörschutz zu breit");
});
