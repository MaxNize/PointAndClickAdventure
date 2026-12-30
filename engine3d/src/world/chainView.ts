// Nur für Tests: was man in einem Raum sieht und hört, als Liste, und Vergleiche entlang eines Lösungswegs.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { toSavedState } from "@engine/core/save/saveState.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { carryOver, chapters, fullWays, opened, play, type End } from "./chainTesting.ts";
import { createRoomDrives } from "./drives.ts";
import { parseLayer, type Layer } from "./layer.ts";
import type { LoadedGame } from "./loadGame.ts";
import { composePalettes, paletteNow } from "./palettes.ts";

type Look = { room: string } & WorldState;
const copy = ({ state }: Runtime): Look => ({ room: state.room, flags: new Set(state.flags), inventory: new Map(state.inventory) });
/** Räume und Zustände an jeder Ruhestelle */
export function looksOf(steps: Parameters<typeof play>[0], from: SavedState | undefined): Look[] {
  const looks: Look[] = [], { errors, rejected } = play(steps, from, (r) => looks.push(copy(r)));
  assert.deepEqual([errors, rejected?.step], [[], undefined]);
  return looks;
}

/** Raumteile, Figuren, Signale, Klänge, Emitter und Stimmungen, die gerade an sind, dazu die Farbwelt */
export function viewer({ content, worlds, world }: LoadedGame): (look: Look) => string[] {
  const { rules } = composePalettes(world.files);
  return (look) => {
    const room = worlds.get(look.room)!, { parts = {}, characters = [], ...def } = content.rooms.get(look.room)!.def, drives = createRoomDrives(room, { ...def, parts, characters });
    const valid = (when: Condition | undefined) => when === undefined || evalCondition(when, look), named = (kind: string, names: readonly string[]) => names.map((name) => `${kind} ${name}`);
    const running = (kind: string, channel: "sounds" | "emitters", all: object = {}) => named(kind, Object.keys(all).filter((name) => drives.isOn(channel, name)));
    drives.sync(look, { snap: true });
    return [
      ...named("Teil", Object.keys(parts).filter((name) => valid(parts[name]!.visibleIf))),
      ...named("Figur", characters.filter((c) => valid(c.visibleIf)).map((c) => `${c.character} ${c.x},${c.y}`)),
      ...named("Signal", Object.entries(room.signals).filter(([, s]) => valid(s.when)).map(([name]) => name)),
      ...running("Klang", "sounds", room.sounds),
      ...running("Emitter", "emitters", room.emitters),
      ...named("Stimmung", [...drives.moods].filter(([, amount]) => amount > 0).map(([name, amount]) => `${name} ${amount}`)),
      `Farbwelt ${paletteNow(rules, look)}`,
    ].map((entry) => `${look.room}: ${entry}`).sort();
  };
}

/** Was nur eine Seite zeigt, jede Abweichung einmal */
export const differing = (a: readonly string[][], b: readonly string[][]): string[] =>
  [...new Set(a.flatMap((x, i) => { const y = b[i] ?? []; return [...x.filter((e) => !y.includes(e)).map((e) => `nur links ${e}`), ...y.filter((e) => !x.includes(e)).map((e) => `nur rechts ${e}`)]; }))].sort();

/** `schicht.json` eines Kapitels */
export const layerOf = (chapter: number): Layer => parseLayer(fs.readFileSync(path.join(ROOT, chapters[chapter]!.id, "schicht.json"), "utf8")).layer!;
/** Endstand, mit dem ein Kapitel beginnt, wenn man es allein startet (`start` in schicht.json) */
export function fixedStart(chapter: number, like: SavedState): SavedState {
  const { since, start } = layerOf(chapter);
  return { ...like, flags: [...start.flags, since], inventory: start.inventory };
}

/** Alle Flags und Gegenstände des Endstands sind im geladenen Spiel da, neu ist nur das Flag des Kapitels. Keine Sanduhr läuft hinüber. */
export function carriedExactly(chapter: number, end: SavedState): void {
  const errors: string[] = [], { flags, inventory, room } = toSavedState(opened(carryOver(end), errors).state), before = new Set(end.flags), after = new Set(flags);
  assert.deepEqual([errors, [...before].filter((f) => /^clock\..+\.on$/.test(f))], [[], []]);
  assert.deepEqual([...before].filter((f) => !after.has(f)), []);
  assert.deepEqual([...after].filter((f) => !before.has(f)), [chapters[chapter]!.since]);
  assert.deepEqual([inventory, room], [end.inventory, chapters[chapter]!.startRoom]);
}

/** Der Lösungsweg eines Kapitels zeigt nach jedem Schritt dasselbe, ob er mit dem echten oder dem festen Anfang beginnt. */
export function sameAsFixedStart(game: LoadedGame, chapter: number, end: End): void {
  const real = carryOver(end.state), [{ steps }] = fullWays(chapter) as [ReturnType<typeof fullWays>[number]], view = viewer(game);
  const [a, b] = [real, fixedStart(chapter, real)].map((from) => looksOf(steps, from).map(view)) as [string[][], string[][]];
  assert.ok(a.length > steps.length);
  assert.deepEqual(differing(a, b), []);
}
