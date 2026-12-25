// Reginas Dreiecke sind fest begrenzt. Die Grenze folgt aus ihrer Rolle. Gezählt wird die wirklich gebaute Figur.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { figureSchema } from "../../src/world/characterRig.ts";
import { limitFor } from "../kit/figur/limits.ts";
import { counted } from "../kit/figur/density.ts";
import { DETAIL, PLAN } from "./density.ts";
import { TRIANGLES } from "./index.ts";

const LIMIT = limitFor(PLAN.role, "normal");

test("FA-E-35, FA-E-44: Regina bleibt unter der Grenze ihrer Rolle und schöpft sie aus", () => {
  assert.equal(PLAN.role, figureSchema.parse(JSON.parse(fs.readFileSync(new URL("../../world3d/figuren/regina-aurum-zimmerpartnerin.json", import.meta.url), "utf8"))).role, "Bau und Angaben nennen dieselbe Rolle");
  assert.equal(DETAIL, "normal", "Im Spiel gilt die normale Fassung");
  assert.ok(TRIANGLES <= LIMIT, `${TRIANGLES}`);
  assert.ok(TRIANGLES > 0.9 * LIMIT, `${TRIANGLES}: Das Budget ist verteilt, nicht verschenkt`);
});

test("FA-E-35: Über der Grenze bricht der Bau ab und nennt sie", () =>
  assert.throws(() => counted(PLAN, [{ index: new Uint32Array(3 * (LIMIT + 1)) }], "normal"), /figure\.triangles: 100\.001 Dreiecke, als wichtige Figur sind 100\.000 erlaubt/));

test("FA-E-35: Haar bekommt den größten Anteil, höchstens 35.000", () => {
  const { haar, kranz, ...rest } = PLAN.share.normal;
  assert.ok(haar! + kranz! <= 35_000 && Object.values(rest).every((n) => n < haar!));
});
