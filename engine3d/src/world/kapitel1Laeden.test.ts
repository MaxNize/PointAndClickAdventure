// Läden im Lehrsaal: Der Hebel gehört dem Spieler, aber jeder Zeitsprung beginnt mit offenen Läden (FA-E-41).
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { content } from "./kapitel1Stage.ts";
import { loadGame } from "./loadGame.ts";

const SHUT = ["lehrsaal.laden-1", "lehrsaal.laden-2", "lehrsaal.laden-3", "lehrsaal.dunkel"];
/** Vor `zeit.s1w1` war niemand am Hebel. Vor dem letzten Morgen gehen die Läden schon in der Nacht auf (letzter-abend-ende), und bis zum Ende des Semesters am Tor kommt niemand mehr in den Lehrsaal. */
const ELSEWHERE = ["zeit.s1w1", "zeit.s1w20-morgen"], AT_THE_GATE = "semester1-ende";
/** Auf diesen Wegen beginnt jede Zeit des Kapitels, die nicht mit einem Abend anfängt, bis auf Woche 14 */
const JUMPS = ["platz-erst-umsehen", "r01-splitter-sofort", "zimmer-abend-woche2", "r09-venia-kommt-mit", "r07-splitter", "r05-splitter-sofort", "letzter-abend", "semester2-a-gerettet", "r06-splitter-sofort"];
type Step = { type?: string; flag?: string };
/** Alle Listen von Effekten in `value`, auch verschachtelte */
function listsIn(value: unknown): Step[][] {
  if (typeof value !== "object" || value === null) return [];
  return [...(Array.isArray(value) ? [value as Step[]] : []), ...Object.values(value).flatMap(listsIn)];
}
const timeOf = (flags: Iterable<string>) => [...flags].filter((f) => f.startsWith("zeit.")).join();

test("FA-E-41: Wo eine neue Zeit beginnt, gehen im selben Augenblick die Läden im Lehrsaal auf", () => {
  const lists = listsIn([...[...content.cutscenes.values()].filter((c) => c.id !== AT_THE_GATE), ...[...content.rooms.values()].map(({ def }) => def), ...content.dialogs.values()]), seen: string[] = [];
  for (const list of lists) list.forEach((step, at) => {
    const { type, flag } = step ?? {};
    if (type !== "setFlag" || !flag?.startsWith("zeit.") || ELSEWHERE.includes(flag)) return;
    seen.push(flag);
    const opened = list.filter((e, i) => e?.type === "clearFlag" && Math.abs(i - at) <= SHUT.length + 1).map((e) => e.flag);
    assert.deepEqual(SHUT.filter((f) => !opened.includes(f)), [], `${flag} lässt Läden zu`);
  });
  assert.equal(new Set(seen).size, 11, seen.join());
});

test("FA-E-41: Unterwegs sind die Läden nach jedem Zeitsprung offen, auch wenn sie vorher zu waren. Dunkel bleibt nur der Abend in Woche 2", () => {
  const game = loadGame(GAMES.kapitel1!), jumps = new Set<string>();
  for (const { name, way } of readWays(path.join(ROOT, "kapitel1/wege")).filter((w) => JUMPS.includes(w.name))) {
    const { from } = way as { from: { flags: string[] } }, start = [...from.flags, ...SHUT];
    playWay(game, { ...way, from: { ...from, flags: start } }, ({ flags }, step) => {
      const now = timeOf(flags), evening = flags.includes("zeit.s1w2") && flags.includes("tag.abend");
      if (now === timeOf(start) || evening) return;
      jumps.add(now);
      assert.deepEqual(flags.filter((f) => SHUT.includes(f)), [], `${name}, Schritt ${step + 1}: ${now}`);
    });
  }
  assert.equal(jumps.size, 9, [...jumps].join());
});
