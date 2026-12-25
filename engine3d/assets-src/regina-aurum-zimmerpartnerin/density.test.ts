// Reginas Dreiecke sind fest begrenzt (100.000). Gezählt wird die wirklich gebaute Figur.
import assert from "node:assert/strict";
import { test } from "node:test";
import { counted } from "../kit/figur/density.ts";
import { DETAIL, PLAN } from "./density.ts";
import { TRIANGLES } from "./index.ts";

test("FA-E-35: Regina hat höchstens 100.000 Dreiecke", () => {
  assert.equal(PLAN.limit.normal, 100_000);
  assert.equal(DETAIL, "normal", "Im Spiel gilt die normale Fassung");
  assert.ok(TRIANGLES <= PLAN.limit.normal, `${TRIANGLES}`);
  assert.ok(TRIANGLES > 0.9 * PLAN.limit.normal, `${TRIANGLES}: Das Budget ist verteilt, nicht verschenkt`);
});

test("FA-E-35: Über der Grenze bricht der Bau ab und nennt sie", () =>
  assert.throws(() => counted(PLAN, [{ index: new Uint32Array(3 * (PLAN.limit.normal + 1)) }], "normal"), /figure\.triangles.*100001.*100000/));

test("FA-E-35: Haar bekommt den größten Anteil, höchstens 35.000", () => {
  const { haar, kranz, ...rest } = PLAN.share.normal;
  assert.ok(haar! + kranz! <= 35_000 && Object.values(rest).every((n) => n < haar!));
});
