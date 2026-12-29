// Die Prüfung K1-R05 am Tisch (FA-E-65): Jede Handlung führt in jedem Zustand dorthin, wo sie soll, von überall gibt es einen Ausweg, und die
// Zeit reicht. Vita steht dabei nie vor dem, was sie gerade bearbeitet, und nie vor der Sanduhr.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, type Object3D, Vector3 } from "three";
import { TENTHS, tenthFlags } from "@engine/core/state/clocks.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { content, play, roomOf } from "./kapitel1Stage.ts";
import { goalAt } from "./viewCamera.ts";

const EXAM = ["zeit.s1w19", "k1.r05.begonnen"], HARD = [...EXAM, "k1.r05.schwer", "k1.r05.umgedreht"], ON = "clock.schwefel.on";
const STATES = { kalt: [], warm: ["brennt", "warm"], getrennt: ["brennt", "warm", "getrennt"], sauber: ["brennt", "warm", "getrennt", "sauber"], verdorben: ["klumpen"] } as const;
type State = keyof typeof STATES;
const ITEMS = ["klaerwasser", "bindeleim", "splitter", "geschichtsbuch"], TASK = "hotspot-schwefel";
const HEAT = { type: "interact", target: "hotspot-brenner", verb: "use" }, DIRT = { type: "interact", target: "hotspot-schmutz", verb: "take" }, FETCH = { type: "interact", target: "hotspot-vorrat", verb: "take" };
const put = (item: string, target = TASK) => ({ type: "useItem", item, target });

type Context = Parameters<typeof play>[0];
/** Prüfung in einem Zustand der schweren Aufgabe, die Uhr läuft */
function exam(t: Context, state: State, extra: string[] = []) {
  const game = play(t), { runtime, enter, state: now } = game;
  enter("pruefungssaal", [...HARD, ...STATES[state].map((f) => `k1.r05.${f}`), ...extra]);
  runtime.runEffects([...ITEMS.map((item) => ({ type: "addItem", item }) as const), { type: "startClock", clock: "schwefel" }]);
  settle(runtime, DEFAULTS);
  const act = (command: object): number => {
    assert.deepEqual(runtime.dispatch(command), { ok: true }, `${state}: ${JSON.stringify(command)}`);
    const before = now.clocks.get("schwefel")!.left;
    settle(runtime, DEFAULTS);
    return before - now.clocks.get("schwefel")!.left;
  };
  return { ...game, act, now };
}
const has = (flags: ReadonlySet<string>, name: string) => flags.has(`k1.r05.${name}`);
function stateOf(flags: ReadonlySet<string>): string {
  for (const end of ["geloest", "klumpen", "sauber", "getrennt", "warm"]) if (has(flags, end)) return end === "klumpen" ? "verdorben" : end === "geloest" ? (has(flags, "splitter") ? "splitter" : has(flags, "abgelaufen") ? "abgelaufen" : "geschafft") : end;
  return "kalt";
}

test("FA-E-41: Jede Handlung am Tisch führt in jedem Zustand dorthin, wo sie soll", (t) => {
  const TABLE: Array<[object, Record<State, string>]> = [
    [put("klaerwasser"), { kalt: "verdorben", warm: "getrennt", getrennt: "getrennt", sauber: "sauber", verdorben: "verdorben" }],
    [HEAT, { kalt: "warm", warm: "verdorben", getrennt: "verdorben", sauber: "verdorben", verdorben: "verdorben" }],
    [put("bindeleim"), { kalt: "verdorben", warm: "verdorben", getrennt: "verdorben", sauber: "geschafft", verdorben: "verdorben" }],
    [put("splitter"), { kalt: "splitter", warm: "splitter", getrennt: "splitter", sauber: "splitter", verdorben: "splitter" }],
    [put("geschichtsbuch"), { kalt: "kalt", warm: "warm", getrennt: "getrennt", sauber: "sauber", verdorben: "verdorben" }],
    [FETCH, { kalt: "kalt", warm: "warm", getrennt: "getrennt", sauber: "sauber", verdorben: "kalt" }],
  ];
  for (const [command, ends] of TABLE) for (const [from, to] of Object.entries(ends)) {
    const { act, now } = exam(t, from as State);
    act(command);
    assert.equal(stateOf(now.flags), to, `${from}: ${JSON.stringify(command)}`);
    const over = has(now.flags, "geloest");
    assert.deepEqual([now.flags.has(ON), has(now.flags, "lob"), has(now.flags, "abgelaufen")], [!over, over, false], "Am Ende steht die Uhr, sonst läuft sie weiter");
  }
  const { act, now } = exam(t, "getrennt");
  act(DIRT);
  assert.equal(stateOf(now.flags), "sauber");
});

test("FA-E-41: Aus jedem Zustand ist die Prüfung mit Klärwasser und Leim noch zu schaffen", (t) => {
  const way: Record<string, object[]> = { sauber: [put("bindeleim")], getrennt: [DIRT, put("bindeleim")], warm: [put("klaerwasser"), DIRT, put("bindeleim")], kalt: [HEAT, put("klaerwasser"), DIRT, put("bindeleim")] };
  way.verdorben = [FETCH, ...way.kalt!];
  for (const from of Object.keys(STATES) as State[]) {
    const { act, now } = exam(t, from);
    for (const command of way[from]!) act(command);
    assert.equal(stateOf(now.flags), "geschafft", from);
  }
});

