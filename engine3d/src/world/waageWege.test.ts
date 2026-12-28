// Vitas Dinge und die Waage (K1-R08) auf jedem Weg, den der Spieler gehen kann: Ausgehend vom Beginn der Woche wird jede Handlung ausprobiert.
// Jedes Ding ist dabei genau einmal da, und aus jedem Stand geht es weiter.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { savedState } from "@engine/core/schema/state.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";

type Saved = ReturnType<typeof savedState.parse>;
type Command = Parameters<ReturnType<typeof createRuntime>["dispatch"]>[0];
const game = loadGame(GAMES.kapitel1!), { content } = game, { def } = content.rooms.get("zimmer")!, ways = readWays(path.join(ROOT, "kapitel1/wege"));
const WAAGE = "hotspot-waage", BED = ["wolltuch", "alchemiebuch", "haarspange"], THINGS = ["pruefungspreis", ...BED], on = (item: string) => `scale.schuld.on.${item}`;
const BEGIN = savedState.parse({ schemaVersion: 1, ...ways.find(({ name }) => name === "r08-buch-und-spange")!.way.from });
const ITEMS = [...THINGS, "splitter"];
/** Alles, was der Spieler im Zimmer an Dingen und Waage tun kann */
const ACTIONS: Command[] = [
  { type: "interact", target: WAAGE, verb: "use" },
  ...BED.map((item): Command => ({ type: "interact", target: `hotspot-${item}`, verb: "take" })),
  ...ITEMS.map((item): Command => ({ type: "useItem", item, target: WAAGE })),
];

/** Lädt `from`, handelt und wählt `picks`. Mit offenem Gespräch: die Antworten zur Wahl. Sonst der neue Stand. */
function act(from: Saved, action: Command, picks: readonly string[]) {
  const rt = createRuntime(content, { room: content.game!.startRoom, spawn: content.game!.startSpawn }), errors: string[] = [];
  rt.start(); settle(rt, DEFAULTS); applySavedState(rt, from);
  rt.events.on("error", (e: { code: string }) => errors.push(e.code));
  const run = (command: Command) => { const { ok } = rt.dispatch(command); return ok && settle(rt, DEFAULTS); };
  if (!run(action)) return undefined;
  for (const option of picks) assert.ok(run({ type: "choose", option }), `${option} geht nicht`);
  const { state } = rt, home = state.room === "zimmer" && state.flags.has("zeit.s2w3");
  return { errors, state, home, options: home && state.dialog ? state.dialog.options.map(({ id }) => id) : [] };
}
type Found = NonNullable<ReturnType<typeof act>>;
const saved = ({ state }: Found): Saved => ({ ...BEGIN, flags: [...state.flags].sort(), inventory: [...state.inventory].filter(([, n]) => n > 0).sort().map(([item, count]) => ({ item, count })) });
const keyOf = ({ flags, inventory }: Saved) => JSON.stringify([flags, inventory]);

/** Wie oft es `item` gibt: Platz auf dem Bett (Bild und Klickziel gemeinsam), Inventar, Waage */
function placesOf(item: string, state: Found["state"]): string[] {
  const seen = (c: Parameters<typeof evalCondition>[0] | undefined) => c !== undefined && evalCondition(c, state);
  const part = seen(def.parts?.[`r08-${item}`]?.visibleIf), click = seen(def.hotspots?.[`hotspot-${item}`]?.visibleIf);
  assert.equal(part, click, `${item}: Bild und Klickziel am Bett widersprechen sich`);
  return [...(part ? ["Bett"] : []), ...Array.from({ length: state.inventory.get(item) ?? 0 }, () => "Inventar"), ...(state.flags.has(on(item)) ? ["Waage"] : [])];
}

/** Besucht jeden Stand der Ruhe ab `begin`. `visit` sieht jeden Zwischenstand, auch mit offenem Gespräch. */
function explore(begin: Saved, visit: (found: Found, how: string) => void) {
  const seen = new Set([keyOf(begin)]), open = [begin], ends: Found[] = [], stuck: string[] = [];
  for (let from = open.pop(); from; from = open.pop()) {
    let left = false;
    for (const action of ACTIONS) for (const todo: string[][] = [[]]; todo.length;) {
      const picks = todo.pop()!, found = act(from, action, picks);
      if (!found) continue;
      visit(found, `${JSON.stringify(action)} ${picks.join(", ")}`);
      if (!found.home) { ends.push(found); left = true; continue; }
      // „warte“ führt an den Anfang desselben Gesprächs zurück
      if (found.state.dialog) { todo.push(...found.options.filter((o) => o !== "warte").map((o) => [...picks, o])); continue; }
      const next = saved(found), key = keyOf(next);
      if (!seen.has(key)) { seen.add(key); open.push(next); }
    }
    if (!left) stuck.push(keyOf(from));
  }
  return { count: seen.size, ends, stuck };
}

