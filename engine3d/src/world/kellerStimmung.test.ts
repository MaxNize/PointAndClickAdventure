// Stimmung im Kellerflügel: Sie ändert weder den Weg noch das Rätsel, läuft einmal und lässt nichts zurück. Gespielt im Kern, ohne Grafik.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { evalCondition, initialState } from "../../../src/engine/core/state/conditions.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import { CALM_MS } from "./moodRamp.ts";

const game = loadGame(GAMES.kapitel2), ROOM = "kellerfluegel", world = game.worlds.get(ROOM)!, { def } = game.content.rooms.get(ROOM)!;
const START = ["k2.r07.begonnen", "kapitel1.begonnen", "zeit.s4w7", "kapitel2.begonnen"];
const ONCE = ["a", "b", "c", "d", "e"].map((k) => `k2.keller.stimmung-${k}`), KEEPER = "domus-lignum-hausmeister";
type Way = { from: { flags: string[] }; steps: object[]; expect: object };
type State = { flags: readonly string[]; inventory: object; room: string };
const ways = (readWays(path.join(ROOT, "kapitel2/wege")) as { name: string; way: Way }[]).filter(({ name }) => name.startsWith("r07-"));
const plain = ({ flags, inventory, room }: State) => ({ room, inventory, flags: flags.filter((f) => !f.startsWith("k2.keller.")).sort() });

/** Spielstand nach jedem Schritt */
function play(way: Way, more: string[] = []): State[] {
  const states: State[] = [], input = { ...way, from: { ...way.from, flags: [...way.from.flags, ...more] } };
  const { failure, errors } = playWay(game, input, (s: State) => { states.push(structuredClone({ flags: [...s.flags], inventory: Object.entries(s.inventory), room: s.room })); });
  assert.deepEqual([failure, errors], [undefined, []]);
  return states;
}
/** Ein Schritt im Raum allein, danach wahlweise die Sequenz sofort übersprungen */
const scene = (step: object, flags: string[], skip: boolean) => ({ schemaVersion: 1, from: { room: ROOM, player: { x: 420, y: 1250, facing: "back" }, flags: [...START, ...flags], inventory: [{ item: "schattentinktur", count: 1 }] }, steps: [step, ...(skip ? [{ do: "skip" }] : [])], expect: { without: ["k2.r07.schwarz"] } }) as Way;
const drivesAt = (flags: Iterable<string>) => { const drives = createRoomDrives(world, def); drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); return drives; };
const shows = (visibleIf: Parameters<typeof evalCondition>[0] | undefined, flags: Iterable<string>) => !visibleIf || evalCondition(visibleIf, { ...initialState(), flags: new Set(flags) });

test("FA-E-83: Jeder Weg durch den Kellerflügel führt mit und ohne Stimmung zum selben Stand, Schritt für Schritt", () => {
  assert.equal(ways.length, 12);
  for (const { name, way } of ways) assert.deepEqual(play(way).map(plain), play(way, ONCE).map(plain), name);
});

test("FA-E-83: Nach keinem Schritt bleibt ein Takt der Stimmung stehen", () => {
  for (const { name, way } of ways) for (const { flags } of play(way)) assert.deepEqual(flags.filter((f) => f.startsWith("k2.keller.takt-")), [], name);
});

test("FA-E-83: Übersprungen gilt danach derselbe Stand wie angesehen", () => {
  const steps: [object, string[]][] = [
    [{ do: "exit", target: "hotspot-muendung-links" }, ["k2.r07.kreuzung-1"]],
    [{ do: "useItem", item: "schattentinktur", target: "hotspot-nische" }, ["k2.r07.umkehr", "k2.r07.kommt", "k2.r07.in-nische"]],
    ...["seite", "vorn", "nah"].flatMap((b): [object, string[]][] => ["look", "use"].map((verb) => [{ do: "interact", target: `hotspot-eimer-${b}`, verb }, ["k2.r07.horcht"]])),
    [{ do: "exit", target: "hotspot-tuer" }, ["k2.r07.tuer", "k2.keller.stimmung-d"]],
  ];
  for (const [step, flags] of steps) {
    const [seen, skipped] = [false, true].map((skip) => play(scene(step, flags, skip)).at(-1)!);
    assert.deepEqual(plain(skipped!), plain(seen!), JSON.stringify(step));
    assert.deepEqual(new Set(skipped!.flags), new Set(seen!.flags), JSON.stringify(step));
    assert.deepEqual(seen!.flags.filter((f) => f.startsWith("k2.keller.takt-")), [], JSON.stringify(step));
  }
});

/** Was in einer Sequenz nacheinander gilt, nach jedem `setFlag` und `clearFlag`, mit der Zeit in ms. Sätze zählen nicht als Zeit. */
function timeline(id: string, start: string[]) {
  const flags = new Set(start), out: { at: number; flag: string; flags: Set<string> }[] = [];
  let at = 0;
  type Step = { type: string; flag?: string; ms?: number; cond?: Parameters<typeof evalCondition>[0]; then?: Step[]; else?: Step[] };
  const run = (steps: Step[]) => { for (const s of steps) {
    if (s.type === "wait") at += s.ms!;
    if (s.type === "if") run((shows(s.cond, flags) ? s.then : s.else) ?? []);
    if (s.type === "setFlag") flags.add(s.flag!); else if (s.type === "clearFlag") flags.delete(s.flag!); else continue;
    out.push({ at, flag: s.flag!, flags: new Set(flags) });
  } };
  run(game.content.cutscenes.get(id)!.steps as Step[]);
  return out;
}
/** Sequenz, Flags davor, Flag für „schon gesehen“ */
const SCENES: [string, string[], string][] = [["r07-kreuzung-2", ["k2.r07.kreuzung-1"], ONCE[0]!], ["r07-versteckt", ["k2.r07.umkehr", "k2.r07.kommt", "k2.r07.in-nische"], ONCE[1]!]];

