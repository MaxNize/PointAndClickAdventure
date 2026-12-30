// Der Schluss von Kapitel 3 (kapitel3/content/epilogs/schluss-*.json), ohne Browser: Welche Bilder und Sätze kommen in welchem Spielstand, und in welchem Zustand?
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { readEpilog } from "@engine/core/epilogs/epilog.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { readWays } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), WAYS = readWays(path.join(ROOT, "kapitel3/wege")).filter(({ name }) => /^(stand|s6w5)-/.test(name));
const NAMES = ["honor", "dominae", "venia", "salus", "gloria", "fortuna", "semper", "plus", "placere", "regina"], ENDS = { a: "schluss-a", b: "schluss-b" };
type Seen = { id: string; texts: string[]; shades: string[] };

/** Spielt einen Weg und merkt sich jeden Epilog: seine Sätze und die Schatten des ersten Bilds */
function watch(name: string, change = (flags: string[]) => flags) {
  const { way } = WAYS.find((w) => w.name === name)!, rt = createRuntime(game.content, { room: game.content.game!.startRoom, spawn: game.content.game!.startSpawn }), seen: Seen[] = [], said: string[] = [];
  rt.start();
  settle(rt, DEFAULTS);
  if (way.from) applySavedState(rt, { schemaVersion: 1, inventory: [], ...way.from, flags: change(way.from.flags ?? []) } as never);
  rt.events.on("epilogStep", () => {
    const { def, figures } = readEpilog(rt.content, rt.state)!;
    if (!def.id.startsWith("schluss-")) return; // die ganzen Wege zeigen vorher schon andere Epiloge
    seen.push({ id: def.id, texts: def.steps.map((s) => s.text), shades: figures!.map(({ figure, as, own }) => `${figure}:${as}${own ? "+" : ""}`) });
  });
  rt.events.on("say", ({ text }) => void said.push(text));
  for (const step of way.steps!) {
    assert.deepEqual(playStep(rt, step, DEFAULTS), { ok: true }, `${name}: ${JSON.stringify(step)}`);
    settle(rt, DEFAULTS);
  }
  return { seen, said, ended: rt.state.ended, flags: rt.state.flags, end: rt.state.flags.has("k3.wahl.a") ? "a" : "b" } as const;
}

test("FA-E-79: Der Abspann von Kapitel 3 zeigt jede der zehn Figuren genau einmal, wer gerettet ist, anders als die anderen", async (t) => {
  assert.ok(WAYS.length >= 11);
  for (const { name } of WAYS) await t.test(name, () => {
    const { seen, end, flags, ended } = watch(name), prefix = ENDS[end], order = seen.map(({ id }) => id);
    const wanted = NAMES.map((n) => `${prefix}-${n}${flags.has(`rettung.${n}`) ? "" : "-2"}`);
    assert.deepEqual(order.filter((id) => NAMES.some((n) => id.startsWith(`${prefix}-${n}`))), wanted);
    assert.deepEqual([order[0], order.at(-1), ended], [prefix, `${prefix}-ende`, true]);
    for (const n of NAMES) {
      const saved = flags.has(`rettung.${n}`), { shades } = seen.find(({ id }) => id.startsWith(`${prefix}-${n}`))!;
      if (end === "a") assert.deepEqual(shades, NAMES.map((x) => `${x}:golden${x === n && saved ? "+" : ""}`));
      else assert.deepEqual(shades, saved ? [`${n}:filled`, "ding:filled"] : [`${n}:outline`]);
    }
  });
});

test("FA-E-79: Ist nur eine Figur gerettet, ist es im Abspann von Kapitel 3 genau diese", () => {
  for (const way of ["s6w5-a", "s6w5-b-wie"]) for (const one of NAMES) {
    const { seen, end } = watch(way, (flags) => [...flags.filter((f) => !f.startsWith("rettung.")), `rettung.${one}`]), ids = new Set(seen.map(({ id }) => id));
    assert.deepEqual(NAMES.filter((n) => ids.has(`${ENDS[end]}-${n}`)), [one], `${way}: ${one}`);
  }
});

test("FA-E-86: Was am Schluss von Kapitel 3 zu lesen ist, hängt am Spielstand", () => {
  const all = new Map(WAYS.map(({ name }) => [name, watch(name)])), has = (name: string, id: string) => all.get(name)!.seen.some((s) => s.id === id), says = (name: string, start: string) => all.get(name)!.said.filter((s) => s.startsWith(start)).length;
  assert.deepEqual(["s6w5-b-wie", "s6w5-b-morgen", "s6w5-b-lied"].map((n) => [has(n, "schluss-b-pflaster-1"), has(n, "schluss-b-pflaster-2"), has(n, "schluss-b-rand")]), [[true, false, true], [true, false, true], [false, true, true]]);
  assert.deepEqual(["s6w5-a", "s6w5-a-gesperrt"].map((n) => [has(n, "schluss-a-tore-1"), has(n, "schluss-a-tore-2")]), [[true, false], [false, true]]);
  assert.deepEqual(["s6w5-b-wie", "s6w5-b-morgen"].map((n) => [says(n, "Sie haben „dich“"), says(n, "Sie haben mir gesagt")]), [[0, 0], [1, 1]]);
  assert.deepEqual(["Da war ein Grund", "Mein Mund geht auf", "Assentior wartet."].map((s) => says("s6w5-a-gesperrt", s)), [1, 0, 2]);
  assert.deepEqual([says("s6w5-a", "Da war ein Grund"), says("stand-knapp-zu", "Mein Mund geht auf"), says("stand-dunkel", "Da war ein Grund")], [0, 1, 1]);
});
