// Bibliothek und Magazin aus Kapitel 1 (K1-R04) in Grau: Jedes Ziel ist zu treffen, Schild und Lageplan führen zum Regal vom Leihzettel,
// und das Licht im Magazin ist Vitas Stein. Die Lösungswege stehen in kapitel1/wege/r04-*.json.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { NOTE } from "../../assets-src/bibliothek-regalgitter/index.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { shotName, talksOf } from "../features/director/dialogShots.ts";
import { badShot, blockedFloor, content, crowded, leavesPicture, play, roomOf, speakersOf, targetsOf, worlds, type Game } from "./kapitel1Stage.ts";
import { goalAt, standardGoal } from "./viewCamera.ts";

const LIB = "bibliothek", STORE = "magazin", library = roomOf(LIB), store = roomOf(STORE), SHELVES = Object.keys(store.hotspots!).filter((h) => h.startsWith("hotspot-regal-"));
type Lamp = { type: string; intensity: number; shadow?: string; carried?: { give: string }; figures?: true };
const lampsOf = (room: string) => Object.values((JSON.parse(readFileSync(`${ROOT}kapitel1/world3d/${room}/lights.json`, "utf8")) as { lights: Record<string, Lamp> }).lights).filter((l) => !l.figures);
const all = (list: readonly Effect[] = []): Effect[] => list.flatMap((e) => [e, ...(e.type === "if" ? [...all(e.then), ...all(e.else)] : [])]);
const said = (list: readonly Effect[] = []) => all(list).flatMap((e) => (e.type === "say" ? [e.text] : [])).join(" ");
const aims = (game: Game, targets: readonly string[]) => targets.flatMap((h) => { const hit = game.aim(h); return hit === h ? [] : [`${h}: ${hit}`]; });

test("FA-E-40: In der Bibliothek trifft ein Klick aus der Standardkamera jedes Ziel, Wege und Kameras sind frei", (t) => {
  const game = play(t);
  game.enter(LIB, ["zeit.s1w4"]);
  game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
  assert.deepEqual(aims(game, targetsOf(LIB, game.state)), []);
  assert.deepEqual([...blockedFloor(LIB), ...leavesPicture(game, LIB, "von-lehrgang"), ...new Set(crowded(game, LIB))], []);
});

test("FA-E-37: In der Bibliothek hat jedes Gespräch mit Fabula je Sprecher eine Ansicht, beide Gesichter sind frei", (t) => {
  const game = play(t), talks = talksOf(library), there = Object.keys(worlds.get(LIB)!.cameras).filter((n) => n.startsWith("gespraech-"));
  game.enter(LIB, ["zeit.s1w4"]);
  assert.deepEqual([...new Set(talks.map((k) => k.dialog))].sort(), ["r04-ausleihe", "r04-fabula", "r04-frage"]);
  assert.deepEqual([...new Set(talks.flatMap((k) => speakersOf(k.dialog).map((s) => shotName(k.dialog, s))))].sort(), there.sort());
  assert.deepEqual([...new Set(talks.flatMap((k) => speakersOf(k.dialog).flatMap((s) => badShot(game, LIB, k, s))))], []);
});

test("FA-E-40: Im Magazin ist jedes Ziel von seinem Platz aus zu treffen, jedes Gangschild auch vom Gitter aus", (t) => {
  const game = play(t), out: string[] = [], { hotspots = {}, spawns } = store;
  game.enter(STORE, ["magazin.betreten", "k1.r04.erlaubt", "k1.r04.licht"]);
  const { frame, world } = game.stage.active, from = (at: { x: number; y: number }) => game.look(goalAt(frame, world, [at.x, at.y]));
  assert.equal(SHELVES.length, 12);
  for (const [name, { walkTo }] of Object.entries(hotspots)) { from(walkTo); out.push(...aims(game, [name])); }
  from(spawns["von-bibliothek"]!);
  out.push(...aims(game, ["hotspot-gitter-bibliothek", "hotspot-gang-a", "hotspot-gang-h"]).map((s) => `vom Gitter ${s}`));
  assert.deepEqual([...out, ...blockedFloor(STORE), ...leavesPicture(game, STORE, "von-bibliothek"), ...crowded(game, STORE)], []);
});

