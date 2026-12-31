// Die Aussicht aus dem Lehrsaal: In den Winterwochen liegt Schnee, und nur dann schneit es. Kapitel 2 und 3 erben den Raum.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

type Game = ReturnType<typeof loadGame>;
const chapter1 = loadGame(GAMES.kapitel1!), chapter2 = loadGame(GAMES.kapitel2!), chapter3 = loadGame(GAMES.kapitel3!);
const SNOW = "part:aussicht-schnee", BARE = "part:aussicht";
/** Alle Wochen, die ein Kapitel irgendwo setzt. Eine neue Winterwoche gehört in `WINTER` und in `jahr-schnee` des Raums. */
const weeksOf = ({ content }: Game) => [...new Set([...content.cutscenes.values(), ...content.rooms.values(), ...content.dialogs.values()].flatMap((c) => [...JSON.stringify(c).matchAll(/"setFlag","flag":"(zeit\.[\w-]+)"/g)].map((m) => m[1]!)))].sort();
const WINTER = ["zeit.s1w19", "zeit.s1w20", "zeit.s1w20-morgen", "zeit.s3w17", "zeit.s3w20"];

/** Gezeichnet wird die erste Kulisse, die steht. */
function look({ worlds, content }: Game, flags: string[]) {
  const world = worlds.get("lehrsaal")!, d = createRoomDrives(world, content.rooms.get("lehrsaal")!.def);
  d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  d.update(0);
  return { view: world.covers["aussicht"]!.find((n) => (d.shown.get(n) ?? 1) > 0), snows: d.isOn("emitters", "schnee-draussen") };
}
const expected = (week: string) => (WINTER.includes(week) ? { view: SNOW, snows: true } : { view: BARE, snows: false });

test("FA-E-41: Vor den Fenstern des Lehrsaals liegt in Kapitel 1 nur in Woche 19 und 20 Schnee, und nur dann schneit es", () => {
  const weeks = weeksOf(chapter1);
  assert.deepEqual(weeks.filter((w) => WINTER.includes(w)), WINTER.slice(0, 3));
  assert.ok(weeks.length > 8, weeks.join());
  assert.deepEqual(look(chapter1, []), { view: BARE, snows: false });
  for (const week of weeks) assert.deepEqual(look(chapter1, ["kapitel1.begonnen", week]), expected(week), week);
});

test("FA-E-87: In Kapitel 2 liegt vor dem Lehrsaal in Woche 17 und 20 Schnee, in keiner anderen Woche und auch nicht wegen alter Flags", () => {
  const { start, since } = chapter2.layer!, weeks = weeksOf(chapter2).filter((w) => /s[34]w/.test(w));
  assert.deepEqual(weeks.filter((w) => WINTER.includes(w)), WINTER.slice(3));
  for (const week of weeks) assert.deepEqual(look(chapter2, [...start.flags, since, week]), expected(week), week);
  for (const week of weeksOf(chapter1)) assert.deepEqual(look(chapter2, ["kapitel1.begonnen", week]), expected(week), `vor Kapitel 2: ${week}`);
});

test("FA-E-55: Kapitel 3 zeigt vor dem Lehrsaal nie Schnee, davor gelten die Wochen der früheren Kapitel", () => {
  const { start, since } = chapter3.layer!, weeks = weeksOf(chapter3).filter((w) => /s[56]w/.test(w));
  assert.ok(weeks.length > 2, weeks.join());
  for (const week of weeks) assert.deepEqual(look(chapter3, [...start.flags, since, week]), { view: BARE, snows: false }, week);
  for (const week of WINTER.slice(0, 3)) assert.deepEqual(look(chapter3, ["kapitel1.begonnen", week]), expected(week), week);
});
