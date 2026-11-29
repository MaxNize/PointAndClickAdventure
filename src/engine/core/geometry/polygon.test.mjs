// Tests der Polygon-Geometrie (FA-E-08): Punkt in der begehbaren Fläche, Rand eingeschlossen, beide Umlaufrichtungen.
import test from "node:test";
import assert from "node:assert/strict";
import { isInWalkable, signedArea } from "./polygon.ts";
import { properCrossing } from "./segment.ts";

// Begehbare Fläche des Testraums (content/rooms/testraum/room.json).
const outer = [[100, 700], [1820, 700], [1820, 1060], [100, 1060]];
const hole = [[800, 820], [1000, 820], [1000, 900], [800, 900]];
const room = { outer, holes: [hole] };
const reversed = { outer: [...outer].reverse(), holes: [[...hole].reverse()] };

const cases = [
  ["innen", [300, 950], true],
  ["außerhalb oberhalb", [300, 600], false],
  ["außerhalb rechts", [1900, 900], false],
  ["auf der Außenkante", [1820, 900], true],
  ["auf der Außenecke", [100, 700], true],
  ["im Loch", [900, 860], false],
  ["auf dem Lochrand", [900, 820], true],
  ["auf der Lochecke", [1000, 900], true],
  ["knapp im Loch", [900, 820.01], false],
  ["knapp außerhalb", [100, 699.99], false],
];

for (const [name, p, expected] of cases) {
  test(`FA-E-08: Punkt ${name} ${expected ? "liegt" : "liegt nicht"} in der Fläche, beide Umlaufrichtungen`, () => {
    assert.equal(isInWalkable(room, p), expected);
    assert.equal(isInWalkable(reversed, p), expected);
  });
}

test("FA-E-08: Fläche ohne Löcher", () => {
  assert.equal(isInWalkable({ outer }, [900, 860]), true);
});

test("FA-E-08: Vorzeichen der Fläche kehrt sich mit der Umlaufrichtung um", () => {
  assert.equal(Math.abs(signedArea(outer)), 1720 * 360);
  assert.equal(signedArea(outer), -signedArea([...outer].reverse()));
});

test("FA-E-08: echter Schnitt nur im Inneren beider Strecken", () => {
  assert.equal(properCrossing([0, 0], [10, 10], [0, 10], [10, 0]), 0.5);
  assert.equal(properCrossing([0, 0], [10, 10], [5, 5], [10, 0]), null, "Berührung in einem Endpunkt");
  assert.equal(properCrossing([0, 0], [10, 0], [5, 0], [20, 0]), null, "kollinear");
  assert.equal(properCrossing([0, 0], [10, 0], [0, 1], [10, 1]), null, "parallel");
});
