// Zimmer, Halle und Büro in Kapitel 3: Was an einer Station noch nicht oder nicht mehr geht. Die Wege selbst spielt kapitel3Wege.test.ts.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), WAYS = readWays(path.join(ROOT, "kapitel3/wege"));
type Way = Parameters<typeof playWay>[1];
type Start = "s1-zimmer-ohne-regina" | "s2-halle-ohne-regina" | "s5-buero-liegen" | "s6-halle" | "s8-zimmer-leid" | "s8-halle-zettel";
/** Anfang eines hinterlegten Wegs, aber mit eigenen Schritten und zusätzlichen Flags */
function play(name: Start, steps: object[], more: string[] = []) {
  const { from } = WAYS.find((w) => w.name === name)!.way;
  let last = { room: "", flags: [] as string[] };
  const { failure } = playWay(game, { schemaVersion: 1, from: { ...from!, flags: [...(from!.flags ?? []), ...more] }, steps, expect: { flags: ["kapitel3.begonnen"] } } as unknown as Way, ({ room, flags }) => { last = { room, flags: [...flags] }; });
  return { failed: failure !== undefined, ...last };
}
const exit = (target: string) => ({ do: "exit", target }) as const;
const interact = (target: string, verb: string) => ({ do: "interact", target, verb }) as const;
const choose = (option: string) => ({ do: "choose", option }) as const;

test("FA-E-86: Vor der Aufgabe einer Station bleibt jede Tür von Zimmer, Halle und Büro zu", () => {
  const stays = [["s1-zimmer-ohne-regina", "hotspot-tuer-korridor", "zimmer"], ["s5-buero-liegen", "hotspot-tuer", "buero"], ["s6-halle", "hotspot-treppe", "halle"], ["s6-halle", "hotspot-kellertuer", "halle"], ["s8-zimmer-leid", "hotspot-tuer-korridor", "zimmer"], ["s8-halle-zettel", "hotspot-kellertuer", "halle"]] as const;
  for (const [name, door, room] of stays) assert.equal(play(name, [exit(door)]).room, room, `${name}, ${door}`);
});

test("FA-E-86: Eine Antwort in der Halle gibt es nur, wenn in Kapitel 2 dafür ein Splitter benutzt wurde", () => {
  const steps = [interact("hotspot-sockel", "use"), choose("splitter")];
  assert.equal(play("s8-halle-zettel", steps).failed, true);
  for (const flag of ["k2.r04.splitter", "k2.r05.splitter", "k2.r06.splitter", "k2.r07.splitter"]) assert.equal(play("s8-halle-zettel", steps, [flag]).failed, false, flag);
});

test("FA-E-86: Mit `rettung.regina` gibt es das zweite Klickziel in der Halle nicht, ohne es den Zettel im Zimmer nicht", () => {
  assert.equal(play("s2-halle-ohne-regina", [interact("hotspot-sockel", "look")]).failed, false);
  assert.equal(play("s2-halle-ohne-regina", [interact("hotspot-sockel", "look")], ["rettung.regina"]).failed, true);
  assert.equal(play("s1-zimmer-ohne-regina", [interact("hotspot-zettel", "look")]).failed, true);
  assert.equal(play("s1-zimmer-ohne-regina", [interact("hotspot-zettel", "look")], ["rettung.regina"]).failed, false);
});

test("FA-E-86: Ohne `rettung.regina` führt die Treppe der Halle vor dem Abschied ins Zimmer und dessen Tür zurück", () => {
  const up = [exit("hotspot-treppe")];
  assert.equal(play("s8-halle-zettel", up).room, "zimmer");
  assert.equal(play("s8-halle-zettel", [...up, exit("hotspot-tuer-korridor")]).room, "halle");
  assert.equal(play("s8-halle-zettel", up, ["rettung.regina"]).room, "halle");
});
