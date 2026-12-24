// Glied hängt in Glied: Oberseite des unteren Drahts trifft Unterseite des oberen, nichts steckt ineinander.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CHAIN, EYE_Y, HOOK_SCALE, HOOK_Y } from "./layout.ts";

test("FA-E-32: Kette: Glieder liegen aneinander, erstes quer zur Öse, letztes quer zum Haken", () => {
  const center = (i: number) => EYE_Y - CHAIN.pitch * (i + 0.5), inside = CHAIN.length / 2 - CHAIN.wire;
  assert.ok(Math.abs(center(0) + inside - EYE_Y) < 1e-9, "das erste Glied liegt auf der Öse");
  for (let i = 1; i < CHAIN.links; i++) assert.ok(Math.abs(center(i) + inside - (center(i - 1) - inside)) < 1e-9);
  assert.equal(CHAIN.links % 2, 1);
  assert.ok(CHAIN.width - 2 * CHAIN.wire > CHAIN.wire * 1.5, "ein Glied passt quer durch das andere");
  // Bügel des Hakens: Mitte 9,5 mm über seinem Ursprung, Radius 7,5 mm, dann vergrößert
  assert.ok(Math.abs(HOOK_Y + 0.002 * HOOK_SCALE - (center(CHAIN.links - 1) - inside)) < 0.0005);
});
