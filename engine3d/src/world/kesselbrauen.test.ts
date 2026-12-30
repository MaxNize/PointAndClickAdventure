// Das Brauen am Kessel von Kapitel 1 (K1-R06): Ein einfacher Spieler schafft jede Lage, Überkochen kostet keine Zutat, jeder Weg endet gleich,
// und alte Spielstände gehen weiter. Gespielt mit Kern und Inhalt, ohne Browser.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { StateSnapshot } from "@engine/core/runtime/state.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import type { HeatTiming } from "@engine/core/schema/index.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { planRoom } from "../features/sound/cues.ts";
import { FALL } from "../features/timing/looks/kettle/level.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const ID = "r06-brauen", POT = { do: "interact", target: "hotspot-kessel", verb: "use" }, FAULTS = ["wunde", "puls", "haut"].map((n) => `k1.r06.fehler-${n}`);
const { worlds, content } = loadGame(GAMES.kapitel1!), room = worlds.get("lehrsaal")!, def = content.timings.get(ID)!.def as HeatTiming;
const ways = new Map(readWays(path.join(ROOT, "kapitel1/wege")).map(({ name, way }) => [name, way])), wayOf = (name: string) => ways.get(name) ?? assert.fail(name);
type Start = Pick<SavedState, "room" | "player" | "flags" | "inventory">;
const herbs = def.tray.map(({ item }) => item).sort();

/** Der Stand vor dem ersten Griff an den Kessel, mit allen Zutaten im Beutel */
const atPot = ((): Start => {
  const way = wayOf("r06-perfekt"), steps = way.steps!, at = steps.findIndex((s) => (s as { target?: string }).target === POT.target);
  let last: StateSnapshot | undefined;
  const { failure } = playWay({ content }, { ...way, steps: steps.slice(0, at), expect: { flags: ["k1.r06.untersucht"] } }, (s: StateSnapshot) => { last = s; });
  assert.equal(failure ?? null, null);
  const { x, y, facing } = last!.player;
  return { room: last!.room, player: { x, y, facing }, flags: [...last!.flags], inventory: Object.entries(last!.inventory).map(([item, count]) => ({ item, count })) } as Start;
})();
const withFlags = (add: string[], drop: string[] = []): Start => ({ ...atPot, flags: [...atPot.flags.filter((f) => !drop.includes(f)), ...add] });

/** Geht an den Kessel und spielt `steps`. `ms`: Spielzeit samt Sätzen */
function brew(from: Start, steps: object[]) {
  const rt = createRuntime(content, { room: content.game!.startRoom, spawn: content.game!.startSpawn }), said: string[] = [], verdicts: string[] = [];
  rt.start();
  assert.ok(settle(rt, DEFAULTS));
  applySavedState(rt, { schemaVersion: 1, ...from } as SavedState);
  rt.events.on("say", ({ text }) => void said.push(text));
  rt.events.on("timingJudged", ({ verdict }) => void verdicts.push(verdict));
  let ms = 0;
  const tick = rt.tick.bind(rt), timed = Object.assign(Object.create(rt) as typeof rt, { tick: (dt: number) => { ms += dt; tick(dt); } });
  for (const step of [POT, ...steps]) {
    const result = playStep(timed, step as never, DEFAULTS);
    assert.ok(result.ok, JSON.stringify([step, result]));
    settle(timed, DEFAULTS);
  }
  return { ms, said, verdicts, flags: rt.state.flags, items: [...rt.state.inventory.keys()] };
}

test("FA-E-66: Wer alle 0,9 s hinsieht, schafft jede der 16 Lagen unter 120 s, ohne Fehler und ohne Überkochen", () => {
  for (const alone of [false, true]) for (const easy of [false, true]) for (let n = 0; n <= 3; n++) {
    const from = withFlags([...FAULTS.slice(0, n), ...(alone ? ["k1.r06.semper-allein"] : []), ...(easy ? ["k1.r06.uebergekocht-1", "k1.r06.uebergekocht-2", `timing.${ID}.boiled.1`, `timing.${ID}.boiled.2`] : [])], alone ? ["k1.r06.aufgabe"] : []);
    const { ms, verdicts, flags } = brew(from, alone ? [{ do: "timing" }, { do: "timing" }] : [{ do: "timing" }]), what = `allein ${alone}, leicht ${easy}, ${n} Fehler: ${(ms / 1000).toFixed(0)} s`;
    assert.ok(ms < 120_000, what);
    assert.deepEqual([flags.has("k1.r06.gebraut"), verdicts.filter((v) => v === "miss" || v === "boiled")], [true, []], what);
  }
});

test("FA-E-66: Es kocht in jeder Runde über, danach sind alle vier Zutaten noch da, und es geht bis zum Trank weiter", () => {
  for (const round of def.rounds.keys()) {
    const boil = [...Array<number>(round).fill(0), 1], left = brew(atPot, [{ do: "timing", boil, rounds: 0 }, { do: "leaveTiming" }]);
    assert.deepEqual([herbs.filter((h) => !left.items.includes(h)), left.flags.has("k1.r06.uebergekocht-1"), left.flags.has("k1.r06.uebergekocht-2"), left.flags.has("k1.r06.schaum")], [[], true, false, false], `Runde ${round + 1}`);
    const { flags, items } = brew(atPot, [{ do: "timing", boil }]);
    assert.deepEqual([flags.has("k1.r06.gebraut"), items.includes("starker-heiltrank"), items.filter((i) => herbs.includes(i))], [true, true, []], `Runde ${round + 1}`);
  }
});

