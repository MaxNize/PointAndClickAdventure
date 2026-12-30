// Das Becken im Raum `kellerraum`, ohne Browser: Es geht in jedem Ausgangsstand auf, und jeder Satz kommt an seiner Stelle.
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
const STANDS = ["s6w2-nach-spuren", "s6w2-der-stimme-nach", "s6w2-vierter-falsch", "s6w2-splitter"], RIGHT = ["kupfer", "zinn", "blei", "eisen"], METALS = [...RIGHT, "silber", "messing"];
const LIGHT = "leuchtstein>becken", VOICE = /^„(Kupfer|Zinn|Silber|Messing|Noch einmal|Lass|Wir danken)/;

/** Spielt Klicks ab dem Ausgangsstand eines Wegs: `kupfer` benutzt, `?kupfer` sieht an, `splitter>becken` setzt einen Gegenstand ein. */
function play(stand: string, clicks: readonly string[]) {
  const { from } = JSON.parse(fs.readFileSync(path.join(ROOT, `kapitel3/wege/${stand}.json`), "utf8")), said: string[] = [], errors: unknown[] = [];
  const rt = createRuntime(content, { room: content.game!.startRoom, spawn: content.game!.startSpawn });
  rt.events.on("say", ({ text }) => void said.push(text));
  rt.events.on("error", (e) => void errors.push(e));
  rt.start();
  settle(rt, DEFAULTS);
  applySavedState(rt, { schemaVersion: 1, ...from });
  const run = (step: object) => { assert.ok(playStep(rt, step, DEFAULTS).ok, JSON.stringify(step)); assert.ok(settle(rt, DEFAULTS)); };
  run({ do: "exit", target: "hotspot-tuer" });
  said.length = 0;
  for (const click of clicks) {
    const [item, onto] = click.split(">"), look = click.startsWith("?");
    run(onto ? { do: "useItem", item, target: `hotspot-${onto}` } : { do: "interact", target: `hotspot-${click.replace("?", "")}`, verb: look ? "look" : "use" });
  }
  assert.deepEqual(errors, []);
  return { said, voice: said.filter((s) => VOICE.test(s)), has: (flag: string) => rt.state.flags.has(`k3.r01.${flag}`), open: () => RIGHT.filter((m) => rt.state.flags.has(`k3.r01.${m}`)) };
}

test("FA-E-86: In jedem Ausgangsstand geht das Becken mit vier Griffen auf, ohne Berührung bleibt es still", () => {
  for (const stand of STANDS) {
    const { has, voice, said } = play(stand, [LIGHT, ...RIGHT]);
    assert.deepEqual([has("geloest"), voice, said.at(-1)!.startsWith("Die ganze Zeit")], [true, [], true], stand);
  }
});

test("FA-E-86: Jeder falsche Griff schließt alles wieder, von jeder Stelle aus und ohne Sackgasse", () => {
  for (let at = 0; at < RIGHT.length; at++) for (const wrong of METALS.filter((m) => m !== RIGHT[at] && !RIGHT.slice(0, at).includes(m))) {
    const before = [LIGHT, ...RIGHT.slice(0, at), wrong], failed = play(STANDS[0]!, before);
    assert.deepEqual([failed.open(), failed.has("fehler-1"), failed.has("geloest")], [[], true, false], `${wrong} an Stelle ${at + 1}`);
    assert.ok(play(STANDS[0]!, [...before, ...RIGHT]).has("geloest"), `danach lösbar: ${wrong} an Stelle ${at + 1}`);
  }
});

test("FA-E-86: Nach der Berührung kommt vor jedem Griff ein Satz, nach einem Fehler von vorn", () => {
  assert.deepEqual(play(STANDS[0]!, [LIGHT, "becken", ...RIGHT]).voice.map((s) => s.slice(1, 7)), ["Kupfer", "Zinn. ", "Silber", "Messin"]);
  assert.deepEqual(play(STANDS[0]!, [LIGHT, "becken", "kupfer", "messing"]).voice.map((s) => s.slice(1, 7)), ["Kupfer", "Zinn. ", "Noch e", "Kupfer"]);
});

test("FA-E-86: Der zweite Fehler unterscheidet, worauf Vita gehört hat, ab dem dritten bleibt der letzte Satz", () => {
  const heard = "Ich habe auf etwas gehört und nicht hingesehen.", guessed = "Geraten. Das hätte er mir angestrichen.", last = "Jeder Verschluss hat eine Spur. Ich brauche keinen, der mir etwas einsagt.";
  const said = (...clicks: string[]) => { const all = play(STANDS[0]!, [LIGHT, ...clicks]).said; return [heard, guessed, last].map((s) => all.filter((t) => t === s).length); };
  assert.deepEqual(said("messing", "becken", "kupfer", "zinn", "silber"), [1, 0, 0]);
  assert.deepEqual(said("messing", "kupfer", "zinn", "silber"), [0, 1, 0]);
  assert.deepEqual(said("becken", "kupfer", "zinn", "silber", "messing", "silber", "eisen"), [0, 1, 2]);
});

test("FA-E-86: Ohne Licht geht kein Griff, der Splitter öffnet auch dann", () => {
  const dark = play(STANDS[1]!, [...METALS, "becken", "?kupfer", "?regal"]);
  assert.deepEqual([new Set(dark.said).size, dark.open(), dark.has("beruehrt"), dark.has("fehler-1")], [1, [], false, false]);
  const shard = play(STANDS[1]!, ["splitter>becken"]);
  assert.deepEqual([shard.has("geloest"), shard.has("splitter"), shard.voice], [true, true, ["„Wir danken.“"]]);
});
