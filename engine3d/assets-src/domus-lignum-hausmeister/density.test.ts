// Die Dreiecke des Hausmeisters sind fest begrenzt. Die Grenze folgt aus seiner Rolle. Gezählt wird die wirklich gebaute Figur.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { figureSchema } from "../../src/world/characterRig.ts";
import { limitFor } from "../kit/figur/limits.ts";
import { counted } from "../kit/figur/density.ts";
import { PLAN } from "./density.ts";
import { thinParts } from "./index.ts";

const LIMIT = limitFor(PLAN.role, "normal"), TRIANGLES = counted(PLAN, (await thinParts("normal")).values(), "normal");

test("FA-E-35: Der Hausmeister bleibt unter der Grenze seiner Rolle und schöpft sie aus", () => {
  assert.equal(PLAN.role, figureSchema.parse(JSON.parse(fs.readFileSync(new URL("../../world3d/figuren/domus-lignum-hausmeister.json", import.meta.url), "utf8"))).role, "Bau und Angaben nennen dieselbe Rolle");
  assert.ok(TRIANGLES <= LIMIT, `${TRIANGLES}`);
  assert.ok(TRIANGLES > 0.9 * LIMIT, `${TRIANGLES}: Das Budget ist verteilt, nicht verschenkt`);
});

test("FA-E-35: Über der Grenze bricht der Bau ab und nennt sie", () =>
  assert.throws(() => counted(PLAN, [{ index: new Uint32Array(3 * (LIMIT + 1)) }], "normal"), /figure\.triangles: 100\.001 Dreiecke, als wichtige Figur sind 100\.000 erlaubt/));

test("FA-E-35: Haar und Bart bekommen den größten Anteil, höchstens 25.000", () => {
  const { haar, bart, ...rest } = PLAN.share.normal;
  assert.ok(haar! + bart! <= 25_000 && Object.values(rest).every((n) => n < haar!));
});
