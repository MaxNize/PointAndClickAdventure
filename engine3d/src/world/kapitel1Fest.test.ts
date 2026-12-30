// Woche 14 bis 20 von Semester 2: Plakettenkunde im Lehrsaal, das Fest unter den Namenslampen, der Platz in der Nacht.
// Gerechnet wie die übrigen Räume (kapitel1Stage.ts), mit den Zielen und Figuren, die es dann gibt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Box3, Vector3 } from "three";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import { LAMPS } from "../../assets-src/festsaal-lampen/plan.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { content, play, roomOf, targetsOf } from "./kapitel1Stage.ts";
import { standardGoal } from "./viewCamera.ts";

type Signal = { when: Parameters<typeof evalCondition>[0]; drives: { do: string; node: string; on: number; off: number }[] };
const json = <T>(file: string) => JSON.parse(readFileSync(`${ROOT}${file}`, "utf8")) as T;
const NIGHT = ["festsaal.betreten", "k1.r07.geloest", "zeit.s2w14", "k1.s2.w20", "k1.s2.feier", "tag.abend"];
const HELPED = ["dominae", "fortuna", "gloria", "honor", "placere", "plus", "salus", "semper", "venia"], ALL = [...NIGHT, ...HELPED.map((n) => `rettung.${n}`)];
/** So viele Gäste wie möglich: Plus und Placere kommen nur ohne ihr Flag. */
const MOST = ALL.filter((f) => !["rettung.plus", "rettung.placere"].includes(f));
const guestsOf = (state: Parameters<typeof targetsOf>[1]) => targetsOf("festsaal", state).filter((h) => !h.startsWith("hotspot-"));

test("FA-E-40: Auf dem Fest trifft ein Klick jeden Gast, ob neun, zehn oder zwölf gekommen sind", (t) => {
  for (const [flags, guests] of [[NIGHT, 9], [ALL, 10], [MOST, 12]] as const) {
    const game = play(t);
    game.enter("festsaal", flags);
    game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
    const there = guestsOf(game.state);
    assert.equal(there.length, guests);
    assert.deepEqual(there.flatMap((h) => { const hit = game.aim(h); return hit === h ? [] : [`${h}: ${hit}`]; }), []);
  }
});

/** Paare, bei denen der vordere Gast den hinteren im Bild zu mehr als einem Viertel verdeckt, wenn Vita bei `x` steht. Gemessen am Rumpf, 0,48 m breit */
function hiddenPairs(game: ReturnType<typeof play>, x: number): string[] {
  const { stage, camera } = game, { active } = stage, wide = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
  game.look(standardGoal(active.frame, active.view, [x, 600]));
  const guests = guestsOf(game.state).map((id) => { const mid = new Box3().setFromObject(game.bodyOf(id)!).getCenter(new Vector3()), far = mid.distanceTo(camera.position); return { id: id.split("-")[0]!, far, x: mid.project(camera).x, half: 0.24 / (far * wide) }; });
  return guests.flatMap((a) => guests.filter((b) => a.far < b.far && Math.abs(b.x) < 1 && (a.half + b.half - Math.abs(a.x - b.x)) / (2 * b.half) > 0.25).map((b) => `${a.id} vor ${b.id}`));
}

test("FA-E-40: Auf dem Fest verdeckt kein Gast einen anderen, wo Vita auch steht. Nur Honor steht links im Saal vor Audacia", (t) => {
  const game = play(t);
  game.enter("festsaal", MOST);
  const seen = [400, 900, 1100, 1400, 1600, 1750, 2000, 2300, 2720].flatMap((x) => hiddenPairs(game, x).map((pair) => `${x}: ${pair}`));
  assert.deepEqual(seen.filter((s) => !s.endsWith("honor vor audacia")), []);
});

test("FA-E-40: Alle Gäste und Vita zusammen bleiben unter 1,5 Millionen Dreiecken", (t) => {
  const game = play(t);
  game.enter("festsaal", MOST);
  const count = (id: string) => json<{ triangles: number }>(`assets-out/${id}.report.json`).triangles;
  const sum = ["vita", ...guestsOf(game.state)].reduce((n, id) => n + count(id), 0);
  assert.ok(sum > 500_000 && sum < 1_500_000, `${sum} Dreiecke`);
});