test("FA-E-40: Leihzettel, Schild und Lageplan nennen zusammen genau das Regal, in dem das Buch steht", () => {
  const code = /„(\w) (\d+) \/ (\d)\.“/.exec(content.items.get("leihzettel")!.def.description!)!, [, shelf, year, number] = code, plan = said(library.hotspots!["hotspot-lageplan"]!.verbs.look);
  assert.match(said(library.hotspots!["hotspot-schild"]!.verbs.look), /Fach.*Jahr.*Regal/s);
  assert.match(plan, new RegExp(`Rechts ${shelf}, Geschichte`));
  assert.match(plan, /1 und 2 vorn, 3 und 4 hinten\. Die ungeraden stehen links/);
  const holds = SHELVES.filter((h) => all(store.hotspots![h]!.verbs.open).some((e) => e.type === "addItem" && e.item === "geschichtsbuch"));
  assert.deepEqual(holds, [`hotspot-regal-${shelf!.toLowerCase()}${number}`]);
  assert.equal(store.hotspots![holds[0]!]!.name, `Gang ${shelf}, hinten links`);
  // Auch wer das Schild nicht liest, findet am Brett die Jahre: In genau einem Regal je Gang liegt das Jahr vom Zettel.
  const years = SHELVES.filter((h) => { const [, a, b] = /Jahre (\d+) bis (\d+|heute)/.exec(said(store.hotspots![h]!.verbs.open))!; return Number(a) <= Number(year) && Number(year) <= (b === "heute" ? Infinity : Number(b)); });
  assert.deepEqual(years.sort(), ["hotspot-regal-a3", "hotspot-regal-g3", "hotspot-regal-h3"]);
});

test("FA-E-34: Im Magazin kommt das Licht von Vitas Stein, in der Bibliothek ist der Strahl auf dem Pult die einzige starke Lampe", () => {
  const [strong, ...rest] = lampsOf(STORE).sort((a, b) => b.intensity - a.intensity);
  assert.deepEqual([strong!.carried?.give, strong!.shadow, worlds.get(STORE)!.gives.leuchtstein?.from], ["leuchtstein", "dynamic", "player"]);
  assert.ok(rest.every((l) => l.carried !== undefined || l.intensity < strong!.intensity / 2));
  const [beam, ...glow] = lampsOf(LIB).sort((a, b) => b.intensity - a.intensity);
  assert.equal(beam!.type, "spot");
  assert.ok(glow.every((l) => l.intensity < beam!.intensity / 20));
});

const WRONG = SHELVES.filter((h) => h !== "hotspot-regal-g3").map((h) => `k1.r04.${h.slice("hotspot-".length)}`);
for (const n of [1, 2]) test(`FA-E-50: Lampe ${n} im Magazin macht den Stein beliebig oft wieder voll, ohne dass das Licht ausgeht`, (t) => {
  const { runtime, state, enter } = play(t), lit = ["magazin.betreten", "k1.r04.erlaubt", "k1.r04.licht"];
  enter(STORE, lit);
  Object.assign(state.player, store.spawns["von-bibliothek"]);
  for (const pair of [WRONG.slice(0, 2), WRONG.slice(-2)]) {
    runtime.runEffects(pair.map((flag) => ({ type: "setFlag", flag })));
    assert.deepEqual(runtime.dispatch({ type: "interact", target: `hotspot-lampe-${n}`, verb: "use" }), { ok: true });
    settle(runtime, DEFAULTS);
    assert.deepEqual([WRONG.filter((flag) => state.flags.has(flag)), state.flags.has("k1.r04.licht")], [[], true]);
  }
});

test("FA-E-50: Keine Lampe im Magazin trägt noch einen Zettel, und Vita liest am Regal vor, was dort steht", () => {
  for (const n of [1, 2]) assert.doesNotMatch(said(store.hotspots![`hotspot-lampe-${n}`]!.verbs.look), /Zettel|[Kk]alt/);
  assert.doesNotMatch(said(library.hotspots!["hotspot-lageplan"]!.verbs.look), /durchgestrichen/);
  assert.ok(said(library.hotspots!["hotspot-regal-verschlossen"]!.verbs.look).includes(`„${NOTE.join(" ")}“`));
  assert.match(content.items.get("geschichtsbuch")!.def.description!, /zwölf.*Weiter hinten fehlt eine Seite/);
});
