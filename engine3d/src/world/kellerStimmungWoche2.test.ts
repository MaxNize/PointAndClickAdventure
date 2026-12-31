// Stimmung im Kellerflügel in Semester 6, Woche 2 (Kapitel 3): Der Mopp steht nur dann dort, und das erste Ansehen sagt etwas anderes als das zweite.
import assert from "node:assert/strict";
import test from "node:test";
import { evalCondition, initialState } from "../../../src/engine/core/state/conditions.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), { def } = game.content.rooms.get("kellerfluegel")!, MOP = "hotspot-keller-mopp";
const BEGUN = ["k2.r07.geloest", ...[1, 2, 3].map((n) => `kapitel${n}.begonnen`)];
const shows = (visibleIf: Parameters<typeof evalCondition>[0], flags: string[]) => evalCondition(visibleIf, { ...initialState(), flags: new Set(flags) });

test("FA-E-86: Der Mopp steht nur in Semester 6, Woche 2 im Kellerflügel, Modell und Klickziel zugleich", () => {
  for (const time of ["zeit.s5ferien", "zeit.s6w1", "zeit.s6w2", "zeit.s6w4"]) {
    const flags = [...BEGUN, time], seen = [def.parts!["k3-keller-mopp"]!.visibleIf!, def.hotspots![MOP]!.visibleIf!].map((c) => shows(c, flags));
    assert.deepEqual(seen, [time === "zeit.s6w2", time === "zeit.s6w2"], time);
  }
});

test("FA-E-86: Das erste Ansehen merkt sich der Spielstand, danach gilt der andere Satz", () => {
  const way = { schemaVersion: 1, from: { room: "kellerfluegel", player: { x: 420, y: 1250, facing: "back" }, flags: [...BEGUN, "zeit.s6w2", "k3.keller.woche2"], inventory: [] }, steps: [{ do: "interact", target: MOP, verb: "look" }], expect: { flags: ["k3.keller.stimmung-b"] } };
  const { failure, errors } = playWay(game, way as never);
  assert.deepEqual([failure, errors], [undefined, []]);
  const [look] = def.hotspots![MOP]!.verbs!.look as unknown as [{ cond: unknown; then: { text: string }[]; else: { text: string }[] }];
  assert.deepEqual(look.cond, { flag: "k3.keller.stimmung-b" });
  assert.notEqual(look.then[0]!.text, look.else[0]!.text);
});
