// P-R01 „Trennen und neu verbinden“: der Lösungsweg, die Umwege und jede Reihenfolge der Handgriffe am Prüfungstisch.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { toCommand, type WalkthroughStep } from "@engine/core/walkthrough/steps.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { content, files } = loadGame(GAMES.hauptspiel!), WAY = (files["content/walkthrough.json"] as { steps: WalkthroughStep[] }).steps;
/** Bis Vita im Prüfungssaal steht */
const ARRIVE = WAY.slice(0, WAY.findIndex((s) => s.do === "exit" && s.target === "hotspot-tuer-pruefungssaal") + 1);
const KUPFER = "hotspot-kupferfigur", ZINN = "hotspot-zinnfigur", PRUEFER = "statist-pruefer";
const use = (item: string, target: string) => ({ do: "useItem", item, target }) as WalkthroughStep, take = (target: string) => ({ do: "interact", target, verb: "take" }) as WalkthroughStep;
const POTIONS = [take("hotspot-klaerwasser"), take("hotspot-bindeleim")];

function play(steps: readonly WalkthroughStep[]) {
  const { startRoom: room, startSpawn: spawn } = content.game!, runtime = createRuntime(content, { room, spawn }), said: string[] = [], failed: string[] = [];
  runtime.events.on("say", (e) => said.push(e.text));
  runtime.events.on("error", (e) => failed.push(e.code));
  runtime.start();
  /** `false`, wenn es diesen Schritt gerade nicht gibt */
  const step = (s: WalkthroughStep) => { const c = toCommand(s), ok = c.ok && runtime.dispatch(c.command).ok; assert.ok(settle(runtime, { ...DEFAULTS, tickMs: 500 })); return ok; };
  for (const s of steps) assert.ok(step(s), JSON.stringify(s));
  const { state } = runtime;
  return { state, said, failed, step, count: (item: string) => state.inventory.get(item) ?? 0, key: () => JSON.stringify([state.ended, [...state.flags].sort(), [...state.inventory].filter(([, n]) => n > 0).sort()]) };
}

test("FA-E-40: P-R01 geht auf dem Lösungsweg auf, der Prüfer nimmt den Zinnkopf zurück", () => {
  const game = play(WAY);
  assert.ok(game.state.ended);
  assert.deepEqual([game.count("pruefungsstueck"), game.count("kupferkopf"), game.count("zinnkopf"), game.failed], [0, 0, 0, []]);
});

test("FA-E-40: P-R01 geht auch auf Umwegen auf: falsches Paar zuerst, Zinnfigur zuerst, Bindeleim ohne Kopf", () => {
  const split = [...ARRIVE, ...POTIONS, use("klaerwasser", KUPFER), use("klaerwasser", ZINN)], finish = [use("kupferkopf", KUPFER), use("bindeleim", KUPFER), use("pruefungsstueck", PRUEFER)];
  const ways: Record<string, WalkthroughStep[]> = {
    "Nein, das passt nicht.": [use("zinnkopf", KUPFER), use("bindeleim", KUPFER)],
    "Die Zinnfigur ist wieder ganz. Verlangt ist aber die andere.": [use("zinnkopf", ZINN), use("bindeleim", ZINN)],
    "Ohne Kopf gibt es nichts zu kleben.": [use("bindeleim", KUPFER)],
  };
  for (const [text, way] of Object.entries(ways)) {
    const game = play([...split, ...way, ...finish]);
    assert.ok(game.said.includes(text), text);
    assert.deepEqual([game.state.ended, game.failed], [true, []], text);
  }
});

test("FA-E-40: P-R01 hat keine Sackgasse: Nach jeder Reihenfolge der Handgriffe ist das Ende noch erreichbar", () => {
  const moves = [...POTIONS, ...[KUPFER, ZINN].flatMap((t) => [take(t), ...["klaerwasser", "bindeleim", "kupferkopf", "zinnkopf"].map((i) => use(i, t))]), use("pruefungsstueck", PRUEFER)];
  const start = play(ARRIVE).key(), paths = new Map<string, WalkthroughStep[]>([[start, []]]), before = new Map<string, Set<string>>(), ends = new Set<string>();
  // Die Karte wächst beim Durchgehen, bis kein neuer Spielstand mehr dazukommt.
  for (const [from, path] of paths) {
    if (ends.has(from)) continue;
    for (const move of moves) {
      const game = play([...ARRIVE, ...path]);
      if (!game.step(move)) continue;
      const to = game.key();
      assert.deepEqual(game.failed, [], JSON.stringify([...path, move]));
      before.set(to, (before.get(to) ?? new Set()).add(from));
      if (game.state.ended) ends.add(to);
      if (!paths.has(to)) paths.set(to, [...path, move]);
    }
  }
  assert.ok(paths.size >= 30 && ends.size > 0, `${paths.size} Spielstände, ${ends.size} Enden`);
  const solvable = new Set(ends);
  for (const at of solvable) for (const from of before.get(at) ?? []) solvable.add(from);
  assert.deepEqual([...paths].filter(([key]) => !solvable.has(key)).map(([, path]) => path), []);
});
