// Die Tafel im Lehrsaal zeigt zu jeder Zeit genau ein Bild. Nur Honors Rechnung steht neben dem von Creare Creta.
import assert from "node:assert/strict";
import test from "node:test";
import { type Chalk } from "../../assets-src/kit/chalk.ts";
import { PICTURES } from "../../assets-src/tafel/pictures.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { isVisible } from "@engine/core/state/conditions.ts";
import { content, DARK, LIGHT, play, roomOf } from "./kapitel1Stage.ts";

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

/** Was mit Kreide geschrieben ist, ohne die Striche zu bauen */
function writtenOn(part: string): string[] {
  const out: string[] = [], c = new Proxy({}, { get: (_, key) => (text: unknown) => { if (key === "write") out.push(String(text)); return 0; } }) as Chalk;
  PICTURES[part.replace("tafel-", "") as keyof typeof PICTURES](c);
  return out;
}

test("FA-E-40: Was Vita an der Tafel vorliest, steht in dieser Stunde wirklich dort", () => {
  const said = TIMES.map(([when, flags, shown]) => {
    const runtime = createRuntime(content, { room: "lehrsaal", spawn: "von-lehrgang" }), lines: string[] = [];
    runtime.events.on("say", ({ text }) => lines.push(text));
    for (const flag of flags) runtime.setFlag(flag);
    runtime.runEffects(roomOf("lehrsaal").hotspots!["hotspot-tafel"]!.verbs.look!);
    assert.equal(lines.length, 1, when);
    const board = shown.flatMap(writtenOn).join("\n").toLowerCase(), quotes = [...lines[0]!.matchAll(/„([^“]+)“/g)].map((m) => m[1]!);
    for (const quote of quotes) assert.ok(board.includes(quote.toLowerCase()), `${when}: „${quote}“ steht nicht auf der Tafel`);
    // Honors Rechnung hat keine Überschrift, der Satz nennt ihn selbst
    assert.ok(quotes.length || (shown.includes("tafel-honor") && lines[0]!.includes("Honor")), `${when}: Der Satz nennt nichts vom Bild`);
    return lines[0]!;
  });
  // Neues Bild, neuer Satz: gleich bleibt er nur, solange auch das Bild gleich bleibt
  TIMES.forEach(([when, , shown], i) => TIMES.slice(0, i).forEach(([, , before], k) => assert.equal(said[i] === said[k], String(shown) === String(before), when)));
});
