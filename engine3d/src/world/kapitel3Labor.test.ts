// Das Gespräch im Raum `kellerraum`, ohne Browser: Jede Zeile der Aufzählung passt zum Ausgangsstand, Schattenbilder unterbrechen das Gespräch nicht.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { DEFAULTS, playStep, settle } from "../../../tools/content/demoPlay.mjs";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { content } = loadGame(GAMES.kapitel3);
const NAMES = ["honor", "dominae", "venia", "salus", "gloria", "fortuna", "semper", "plus", "placere", "regina"];
const FALL = /^Und (Fabula|Redire|Fides) /, SPOKEN = /^(Honor|Dominae|Venia|Salus|Gloria|Fortuna|Semper|Plus|Placere|Regina) \w+\./;
const file = (name: string) => JSON.parse(fs.readFileSync(path.join(ROOT, `kapitel3/wege/${name}.json`), "utf8"));
const stand = (name: string): string[] => file(name).from.flags;

/** Spielt das ganze Gespräch mit diesen Flags: gesprochene Sätze, gezeigte Epiloge und Fehler. */
function talk(flags: readonly string[]) {
  const { from, steps } = file("s5f-rueckwaerts"), said: string[] = [], shown: string[] = [], errors: unknown[] = [];
  const rt = createRuntime(content, { room: content.game!.startRoom, spawn: content.game!.startSpawn });
  rt.events.on("say", ({ text }) => void said.push(text));
  rt.events.on("epilogEnded", ({ epilog }) => { shown.push(epilog); assert.ok(rt.state.dialog, `nach ${epilog} ist das Gespräch noch offen`); });
  rt.events.on("error", (e) => void errors.push(e));
  rt.start();
  settle(rt, DEFAULTS);
  applySavedState(rt, { schemaVersion: 1, ...from, flags: [...flags] });
  said.length = 0;
  for (const step of steps.slice(0, -1)) {
    assert.ok(playStep(rt, step, DEFAULTS).ok, JSON.stringify(step));
    assert.ok(settle(rt, DEFAULTS));
  }
  return { said, shown, errors, done: rt.state.flags.has("k3.gespraech") };
}
const lines = (said: string[]) => said.filter((s) => SPOKEN.test(s) || FALL.test(s));
const base = stand("stand-hell").filter((f) => !/^(rettung|k2\.gemeldet)\./.test(f));

test("FA-E-86: Die Aufzählung nennt in jedem Ausgangsstand elf Namen, durchgestrichen genau die Geretteten", () => {
  for (const name of ["stand-hell", "stand-gemischt", "stand-knapp-zu", "stand-dunkel"]) {
    const flags = stand(name), { said, errors, done } = talk(flags), list = lines(said);
    assert.deepEqual([errors, done, list.length], [[], true, 11], name);
    for (const [i, id] of NAMES.entries()) assert.equal(/durchgestrichen/i.test(list[i]!), flags.includes(`rettung.${id}`), `${name}: ${list[i]}`);
    assert.equal(list[10]!.startsWith("Und Fabula"), flags.includes("rettung.fall"), name);
  }
});

test("FA-E-86: Jede einzelne Rettung ändert genau ihre Zeile der Aufzählung", () => {
  const none = lines(talk([...base, "k2.gemeldet.redire"]).said);
  for (const [i, id] of [...NAMES, "fall"].entries()) {
    const one = lines(talk([...base, "k2.gemeldet.redire", `rettung.${id}`]).said);
    assert.deepEqual(one.flatMap((s, at) => (s === none[at] ? [] : [at])), [i], id);
  }
});

test("FA-E-86: Der Schluss der Aufzählung kennt alle, einige und keinen", () => {
  const saved = [...NAMES, "fall"].map((n) => `rettung.${n}`), ends = ["Elf Namen. Elf Striche.", "Die durchgestrichenen. Was ist mit denen passiert?", "Es ist keiner durchgestrichen."];
  const heard = (flags: string[]) => { const { said } = talk([...base, "k2.gemeldet.fides", ...flags]); return ends.map((e) => said.filter((s) => s === e).length); };
  assert.deepEqual([heard(saved), heard(saved.slice(1)), heard(saved.slice(0, 1)), heard([])], [[1, 0, 0], [0, 1, 0], [0, 1, 0], [0, 0, 1]]);
});

test("FA-E-79: Vier Schattenbilder laufen mitten im Gespräch, danach geht es ohne neuen Klick weiter", () => {
  const { shown, said } = talk(stand("stand-hell"));
  assert.deepEqual(shown, [4, 3, 2, 1].map((n) => `schattenbild-${n}`));
  assert.deepEqual([said.filter((s) => s.startsWith("Du hast noch Fragen.")).length, said.filter((s) => s.startsWith("Eine noch.")).length], [1, 1]);
});
