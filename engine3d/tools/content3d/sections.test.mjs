import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../lib/alias.mjs";
import { queryOf, sectionsOf, statesOf } from "./sections.mjs";

const { steps } = JSON.parse(fs.readFileSync(path.join(ROOT, "content3d/walkthrough.json"), "utf8"));
const states = statesOf(steps);

test("FA-E-31: Der Stand vor jedem Schritt kommt aus dem Kern, mit Anzahl der Gegenstände", () => {
  assert.equal(states.length, steps.length + 1);
  assert.deepEqual([states[0].room, states[0].inventory], ["foyer", {}]);
  const oil = steps.findIndex((s) => s.do === "combine");
  assert.equal(states[oil].room, "werkstatt");
  assert.ok(states[oil].inventory.zahnrad > 1);
  const query = new URLSearchParams(queryOf(states[oil]));
  assert.equal(query.get("items").split(",").filter((i) => i === "zahnrad").length, states[oil].inventory.zahnrad);
  assert.deepEqual(states.at(-1).errors, ["inventory.quest-limit"]);
});

test("FA-E-31: Abschnitte: ganzer Weg, Teilstück, je Besuch eines Raums einer, nie mitten im Gespräch", () => {
  assert.deepEqual(sectionsOf(steps, states), [{ from: 0, to: steps.length }]);
  assert.deepEqual(sectionsOf(steps, states, { von: 14, bis: 20 }), [{ from: 13, to: 20 }]);
  const foyer = sectionsOf(steps, states, { raum: "foyer" });
  assert.ok(foyer.length > 2);
  for (const { from, to } of foyer) for (let i = from; i < to; i++) assert.equal(states[i].room, "foyer");
  const choose = steps.findIndex((s) => s.do === "choose");
  assert.equal(sectionsOf(steps, states, { von: choose + 2, bis: choose + 2 })[0].from, choose - 1);
  assert.throws(() => sectionsOf(steps, states, { raum: "keller" }), /Es gibt: foyer/);
  assert.throws(() => sectionsOf(steps, states, { von: 5, bis: 4 }), /Schritte 1 bis/);
});