test("FA-E-66: Beim ersten, zweiten und dritten Überkochen sagt Vita je einen anderen Satz", () => {
  const { said } = brew(atPot, [{ do: "timing", boil: [0, 3] }]), texts = JSON.stringify(def.boiled);
  const told = said.filter((t) => texts.includes(JSON.stringify(t)));
  assert.deepEqual(told.map((t) => t.split(/[.!]/)[0]), ["Es kocht über", "Wieder zu viel", "Noch einmal"]);
});

test("FA-E-66, FA-E-85: Fehlerfrei, ohne Zeitdruck oder nach dem Zurücktreten: Es endet mit denselben Flags und Gegenständen", () => {
  const ends = ["perfekt", "ohne-zeitdruck", "zurueckgetreten"].map((name) => {
    let last: [string[], unknown] = [[], {}];
    const { failure } = playWay({ content }, wayOf(`r06-${name}`), (s: StateSnapshot) => { last = [[...s.flags].sort(), s.inventory]; });
    assert.equal(failure ?? null, null, name);
    return last;
  });
  for (const end of ends.slice(1)) assert.deepEqual(end, ends[0]);
});

test("FA-E-66: Ein alter Spielstand mitten im früheren Rätsel oder mit fertigem Trank geht bis zum Ende weiter", () => {
  const old = ["hitze", "zutat-1", "zutat-2", "zutat-3"].map((n) => `k1.r06.${n}`), give = { do: "useItem", item: "starker-heiltrank", target: "cautus-corium-verletzter-schueler" }, expect = { flags: ["k1.r06.geloest"] };
  const play = (from: Start, steps: object[]) => playWay({ content }, { schemaVersion: 1, from, steps, expect } as never).failure ?? null;
  assert.equal(play(withFlags(old.slice(0, 1)), [POT, { do: "timing" }, give]), null);
  assert.equal(play(withFlags([...old, "k1.r06.uebergekocht-1"]), [POT, { do: "timing" }, give]), null);
  const rest = atPot.inventory.filter(({ item }) => !herbs.includes(item));
  assert.equal(play({ ...withFlags([...old, "k1.r06.gebraut"]), inventory: [...rest, { item: "starker-heiltrank", count: 1 }] }, [give]), null);
});

test("FA-E-66: Die Knöpfe verraten die Reihenfolge nicht, und jede Zutat hat Form und Klang", () => {
  const order = def.rounds.flatMap(({ item }) => item ?? []), { brew: pot } = room.timings[ID]!;
  assert.deepEqual([[...order].sort(), Object.keys(pot!.drops).sort()], [herbs, herbs]);
  assert.ok(def.tray.every(({ item }, i) => item !== order[i]));
  const calls = ["hit", "miss", "boiled", "flame-up", "flame-down", ...herbs.map((h) => `drop-${h}`)].map((c) => `${ID}-${c}`);
  assert.deepEqual(calls.filter((c) => !room.sounds[c]), []);
  assert.ok(def.rounds.every(({ item, holdMs }) => item === undefined || holdMs >= FALL * 1000), "Der Ring sinkt, bevor die Zutat den Sud trifft");
});

test("FA-E-66: Zu heiß hört man den Sud perlen oder wallen, nie beides, und sonst keins davon", () => {
  const { loops } = planRoom(room), drives = createRoomDrives(room, content.rooms.get("lehrsaal")!.def);
  const heard = (...marks: string[]) => {
    drives.sync({ flags: new Set(marks.map((m) => `szene.${ID}.${m}`)), inventory: new Map() }, { snap: true });
    return loops.filter(({ key }) => key.startsWith("sud-") && drives.isOn("sounds", key)).map(({ key }) => key);
  };
  assert.deepEqual([heard("play"), heard("play", "perlt"), heard("play", "wallt"), heard("boiled")], [[], ["sud-perlt"], ["sud-wallt"], []]);
});

test("FA-E-66: Vor dem Brauen steht Vita am Kessel, ihre Hand reicht bis an den Rand", () => {
  const rows = JSON.stringify(content.rooms.get("lehrsaal")!.def.hotspots!["hotspot-kessel"]), [, x, y] = /"x":(\d+),"y":(\d+)\},\{"type":"face","facing":"left"\},\{"type":"startTiming","timing":"r06-brauen"/.exec(rows) ?? assert.fail("Vor dem Brauen geht Vita nirgendwohin");
  const pot = room.assets.find((a) => a.id === "kessel-dreibein")!.at!, away = Math.hypot(Number(x) - pot[0], Number(y) - pot[1]) / 200;
  assert.ok(away > 0.7 && away < 0.95, `${away} m`);
});