test("FA-E-83: Hell und dunkel wechseln in einer Sequenz höchstens alle 0,4 s", () => {
  for (const [id, flags] of SCENES) {
    let dark = false, since = -Infinity;
    for (const step of timeline(id, [...START, ...flags])) {
      const now = drivesAt(step.flags).moods.get("vorspann-schwarz")! > 0;
      if (now === dark) continue;
      assert.ok(step.at - since >= 400, `${id}: ${step.at - since} ms`);
      [dark, since] = [now, step.at];
    }
    assert.equal(dark, false, id);
  }
});

test("FA-E-83: Beim zweiten Mal läuft jede Sequenz ohne Stimmung, und der Hausmeister steht nie an zwei Plätzen", () => {
  const places = def.characters!.filter((c) => c.character === KEEPER);
  for (const [id, flags, once] of SCENES) assert.deepEqual(timeline(id, [...START, ...flags, once]).filter((s) => s.flag.startsWith("k2.keller.")), [], id);
  for (const [id, flags] of [...SCENES, ["r07-eimer-seite", ["k2.r07.horcht"]] as const]) {
    for (const more of [[], ONCE]) for (const s of timeline(id, [...START, ...flags, ...more])) assert.ok(places.filter((p) => shows(p.visibleIf, s.flags)).length <= 1, id);
  }
});

test("FA-E-37: Die Ansicht schneidet in einer Sequenz nur, wenn es schon ganz dunkel ist, hin und zurück", () => {
  for (const [id, flags] of SCENES) {
    const { marks = {}, shots = [] } = world.scenes[id] ?? {}, steps = timeline(id, [...START, ...flags]);
    const cuts = shots.slice(1).map((shot) => { const when = (marks[shot.mark!] as { when: { flag: string } }).when.flag; assert.equal(shot.how, "schnitt"); return steps.findIndex((s) => s.flag === when); });
    for (const cut of cuts) {
      const light = steps.slice(0, cut).findLastIndex((s) => drivesAt(s.flags).moods.get("vorspann-schwarz")! <= 0), dark = steps[cut]!.at - steps[light + 1]!.at;
      assert.ok(light + 1 < cut && dark >= CALM_MS, `${id}: ${dark} ms dunkel`);
    }
    assert.equal(cuts.length, id === "r07-versteckt" ? 2 : 0, id);
    if (cuts.length) assert.equal(world.scenes[id]!.ui, false, `${id}: Knöpfe und Tasche leuchten im Dunkeln`);
  }
});

test("FA-E-73: Solange es in der Nische dunkel ist, klingt nichts, auch kein Schritt", () => {
  const steps = timeline(SCENES[1]![0], [...START, ...SCENES[1]![1]]), first = steps.findIndex((s) => s.flags.has("k2.keller.takt-b"));
  const on = (flags: Set<string>) => { const drives = drivesAt(flags); return Object.keys(world.sounds).filter((k) => k !== "hall" && drives.isOn("sounds", k)); };
  // Was schon vorher an war, ist als einzelner Klang längst vorbei. Was sich wiederholt, darf nicht mehr an sein.
  const before = new Set(on(steps[first - 1]!.flags).filter((k) => k !== "boden" && world.sounds[k]!.phase === undefined)), dark = steps.filter((s) => s.flags.has("k2.keller.takt-b"));
  assert.ok(dark.length > 2);
  for (const { flags } of dark) assert.deepEqual(on(flags).filter((k) => !before.has(k)), []);
});

test("FA-E-73: An jeder Kreuzung klingen genau die drei Geräusche des Rätsels, was auch immer vorher war", () => {
  const heard = (flags: string[]) => { const drives = drivesAt(flags); return Object.keys(world.sounds).filter((k) => k !== "hall" && k !== "boden" && drives.isOn("sounds", k)); };
  for (const n of [1, 2, 3, 4]) {
    const bare = heard([...START, `k2.r07.kreuzung-${n}`]);
    assert.equal(bare.length, 3);
    assert.deepEqual(heard([...START, `k2.r07.kreuzung-${n}`, ...ONCE]), bare);
  }
});

test("FA-E-83: Der Eimer am Ende steht nur in dieser Nacht da, und nur nach dem Griff im Seitengang", () => {
  const near = (...flags: string[]) => shows(def.parts!["eimer-nah"]!.visibleIf, ["k2.r07.geloest", ...flags]);
  assert.deepEqual([near("zeit.s4w7", ONCE[3]!), near("zeit.s4w7"), near("zeit.s5ferien", ONCE[3]!), near("zeit.s6w4", ONCE[3]!)], [true, false, false, false]);
});
