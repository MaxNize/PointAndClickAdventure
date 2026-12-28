// Fabulas Dreiecke sind fest begrenzt. Die Grenze folgt aus ihrer Rolle. Gezählt wird die wirklich gebaute Figur.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { figureSchema } from "../../src/world/characterRig.ts";
import { counted } from "../kit/figur/density.ts";
import { limitFor } from "../kit/figur/limits.ts";
import type { FreshPart } from "../kit/figur/shape.ts";
import { strayed } from "../kit/figur/tint.ts";
import { PLAN } from "./density.ts";
import { thinParts } from "./index.ts";

const LIMIT = limitFor(PLAN.role), SLIM = await thinParts("normal"), TRIANGLES = counted(PLAN, SLIM.values(), "normal");

test("FA-E-35, FA-E-44: Fabula bleibt unter der Grenze ihrer Rolle und schöpft sie aus", () => {
  assert.equal(PLAN.role, figureSchema.parse(JSON.parse(fs.readFileSync(new URL("../../kapitel1/world3d/figuren/fabula-membrana-bibliothekarin.json", import.meta.url), "utf8"))).role, "Bau und Angaben nennen dieselbe Rolle");
  assert.ok(TRIANGLES <= LIMIT, `${TRIANGLES}`);
  assert.ok(TRIANGLES > 0.9 * LIMIT, `${TRIANGLES}: Das Budget ist verteilt, nicht verschenkt`);
});

test("FA-E-35: Über der Grenze bricht Fabulas Bau ab und nennt sie", () =>
  assert.throws(() => counted(PLAN, [{ index: new Uint32Array(3 * (LIMIT + 1)) }], "normal"), /figure\.triangles: 75\.001 Dreiecke/));

test("FA-E-35: Haar und Strick tragen Fabulas Umriss, kein anderes Teil bekommt mehr", () => {
  const { haar, cape, zopf, futter, capesaum, ...rest } = PLAN.share.normal;
  assert.ok(Object.values(rest).every((n) => n < haar! && n < cape! + zopf! + futter! + capesaum!));
});

test("FA-E-35: Fabulas Pupillen, Irisränder und Lippen behalten beim Kürzen ihre Farbe", () => {
  for (const name of ["iris", "auge", "mund"]) { const { part, index, keep } = SLIM.get(name)!, wrong = strayed(part, index.map((v) => keep[v]!)); assert.ok(wrong < 0.003, `${name}: ${(wrong * 100).toFixed(1)} % der Fläche in falscher Farbe`); }
});

test("FA-E-35: Jeder Punkt in Fabulas Haar hat seine Faserrichtung", () => {
  const part = SLIM.get("haar")!.part as FreshPart, points = part.position.length / 3;
  assert.equal(part.along!.length / 4, points);
  for (let i = 0; i < points; i++) { const long = Math.hypot(...part.along!.subarray(i * 4, i * 4 + 3)); assert.ok(Math.abs(long - 1) < 0.01, `Punkt ${i}: Länge ${long}`); }
});
