import assert from "node:assert/strict";
import { test } from "node:test";
import type { TitlePhase } from "../title/gate.ts";
import { createCalm, REST_MS } from "./calm.ts";

function setup() {
  const s = { phase: "loading" as TitlePhase, wanted: false, moving: false, now: 0 };
  return { s, calm: createCalm({ phase: () => s.phase, wanted: () => s.wanted, moving: () => s.moving, now: () => s.now }) };
}

test("FA-E-38: Gegenstände warten, bis der Titel ruhig steht", () => {
  const { s, calm } = setup();
  assert.equal(calm(), false);
  s.now = 60_000; s.phase = "ready";
  assert.equal(calm(), false, "gerade erst bereit, gezählt wird ab jetzt");
  s.now += REST_MS - 1;
  assert.equal(calm(), false);
  s.now += 1;
  assert.equal(calm(), true);
});

test("FA-E-38: Während der Auffaltung und einer Fahrt ruht die Arbeit, danach geht sie sofort weiter", () => {
  const { s, calm } = setup();
  s.phase = "ready"; calm(); s.now = REST_MS;
  assert.equal(calm(), true);
  s.phase = "opening";
  assert.equal(calm(), false);
  s.wanted = true;
  assert.equal(calm(), false, "auch ein Gegenstand in der Tasche hält die Auffaltung nicht an");
  s.phase = "gone";
  assert.equal(calm(), true);
  s.moving = true;
  assert.equal(calm(), false);
});

test("FA-E-38: Fehlt in der Tasche ein Bildchen, wartet niemand auf den Titel", () => {
  const { s, calm } = setup();
  s.phase = "ready"; s.wanted = true;
  assert.equal(calm(), true);
});
