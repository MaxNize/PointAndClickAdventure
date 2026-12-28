import assert from "node:assert/strict";
import { test } from "node:test";
import { covers, createRest, LEAD, restBehindTitle } from "./behindTitle.ts";

test("FA-E-40: Nur ein stehender Titel deckt die Welt, ohne Titel läuft sie immer", () => {
  assert.deepEqual((["loading", "ready", "opening", "gone", "failed"] as const).map((p) => covers(true, p)), [true, true, false, false, false]);
  assert.equal(covers(false, "ready"), false);
});

test("FA-E-40: Hinter dem Titel ruht das Zeichnen nach ein paar Bildern, beim Beginn und nach einem Umbau läuft es sofort wieder", () => {
  let covered = true, busy = false;
  const draws = createRest({ covered: () => covered, busy: () => busy, signs: () => [] }), count = (n: number) => Array.from({ length: n }, draws).filter(Boolean).length;
  assert.deepEqual([count(LEAD + 50), count(5)], [LEAD, 0]);
  busy = true; assert.equal(count(3), 3);
  busy = false; assert.equal(count(LEAD + 50), LEAD, "der neue Aufbau übersetzt hinter dem Titel");
  covered = false; assert.equal(count(4), 4);
});

test("FA-E-40: Auch ein anderer Grafikwert oder eine andere Spielfigur wird hinter dem Titel gezeichnet, nicht erst im Übergang", () => {
  let graphics = {}, player = "vita";
  const draws = createRest({ covered: () => true, busy: () => false, signs: () => [graphics, player] }), count = (n: number) => Array.from({ length: n }, draws).filter(Boolean).length;
  count(LEAD + 5);
  graphics = {}; assert.equal(count(LEAD + 50), LEAD, "nur der Schalter „Samt“, ohne Umbau");
  player = "regina"; assert.equal(count(LEAD + 50), LEAD);
  assert.equal(count(50), 0);
});

test("FA-E-40: Wer hinter dem Titel zeichnet, erfährt es: Nur dort dürfen unnötige Teile der Bildkette mitlaufen", () => {
  const drawn = (titled: boolean) => { const got: boolean[] = [], rest = restBehindTitle(titled, { state: "fertig" }, () => []); rest.next(); rest.draw((unseen) => got.push(unseen)); return got; };
  assert.deepEqual([drawn(true), drawn(false)], [[true], [false]]);
});
