// P-R01 „Trennen und neu verbinden“: der Lösungsweg, die Umwege und jede Reihenfolge der Handgriffe am Prüfungstisch.
import assert from "node:assert/strict";
import test from "node:test";
import { Group } from "three";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { toCommand, type WalkthroughStep } from "@engine/core/walkthrough/steps.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { createDriveTarget } from "./applyDrives.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { content, files, worlds } = loadGame(GAMES.hauptspiel!), WAY = (files["content/walkthrough.json"] as { steps: WalkthroughStep[] }).steps;
/** Bis Vita im Prüfungssaal steht */
const ARRIVE = WAY.slice(0, WAY.findIndex((s) => s.do === "exit" && s.target === "hotspot-tuer-pruefungssaal") + 1);
const KUPFER = "hotspot-kupferfigur", ZINN = "hotspot-zinnfigur", PRUEFER = "statist-pruefer";
const apply = (item: string, target: string) => ({ do: "useItem", item, target }) as WalkthroughStep, take = (target: string) => ({ do: "interact", target, verb: "take" }) as WalkthroughStep;
const POTIONS: WalkthroughStep[] = [{ do: "craft", recipe: "klaerwasser" }, { do: "craft", recipe: "bindeleim" }];
/** Alchemiegegenstände gibt es ohne Grenze. Fürs Rätsel zählt nur, ob einer da ist, sonst fände `explore` immer neue Spielstände. */
const kinds = (item: string, count: number) => (content.items.get(item)?.def.type === "alchemie" ? Math.min(1, count) : count);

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
  return { state, passed, said, failed, step, count: (item: string) => state.inventory.get(item) ?? 0, key: () => JSON.stringify([state.ended, [...state.flags].sort(), [...state.inventory].filter(([, n]) => n > 0).map(([item, n]) => [item, kinds(item, n)]).sort()]) };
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

test("FA-G-01: wer im Saal noch nichts hergestellt hat, wird von Gutta, vom Prüfer und von beiden Flaschen aufs Buch gewiesen, danach nicht mehr", () => {
  const ask = (target: string, verb: string) => ({ do: "interact", target, verb }) as WalkthroughStep;
  const ways = [ask("cognitio-gutta-professor", "talk"), ask(PRUEFER, "talk"), ask("hotspot-klaerwasser", "look"), ask("hotspot-bindeleim", "look")];
  const hints = (steps: readonly WalkthroughStep[]) => ways.map((way) => { const game = play([...ARRIVE, ...steps]), before = game.said.length; assert.ok(game.step(way), JSON.stringify(way)); return /\b(Rezeptb|B)uch\b/.test(game.said.slice(before).join(" ")); });
  assert.deepEqual(hints([]), [true, true, true, true]);
  assert.deepEqual(hints(POTIONS), [true, false, false, false], "Gutta bleibt bei seinem Rat");
  assert.deepEqual(hints(POTIONS.slice(0, 1)), [true, true, false, true], "nur Klärwasser");
});

test("FA-G-01: die Flaschen auf dem Tisch lassen sich nicht nehmen, und im Korridor lässt sich schon herstellen", () => {
  for (const target of ["hotspot-klaerwasser", "hotspot-bindeleim"]) assert.deepEqual(Object.keys(content.rooms.get("pruefungssaal")!.def.hotspots![target]!.verbs ?? {}), ["look"]);
  const early = play([...ARRIVE.slice(0, -1), ...POTIONS, ARRIVE.at(-1)!]);
  assert.deepEqual([early.state.room, early.count("klaerwasser"), early.count("bindeleim"), early.failed], ["pruefungssaal", 1, 1, []]);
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

test("FA-E-45: Im Prüfungssaal steht in jedem Stand der Sonne eine Landschaft, im Wechsel dazu nur, was gerade geht", () => {
  const world = worlds.get("pruefungssaal")!, { def } = content.rooms.get("pruefungssaal")!, base = createRuntime(content, { room: "pruefungssaal", spawn: Object.keys(def.spawns)[0]! }).state;
  const FLAGS = ["pruefung.kupfer.getrennt", "pruefung.zinn.getrennt", "pruefung.kupfer.geklebt", "pruefung.bestanden"], stand = (n: number) => ({ ...base, flags: new Set(FLAGS.slice(0, n)) });
  const drives = createRoomDrives(world, def);
  drives.sync(stand(0), { snap: true });
  const nodes = new Map([...drives.shown.keys()].map((n) => [n, new Group()])), names = [...nodes.keys()].filter((n) => n.startsWith("part:aussicht-"));
  assert.equal(names.length, 9);
  const move = createDriveTarget(drives, (n) => nodes.get(n), world.covers), seen = () => { move(); return names.filter((n) => nodes.get(n)!.visible); };
  /** Die vorderste, die überhaupt steht: Sie sah man auch, als alle dahinter noch gezeichnet wurden. */
  const front = () => world.covers.aussicht!.find((n) => drives.shown.get(n)! > 0.01);
  const settle = (n: number, what: string) => {
    drives.sync(stand(n));
    for (let i = 0; i < 14 * 60; i++) {
      drives.update(1 / 60);
      const now = seen(), going = now.filter((name) => drives.shown.get(name)! < 0.999), when = `${what}, ${(i / 60).toFixed(2)} s`;
      assert.ok(now.includes(front()!), `${when}: ${front()} fehlt`);
      assert.equal(now.length, going.length + 1, `${when}: ${now.join(", ")}`);
    }
    const rest = seen();
    assert.equal(rest.length, 1, what);
    return rest[0]!.slice("part:aussicht-".length);
  };
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => settle(n, `Stand ${n + 1}`)), ["tag", "1", "3", "5", "daemmerung"]);
  // Geladen oder neu betreten, dann von Stand 1 gleich zum letzten
  for (const [n, name] of ["tag", "1", "3", "5", "daemmerung"].entries()) { drives.sync(stand(n), { snap: true }); assert.deepEqual(seen(), [`part:aussicht-${name}`]); }
  drives.sync(stand(0), { snap: true });
  assert.equal(settle(4, "von Stand 1 gleich zum letzten"), "daemmerung");
});
