// Die Dreiecke der Unbekannten Person sind fest begrenzt. Die Grenze folgt aus ihrer Rolle. Gezählt wird die wirklich gebaute Figur.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { figureSchema } from "../../src/world/characterRig.ts";
import { counted } from "../kit/figur/density.ts";
import { limitFor } from "../kit/figur/limits.ts";
import { PLAN } from "./density.ts";
import { thinParts } from "./index.ts";

const LIMIT = limitFor(PLAN.role, "normal"), SLIM = await thinParts("normal"), TRIANGLES = counted(PLAN, SLIM.values(), "normal");

test("FA-E-35, FA-E-44: Die Unbekannte Person bleibt unter der Grenze ihrer Rolle und schöpft sie aus", () => {
  assert.equal(PLAN.role, figureSchema.parse(JSON.parse(fs.readFileSync(new URL("../../world3d/figuren/unbekannte-person.json", import.meta.url), "utf8"))).role, "Bau und Angaben nennen dieselbe Rolle");
  assert.ok(TRIANGLES <= LIMIT, `${TRIANGLES}`);
  assert.ok(TRIANGLES > 0.9 * LIMIT, `${TRIANGLES}: Das Budget ist verteilt, nicht verschenkt`);
});

test("FA-E-35: Über der Grenze bricht der Bau ab und nennt sie", () =>
  assert.throws(() => counted(PLAN, [{ index: new Uint32Array(3 * (LIMIT + 1)) }], "normal"), /figure\.triangles: 75\.001 Dreiecke, als Nebenfigur sind 75\.000 erlaubt/));

test("FA-E-35: Der Mantel trägt die Figur und bekommt den größten Anteil", () => {
  const { mantel, ...rest } = PLAN.share.normal;
  assert.ok(Object.values(rest).every((n) => n < mantel!));
});

test("FA-E-35: Das Abzeichen bleibt ein eigenes Teil, denn es trägt später die Farbe der Person", () => assert.ok(SLIM.has("material") && SLIM.has("fassung")));
