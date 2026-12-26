// Die Farbwelt springt (docs/vertrag/farbwelten.md, „Wechsel“). Ein Zeitsprung darf sie nur wechseln, solange das Bild schwarz ist.
import assert from "node:assert/strict";
import test from "node:test";
import type { Effect } from "@engine/core/schema/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { valueAt } from "../features/director/scenes/curve.ts";
import { content, own, worlds } from "./kapitel1Stage.ts";
import { loadGame } from "./loadGame.ts";
import { composePalettes, paletteNow } from "./palettes.ts";
import { curveAt } from "./sceneSchema.ts";

const { rules } = composePalettes(loadGame(GAMES.kapitel1).world.files), named = new Set(JSON.stringify(rules).match(/zeit\.[\w-]+/g)), BLACK = 0.01;
const now = (flags: Iterable<string>) => paletteNow(rules, { flags: new Set(["kapitel1.begonnen", ...flags]), inventory: new Map() });
type Jump = { id: string; room: string | undefined; at: number; exposure: number; from: string | undefined; to: string | undefined };

const isRule = (s: Effect, type: "setFlag" | "clearFlag") => s.type === type && named.has(s.flag);
const flagsOf = (steps: readonly Effect[], type: "setFlag" | "clearFlag") => steps.flatMap((s) => (isRule(s, type) ? [(s as { flag: string }).flag] : []));

/** Zeitsprung einer Zwischensequenz: von der Farbwelt der gelöschten Zeit in die der gesetzten, wann (s, Sätze zählen nicht mit) und wie hell das Bild da ist. Ohne eigene 3D-Szene bleibt es hell. */
function jumpsOf(id: string, steps: readonly Effect[]): Jump[] {
  const set = steps.findLastIndex((s) => isRule(s, "setFlag"));
  if (set < 0) return [];
  const room = [...own].find((r) => worlds.get(r)!.scenes[id]), curve = room && worlds.get(room)!.scenes[id]!.look?.exposure;
  const at = steps.slice(0, set).reduce((sum, s) => sum + (s.type === "wait" ? s.ms / 1000 : 0), 0);
  // Eine Kurve ab einer Marke beginnt hier frühestens mit dem Flag selbst, also mit ihrem ersten Wert.
  const { mark, keys } = curve ? curveAt(curve) : { mark: undefined, keys: [[0, 1]] as const };
  return [{ id, room, at, exposure: valueAt(keys, mark === undefined ? at : 0), from: now(flagsOf(steps, "clearFlag")), to: now(flagsOf(steps, "setFlag")) }];
}
const jumps = [...content.cutscenes].flatMap(([id, { steps }]) => jumpsOf(id, steps as readonly Effect[]));

test("FA-E-55: Wechselt ein Zeitsprung die Farbwelt, ist das Bild schwarz. Zwei Ausnahmen spielen in keinem Raum mit Farbwelt", () => {
  if (process.env.TABELLE) console.table(jumps);
  assert.ok(jumps.some((j) => j.id === "zeit-s1w19" && j.from === "albedo" && j.to === "albedo-winter"));
  const bright = jumps.filter((j) => j.from !== j.to && j.exposure > BLACK);
  // semester1-ende blendet erst ab dem Flag aus, zeit-s2w1 startet noch niemand. Bekommt der Raum eine Farbwelt, muss die Blende davor.
  assert.deepEqual(bright.map((j) => j.id).sort(), ["semester1-ende", "zeit-s2w1"]);
  assert.deepEqual(bright.filter((j) => j.room !== undefined && worlds.get(j.room)!.look?.palette !== undefined), []);
});

test("FA-E-55: Zwischen dem Ende der alten Zeit und dem Beginn der neuen vergeht kein Bild", () => {
  const torn = [...content.cutscenes].flatMap(([id, { steps }]) => {
    const all = steps as readonly Effect[], at = (type: string) => all.flatMap((s, i) => (s.type === type && "flag" in s && named.has(s.flag) ? [i] : [])), [out] = at("clearFlag"), into = at("setFlag").at(-1);
    return out !== undefined && into !== undefined && all.slice(out, into).some((s) => s.type !== "clearFlag" && s.type !== "setFlag") ? [id] : [];
  });
  assert.deepEqual(torn, []);
});
