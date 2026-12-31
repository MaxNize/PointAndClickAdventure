// Stimmung im Kellerflügel in den Ferien (Kapitel 3): Wer davorsteht, versperrt nichts, und nach dem Besuch im Labor ist die Nische frei. Gespielt im Kern, ohne Grafik.
import assert from "node:assert/strict";
import test from "node:test";
import { evalCondition, initialState } from "../../../src/engine/core/state/conditions.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), ROOM = "kellerfluegel", { def } = game.content.rooms.get(ROOM)!, KEEPER = "domus-lignum-hausmeister", SEEN = "k3.keller.stimmung-a";
const BEGUN = ["k2.r07.geloest", ...[1, 2, 3].map((n) => `kapitel${n}.begonnen`)], HOLIDAY = [...BEGUN, "zeit.s5ferien", "tag.abend"];
type State = { flags: readonly string[]; room: string; speech?: { text: string } | null };
const shows = (visibleIf: Parameters<typeof evalCondition>[0] | undefined, flags: string[]) => !visibleIf || evalCondition(visibleIf, { ...initialState(), flags: new Set(flags) });
const keepers = (flags: string[]) => def.characters!.filter((c) => c.character === KEEPER && shows(c.visibleIf, flags)).length, niche = (flags: string[]) => shows(def.hotspots!["hotspot-nische"]!.visibleIf, flags);

/** Spielt einen Schritt im Kellerflügel und gibt den Stand danach zurück */
function step(action: object, flags: string[]): State {
  const states: State[] = [], way = { schemaVersion: 1, from: { room: ROOM, player: { x: 420, y: 1250, facing: "back" }, flags, inventory: [] }, steps: [action], expect: { without: ["k3.r03.schwarz"] } };
  const { failure, errors } = playWay(game, way as never, (s: State) => { states.push({ flags: [...s.flags], room: s.room }); });
  assert.deepEqual([failure, errors], [undefined, []]);
  return states.at(-1)!;
}

test("FA-E-86: In den Ferien steht der Hausmeister vor der Nische, nach dem Labor nicht mehr", () => {
  assert.deepEqual([keepers(HOLIDAY), niche(HOLIDAY)], [1, false]);
  const { room, flags } = step({ do: "exit", target: "hotspot-tuer" }, HOLIDAY);
  assert.deepEqual([room, flags.includes(SEEN)], ["kellerraum", true]);
  assert.deepEqual([keepers([...flags]), niche([...flags])], [0, true]);
});

test("FA-E-86: Zu jeder anderen Zeit in Kapitel 3 steht er nicht im Kellerflügel, und in Woche 2 ist die Nische frei", () => {
  for (const time of ["zeit.s5w1", "zeit.s5w10", "zeit.s6w1", "zeit.s6w2", "zeit.s6w4"]) assert.equal(keepers([...BEGUN, time]), 0, time);
  assert.ok(niche([...BEGUN, "zeit.s6w2"]));
  assert.ok(!step({ do: "exit", target: "hotspot-tuer" }, [...BEGUN, "zeit.s6w2"]).flags.includes(SEEN));
});

test("FA-E-86: Wer sich an die Nische nicht erinnert oder nie darin stand, spricht auch nicht davon", () => {
  const look = def.characters!.find((c) => c.character === KEEPER && shows(c.visibleIf, HOLIDAY))!.verbs!.look as unknown as [{ cond: Parameters<typeof evalCondition>[0]; then: { text: string }[]; else: { text: string }[] }];
  const says = (...more: string[]) => (shows(look[0].cond, [...HOLIDAY, ...more]) ? look[0].then : look[0].else)[0]!.text;
  assert.match(says(), /wo wir gestanden haben/);
  for (const flag of ["k2.r07.splitter", "k3.stufe.zwei"]) assert.doesNotMatch(says(flag), /wir/);
});
