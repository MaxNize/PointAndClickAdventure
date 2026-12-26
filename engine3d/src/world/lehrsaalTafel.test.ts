// Die Tafel im Lehrsaal zeigt zu jeder Zeit genau ein Bild. Nur Honors Rechnung steht neben dem von Creare Creta.
import assert from "node:assert/strict";
import test from "node:test";
import { isVisible } from "@engine/core/state/conditions.ts";
import { DARK, LIGHT, play, roomOf } from "./kapitel1Stage.ts";

const W1 = [...LIGHT, "k1.r01.geloest"], W2 = [...W1, "zeit.s1w2"];
const TIMES: [when: string, flags: string[], shown: string[]][] = [
  ["erste Vorlesung", LIGHT, ["tafel-grundlagen"]], ["verdunkelt", DARK, ["tafel-grundlagen"]], ["bei Creare Creta", W1, ["tafel-techniken"]],
  ["Honor am Blei", W2, ["tafel-techniken", "tafel-honor"]], ["Trends", [...W2, "k1.w2.freunde"], ["tafel-trends"]],
];

test("FA-E-40: Auf der Tafel steht in jeder Stunde das passende Bild", (t) => {
  const game = play(t), parts = Object.entries(roomOf("lehrsaal").parts ?? {}).filter(([name]) => name.startsWith("tafel-"));
  assert.equal(parts.length, 4);
  for (const [when, flags, shown] of TIMES) {
    game.enter("lehrsaal", flags);
    assert.deepEqual(parts.filter(([, p]) => isVisible(p.visibleIf, game.state)).map(([name]) => name), shown, when);
  }
});
