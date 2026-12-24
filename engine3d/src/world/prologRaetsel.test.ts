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
const apply = (item: string, target: string) => ({ do: "useItem", item, target }) as WalkthroughStep, take = (target: string) => ({ do: "interact", target, verb: "take" }) as WalkthroughStep;
const POTIONS = [take("hotspot-klaerwasser"), take("hotspot-bindeleim")];

function play(steps: readonly WalkthroughStep[]) {
  const { startRoom: room, startSpawn: spawn } = content.game!, runtime = createRuntime(content, { room, spawn }), said: string[] = [], failed: string[] = [];
  runtime.events.on("say", (e) => said.push(e.text));
  runtime.events.on("error", (e) => failed.push(e.code));
  runtime.start();
  /** `false`, wenn es diesen Schritt gerade nicht gibt */
  const step = (s: WalkthroughStep) => { const c = toCommand(s), ok = c.ok && runtime.dispatch(c.command).ok; assert.ok(settle(runtime, { ...DEFAULTS, tickMs: 500 })); return ok; };
  // Zu Beginn spricht Gutta (`onEnter`)
  assert.ok(settle(runtime, { ...DEFAULTS, tickMs: 500 }));
  for (const s of steps) assert.ok(step(s), JSON.stringify(s));
  const { state } = runtime;
  /** P-R01 ist gelöst und abgegeben */
  const passed = () => state.flags.has("pruefung.bestanden");
  return { state, passed, said, failed, step, count: (item: string) => state.inventory.get(item) ?? 0, key: () => JSON.stringify([state.ended, [...state.flags].sort(), [...state.inventory].filter(([, n]) => n > 0).sort()]) };
}

test("FA-E-40: P-R01 geht auf dem Lösungsweg auf, der Prüfer nimmt den Zinnkopf zurück", () => {
  const game = play(WAY);
  assert.ok(game.state.ended);
  assert.deepEqual([game.count("pruefungsstueck"), game.count("kupferkopf"), game.count("zinnkopf"), game.failed], [0, 0, 0, []]);
});

test("FA-E-40: P-R01 geht auch auf Umwegen auf: falsches Paar zuerst, Zinnfigur zuerst, Bindeleim ohne Kopf", () => {
  const split = [...ARRIVE, ...POTIONS, apply("klaerwasser", KUPFER), apply("klaerwasser", ZINN)], finish = [apply("kupferkopf", KUPFER), apply("bindeleim", KUPFER), apply("pruefungsstueck", PRUEFER)];
  const ways: Record<string, WalkthroughStep[]> = {
    "Nein, das passt nicht.": [apply("zinnkopf", KUPFER), apply("bindeleim", KUPFER)],
    "Die Zinnfigur ist wieder ganz. Verlangt ist aber die andere.": [apply("zinnkopf", ZINN), apply("bindeleim", ZINN)],
    "Ohne Kopf gibt es nichts zu kleben.": [apply("bindeleim", KUPFER)],
  };
  for (const [text, way] of Object.entries(ways)) {
    const game = play([...split, ...way, ...finish]);
    assert.ok(game.said.includes(text), text);
    assert.deepEqual([game.passed(), game.failed], [true, []], text);
  }
});

const MOVES = [...POTIONS, ...[KUPFER, ZINN].flatMap((t) => [take(t), ...["klaerwasser", "bindeleim", "kupferkopf", "zinnkopf"].map((i) => apply(i, t))]), apply("pruefungsstueck", PRUEFER)];
/** Ein Handgriff nach dem Weg `path`. Ohne Ergebnis, wenn es ihn gerade nicht gibt. */
function after(path: readonly WalkthroughStep[], move: WalkthroughStep) {
  const game = play([...ARRIVE, ...path]);
  if (!game.step(move)) return undefined;
  assert.deepEqual(game.failed, [], JSON.stringify([...path, move]));
  return { key: game.key(), ended: game.passed() };
}
/** Alle Spielstände am Tisch mit einem Weg dorthin, dazu je Stand die Stände direkt davor */
function explore() {
  const paths = new Map<string, WalkthroughStep[]>([[play(ARRIVE).key(), []]]), before = new Map<string, Set<string>>(), ends = new Set<string>();
  const visit = (from: string, path: readonly WalkthroughStep[], move: WalkthroughStep) => {
    const next = after(path, move);
    if (!next) return;
    before.set(next.key, (before.get(next.key) ?? new Set()).add(from));
    if (next.ended) ends.add(next.key);
    if (!paths.has(next.key)) paths.set(next.key, [...path, move]);
  };
  // Die Karte wächst beim Durchgehen, bis kein neuer Spielstand mehr dazukommt.
  for (const [from, path] of paths) if (!ends.has(from)) for (const move of MOVES) visit(from, path, move);
  return { paths, before, ends };
}

test("FA-E-40: P-R01 hat keine Sackgasse: Nach jeder Reihenfolge der Handgriffe ist das Ende noch erreichbar", () => {
  const { paths, before, ends } = explore(), solvable = new Set(ends);
  assert.ok(paths.size >= 30 && ends.size > 0, `${paths.size} Spielstände, ${ends.size} Enden`);
  for (const at of solvable) for (const from of before.get(at) ?? []) solvable.add(from);
  assert.deepEqual([...paths].filter(([key]) => !solvable.has(key)).map(([, path]) => path), []);
});