test("FA-E-65: Fehlerfrei bleibt mehr als die Hälfte der Zeit, mit zwei Fehlern reicht sie noch", (t) => {
  const { seconds } = content.clocks.get("schwefel")!.def, best = [HEAT, put("klaerwasser"), DIRT, put("bindeleim")];
  const need = (...commands: object[]) => { const { act } = exam(t, "kalt"); return commands.reduce((sum, c) => sum + act(c), 0) / 1000; };
  const clean = need(...best), clumsy = need(put("klaerwasser"), FETCH, HEAT, HEAT, FETCH, ...best);
  t.diagnostic(`fehlerfrei ${clean.toFixed(1)} s, mit zwei Fehlern ${clumsy.toFixed(1)} s Handarbeit von ${seconds} s`);
  // Dazu kommen Klicken und Überlegen: 5 s je Handlung
  assert.ok(clean + best.length * 5 <= seconds / 2, `${clean} s`);
  assert.ok(clumsy + 9 * 5 <= seconds, `${clumsy} s`);
});

test("FA-E-65: Läuft die Zeit am Regal ab, endet die Prüfung am Tisch, und Vita steht für das Lob bereit", (t) => {
  const { runtime, now, act } = exam(t, "verdorben");
  for (const f of tenthFlags("schwefel").slice(0, TENTHS - 1)) runtime.setFlag(f);
  now.clocks.set("schwefel", { ...now.clocks.get("schwefel")!, left: 1500 });
  act(FETCH);
  assert.equal(stateOf(now.flags), "abgelaufen");
  const { walkTo } = roomOf("pruefungssaal").hotspots!["hotspot-aufgabe"]!;
  assert.deepEqual([now.player.x, now.player.y].map(Math.round), [walkTo.x, walkTo.y]);
});

test("FA-E-41: Die leichte Aufgabe braucht einen Handgriff und keine Uhr", (t) => {
  const { runtime, state, enter } = play(t);
  enter("pruefungssaal", [...EXAM, "k1.r05.leicht"]);
  runtime.runEffects(ITEMS.map((item) => ({ type: "addItem", item }) as const));
  for (const item of ["bindeleim", "splitter"]) { runtime.dispatch(put(item, "hotspot-kupfer")); settle(runtime, DEFAULTS); assert.ok(!has(state.flags, "kupfer-los") && state.inventory.has(item)); }
  runtime.dispatch(put("klaerwasser", "hotspot-kupfer"));
  settle(runtime, DEFAULTS);
  assert.deepEqual([has(state.flags, "kupfer-los"), has(state.flags, "lob"), [...state.flags].filter((f) => f.startsWith("clock."))], [true, true, []]);
});

/** Umriss im Bild von 1920 × 1080 in Bildpunkten */
function outline(game: ReturnType<typeof play>, body: Box3) {
  const { min, max } = body, at = [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z).project(game.camera))));
  const [xs, ys] = [at.map((p) => (p.x + 1) * 960), at.map((p) => (1 - p.y) * 540)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

test("FA-E-65: Von jedem Laufziel aus sind die Ziele zu treffen und groß genug, Vita verdeckt weder Schwefel noch Sanduhr", (t) => {
  const { hotspots = {} } = roomOf("pruefungssaal"), goals = [TASK, "hotspot-schmutz", "hotspot-brenner", "hotspot-vorrat", "hotspot-sanduhr", "hotspot-kupfer"];
  for (const [flags, targets] of [[[...HARD, "k1.r05.warm", "k1.r05.getrennt"], goals.slice(0, 5)], [[...EXAM, "k1.r05.leicht"], [goals[5]!]]] as const) {
    const game = play(t);
    game.enter("pruefungssaal", flags);
    const { frame, world } = game.stage.active;
    for (const from of targets) {
      const { walkTo } = hotspots[from]!, foot = frame.toWorld([walkTo.x, walkTo.y]);
      game.look(goalAt(frame, world, [walkTo.x, walkTo.y]));
      const vita = outline(game, new Box3(new Vector3(foot.x - 0.24, foot.y, foot.z - 0.24), new Vector3(foot.x + 0.24, foot.y + 1.7, foot.z + 0.24)));
      for (const target of targets) {
        const { share, instead } = game.clickable(target), box = outline(game, new Box3().setFromObject(game.bodyOf(target) as Object3D));
        assert.ok(share > 0.4, `${target} von ${from}: ${share.toFixed(2)}, dort ${instead.join()}`);
        assert.ok(Math.min(box.right - box.left, box.bottom - box.top) >= 24, `${target} von ${from}: ${JSON.stringify(box)}`);
        if (target === "hotspot-vorrat" && from !== target) continue;
        const hidden = Math.min(vita.right, box.right) - Math.max(vita.left, box.left);
        assert.ok(hidden < (box.right - box.left) * 0.2 || vita.bottom < box.top || vita.top > box.bottom, `${from}: Vita verdeckt ${target} um ${hidden.toFixed(0)} Bildpunkte`);
      }
    }
  }
});