test("FA-E-40: Eine Namenslampe brennt immer, nur auf dem Fest hängt sie an ihrem Flag", () => {
  const { signals } = json<{ signals: Record<string, Signal> }>("kapitel1/world3d/festsaal/szenen.json");
  const dark = (flags: readonly string[]) => Object.values(signals).filter(({ when }) => !evalCondition(when, { flags: new Set(flags), inventory: new Map() })).map(({ drives }) => drives[0]!.node.slice("part:lampe-".length)).sort();
  assert.deepEqual([dark(["zeit.s1w6"]), dark(ALL), dark(NIGHT)], [[], [], HELPED]);
  for (const id of HELPED) assert.ok(LAMPS.some((lamp) => lamp.id === id), id);
  for (const { drives } of Object.values(signals)) assert.deepEqual(drives.map((d) => [d.do, d.on, d.off]), [["glow", 1, 0]]);
});

test("FA-E-41: Nachts steht auf dem Platz nur der Hausmeister. Die Kamera steht drei Sekunden still, dann dreht er sich um, langsam, dann schneidet das Bild auf Schwarz", () => {
  const state = { flags: new Set(["k1.s2.nacht", "platz.betreten", "gebet.gesprochen"]), inventory: new Map<string, number>() };
  assert.deepEqual(roomOf("platz").characters!.filter((c) => evalCondition(c.visibleIf!, state)).map((c) => c.character), ["domus-lignum-hausmeister"]);
  const { steps } = json<{ steps: { type: string; ms?: number }[] }>("kapitel1/content/cutscenes/platz-nacht.json"), turned = steps.findIndex((s) => s.type === "setFlag");
  const scene = json<{ scenes: Record<string, { shots: { path: { t: number }[] }[]; look: { exposure: { keys: [number, number][] } }; plays: { turn?: [number, number][] }[] }> }>("kapitel1/world3d/platz/szenen.json").scenes["platz-nacht"]!;
  const quiet = steps.slice(0, turned).reduce((n, s) => n + (s.ms ?? 0), 0) / 1000 - scene.shots[0]!.path.at(-1)!.t;
  assert.ok(quiet >= 3 && !steps.some((s) => s.type === "say"), `Die Kamera steht nur ${quiet} s still`);
  const turn = scene.plays[0]!.turn!, [, hold, black] = scene.look.exposure.keys, sec = turn.at(-1)![0] - turn[0]![0];
  assert.ok(sec >= 3 && hold![0] > turn.at(-1)![0] && black![0] - hold![0] <= 0.1 && black![1] === 0);
});

/** Alle Sätze auf einem Weg aus `kapitel1/wege/`, in ihrer Folge. Vita spricht als „Vita“, die anderen mit ihrem Vornamen. */
function saidOn(way: string): string[] {
  const { from, steps } = json<{ from: object; steps: object[] }>(`kapitel1/wege/${way}.json`), { startRoom: room, startSpawn: spawn } = content.game!, out: string[] = [];
  const rt = createRuntime(content, { room, spawn });
  rt.start(); settle(rt, DEFAULTS);
  applySavedState(rt, { schemaVersion: 1, ...from } as never);
  rt.events.on("say", () => { const { actor, character, text } = rt.state.speech as { actor: string; character?: string; text: string }; out.push(`${actor === "player" ? "Vita" : character!.split("-")[0]}: ${text}`); });
  for (const step of steps) { playStep(rt, step, DEFAULTS); settle(rt, DEFAULTS); }
  return out;
}
/** Weg, auf dem Vita einer Figur nicht geholfen hat, und die Sätze, die es nur dann gibt */
const UNHELPED: Readonly<Record<string, readonly string[]>> = {
  "fest-fortuna-nicht-gerettet": ["fortuna: Hier, was ich dir schulde. Ich habe verloren. Das ist in Ordnung."],
  "fest-semper-nicht-gerettet": ["semper: Cautus Corium. Verletzt in Woche sechs. Es geht ihm gut, nehme ich an."],
  "fest-plus-nicht-gerettet": ["plus: Es war mir ein Vergnügen. Auf Wiedersehen. Wie heißt du?"],
  "fest-placere-nicht-gerettet": ["Vita: Mir geht es nicht gut.", "placere: Nicht gut. Haha. Nicht gut."],
  "heilkunde-gloria-nicht-gerettet": ["sanare: Und WER sagt mir alle drei noch einmal auf? Sonst meldet sich doch immer einer.", "fides: Der ist heilig geworden."],
};

test("FA-E-50: Auf jedem der fünf Wege fallen genau die Sätze, die zu ihm gehören", () => {
  const all = Object.values(UNHELPED).flat();
  for (const [way, lines] of Object.entries(UNHELPED)) assert.deepEqual(saidOn(way).filter((l) => all.includes(l)), lines, way);
  assert.deepEqual(saidOn("feier-mit-allen").filter((l) => all.includes(l)), []);
});