test("FA-E-67: Jedes Ding ist in jedem Stand genau einmal da, und immer führt ein Weg weiter", () => {
  const { count, ends, stuck } = explore(BEGIN, ({ state, home, errors }, how) => {
    assert.deepEqual(errors, [], how);
    if (home) for (const item of THINGS) assert.equal(placesOf(item, state).length, 1, `${how}: ${item} ist hier: ${placesOf(item, state).join() || "nirgends"}`);
    assert.equal(placesOf("splitter", state).length, 1, `${how}: Splitter`);
    if (!home) for (const item of BED) assert.ok(!state.inventory.get(item), `${how}: ${item} geht mit in die nächste Woche`);
  });
  assert.ok(count > 20, `nur ${count} Stände`);
  assert.deepEqual(stuck, []);
  for (const flag of ["k1.r08.gegeben", "k1.r08.splitter", "k1.r08.abgelehnt"]) assert.ok(ends.some(({ state }) => state.flags.has(flag)), flag);
  // Nur Hergegebenes bleibt auf der Waage, alles andere ist zurück
  for (const { state } of ends) if (!state.flags.has("k1.r08.gegeben")) assert.deepEqual([THINGS.filter((i) => state.flags.has(on(i))), state.inventory.get("pruefungspreis")], [[], 1]);
});

test("FA-E-67: Wer zwei Splitter hat, verliert nur einen", () => {
  const from = { ...BEGIN, inventory: BEGIN.inventory.map((i) => (i.item === "splitter" ? { ...i, count: 2 } : i)) };
  assert.equal(act(from, { type: "useItem", item: "splitter", target: WAAGE }, [])!.state.inventory.get("splitter"), 1);
});

test("FA-E-67: Ein Spielstand von vor der Waage bleibt nicht hängen", () => {
  const OLD = ["medaille", "tuch", "buch", "spange"].map((t) => `k1.r08.schale-${t}`);
  for (let mask = 0; mask < 32; mask++) {
    const extra = [...OLD, "k1.r08.gleich"].filter((_, i) => mask & (1 << i)), flags = [...BEGIN.flags, ...extra];
    // Was damals auf der Schale lag, fehlte im Inventar
    const from = { ...BEGIN, flags, inventory: BEGIN.inventory.filter(({ item }) => item !== "pruefungspreis" || !extra.includes(OLD[0]!)) };
    const lay = act(act(from, ACTIONS[1]!, []) ? saved(act(from, ACTIONS[1]!, [])!) : from, { type: "useItem", item: "wolltuch", target: WAAGE }, ["geben"]);
    assert.ok(lay && !lay.home && lay.state.flags.has("rettung.fortuna"), extra.join());
    assert.ok(!act(from, ACTIONS[0]!, ["nichts", "bleibt"])!.home, extra.join());
  }
});

test("FA-E-67: Eine sichere Lösung gibt es immer", () => {
  const { def: scale } = content.scales.get("schuld")!;
  assert.equal(scale.values.pruefungspreis, scale.target);
  assert.ok(act(BEGIN, { type: "useItem", item: "pruefungspreis", target: WAAGE }, ["geben"])!.state.flags.has("rettung.fortuna"));
});

test("FA-E-67: Zu jedem Gegenstand, den Vita in dieser Woche haben kann, sagt die Waage etwas Eigenes", () => {
  const held = new Set<string>();
  for (const { way } of ways) playWay(game, way, ({ flags, inventory }: { flags: string[]; inventory: Record<string, number> }) => { if (flags.includes("zeit.s2w3")) for (const [item, n] of Object.entries(inventory)) if (n > 0) held.add(item); });
  assert.ok(held.size > ITEMS.length, [...held].join());
  assert.deepEqual([...held].filter((item) => !def.hotspots?.[WAAGE]?.useItem?.[item]), []);
});
