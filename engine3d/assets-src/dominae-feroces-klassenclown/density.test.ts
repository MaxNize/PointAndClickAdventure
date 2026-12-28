// Dominaes Dreiecke sind fest begrenzt. Die Grenze folgt aus seiner Rolle. Gezählt wird die wirklich gebaute Figur.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { figureSchema } from "../../src/world/characterRig.ts";
import { counted } from "../kit/figur/density.ts";
import { limitFor } from "../kit/figur/limits.ts";
import { strayed } from "../kit/figur/tint.ts";
import { PLAN } from "./density.ts";
import { thinParts } from "./index.ts";

const LIMIT = limitFor(PLAN.role, "normal"), SLIM = await thinParts("normal"), TRIANGLES = counted(PLAN, SLIM.values(), "normal");

test("FA-E-35, FA-E-41: Dominae bleibt unter der Grenze seiner Rolle und schöpft sie aus", () => {
  assert.equal(PLAN.role, figureSchema.parse(JSON.parse(fs.readFileSync(new URL("../../kapitel1/world3d/figuren/dominae-feroces-klassenclown.json", import.meta.url), "utf8"))).role, "Bau und Angaben nennen dieselbe Rolle");
  assert.ok(TRIANGLES <= LIMIT, `${TRIANGLES}`);
  assert.ok(TRIANGLES > 0.9 * LIMIT, `${TRIANGLES}: Das Budget ist verteilt, nicht verschenkt`);
});

test("FA-E-35: Über der Grenze bricht der Bau ab und nennt sie", () =>
  assert.throws(() => counted(PLAN, [{ index: new Uint32Array(3 * (LIMIT + 1)) }], "normal"), /figure\.triangles: 75\.001 Dreiecke, .*75\.000 erlaubt/));

test("FA-E-35: Dominaes Pupillen, Irisränder und Lippen bleiben beim Kürzen sauber", () => {
  for (const name of ["iris", "auge", "mund"]) { const { part, index, keep } = SLIM.get(name)!, wrong = strayed(part, index.map((v) => keep[v]!)); assert.ok(wrong < 0.003, `${name}: ${(wrong * 100).toFixed(1)} % der Fläche in falscher Farbe`); }
});
