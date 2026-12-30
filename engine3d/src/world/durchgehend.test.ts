// Das durchgehende Spiel (`gesamt`) als Ganzes: Es ist gültig, zeigt in jedem Kapitel dasselbe wie das Einzelspiel, braucht keinen festen
// Anfang und lässt sich an jeder Ruhestelle fortsetzen. Die Übergänge prüfen durchgehendKapitel1 bis durchgehendKapitel3.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import { collectUses } from "@engine/core/content/references.ts";
import { toSavedState } from "@engine/core/save/saveState.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { gameNamed } from "../../tools/lib/games.mjs";
import { begin, carryOver, chain, chapters, fullWays, play } from "./chainTesting.ts";
import { differing, fixedStart, layerOf, looksOf, viewer } from "./chainView.ts";
import { loadGame } from "./loadGame.ts";
import { resting, resume, step } from "./resumeTesting.ts";

/** Der Lösungsweg jedes Kapitels, jeder beginnt mit dem Endstand des vorigen. */
const MAIN: { steps: ReturnType<typeof fullWays>[number]["steps"]; from: SavedState | undefined }[] = [];
for (let chapter = 0, end: SavedState | undefined; chapter < chapters.length; chapter++) {
  const { steps } = fullWays(chapter)[0]!, from = end && carryOver(end);
  MAIN.push({ steps, from });
  end = toSavedState(play(steps, from).runtime.state);
}

/** Der Schnee an den Toren läuft in Kapitel 1 ohne Signal. Kapitel 2 schaltet ihn mit einem ab, das davor nur an ist. Zu sehen ist dasselbe. */
const ONLY_IN_CHAIN = ["nur rechts tore: Signal es-schneit"];

test("FA-E-92: Das durchgehende Spiel ist gültig, beginnt im Prolog und hat keinen festen Anfang", () => {
  assert.deepEqual([chain.errors, chain.issues], [[], []]);
  assert.deepEqual([chain.content.game?.startRoom, chain.layer], ["vorplatz", undefined]);
  assert.deepEqual(chapters.map(({ id }) => id), ["hauptspiel", "kapitel1", "kapitel2", "kapitel3"]);
  assert.deepEqual(chapters.map(({ id, since }) => since ?? id), ["hauptspiel", ...chapters.slice(1).map(({ id }) => `${id}.begonnen`)]);
});

test("FA-E-92: Jedes Kapitel zeigt auf seinem Lösungsweg dasselbe wie das Einzelspiel", () => {
  const both = viewer(chain), out = MAIN.slice(0, -1).flatMap(({ steps, from }, i) => {
    const looks = looksOf(steps, i === 0 ? undefined : fixedStart(i, from!));
    return differing(looks.map(viewer(loadGame(gameNamed(chapters[i]!.id)))), looks.map(both));
  });
  assert.deepEqual(out, ONLY_IN_CHAIN);
});

test("FA-E-92: Kein Flag, das der Inhalt liest, kommt nur aus dem festen Anfang eines Kapitels", () => {
  const { flagsRead, flagsSet } = collectUses(chain.content), layers = chapters.slice(1).map((_, i) => layerOf(i + 1)), own = new Set(layers.map(({ since }) => since));
  // Jeder feste Anfang setzt seine Flags genau einmal. Bleibt danach keine Stelle übrig, setzt sie sonst niemand.
  const sites = Map.groupBy(flagsSet, ({ flag }) => flag), starts = Map.groupBy(layers.flatMap(({ start }) => start.flags), (flag) => flag);
  const onlyFixed = (flag: string) => !own.has(flag) && starts.has(flag) && sites.get(flag)?.length === starts.get(flag)!.length;
  assert.deepEqual(flagsRead.filter(({ flag }) => onlyFixed(flag)).map(({ flag, file }) => `${flag} in ${file}`), []);
});

test("FA-E-92, NF-V-03: An jeder Ruhestelle der vier Lösungswege geht es nach dem Fortsetzen genauso weiter", () => {
  const wrong: string[] = [];
  let points = 0;
  for (const [chapter, { steps, from }] of MAIN.entries()) {
    const live = begin(from, wrong);
    for (let i = 0; i < steps.length && !live.state.ended; i++) {
      const again = resting(live) ? resume(chain.content, undefined, toSavedState(live.state)) : undefined, twin = typeof again === "string" ? undefined : again;
      if (again) points++;
      const failed = [typeof again === "string" ? again : undefined, step(live, twin, steps, i)].filter((e) => e !== undefined);
      wrong.push(...failed.map((e) => `${chapters[chapter]!.name}, vor Schritt ${i + 1}: ${e}`));
    }
  }
  assert.deepEqual(wrong, []);
  assert.ok(points >= 200, `nur ${points} Stellen geprüft`);
});
