// Wo und womit das Spiel beginnt, bevor die Bühne entsteht: mit einem Spielstand (docs/vertrag/spielstand.md), mit `room`, `flags` und `items`
// aus der Adresse oder am Anfang. Ein einzelner Raum (`room`) einer Schicht bekommt vorher deren Anfang samt ihrem Flag, sonst zeigte er das
// Grundspiel (docs/vertrag/schicht.md). Ohne `room` setzt ihn `onEnter` des Startraums, das bei einem Spielstand nicht läuft.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { startEffects, type Layer } from "../world/layer.ts";
import type { GameOptions } from "./options.ts";

/** Startraum und Eingang. Mit einem Spielstand gilt der Eingang nur, bis `setBeginning` die Figur an ihren Platz stellt. */
export function placeOfStart({ rooms, game }: Pick<ContentIndex, "rooms" | "game">, { room, saved }: Pick<GameOptions, "room" | "saved">): { room: string; spawn: string } {
  if (!game) throw new Error("content.game-missing: game.json fehlt");
  const start = saved?.room ?? room ?? game.startRoom, found = rooms.get(start);
  if (!found) throw new Error(`Raum „${start}“ gibt es nicht. Es gibt: ${[...rooms.keys()].join(", ")}`);
  return { room: start, spawn: start === game.startRoom ? game.startSpawn : Object.keys(found.def.spawns)[0]! };
}

export function setBeginning(runtime: Pick<Runtime, "runEffects" | "state" | "events" | "content">, { room, flags, items, saved }: Pick<GameOptions, "room" | "flags" | "items" | "saved">, layer: Layer | undefined): void {
  if (saved) { applySavedState(runtime, saved); return; }
  runtime.runEffects([
    ...(room !== undefined && layer ? startEffects(layer) : []),
    ...flags.map((flag) => ({ type: "setFlag" as const, flag })),
    ...items.map((item) => ({ type: "addItem" as const, item })),
  ]);
}

/** `onEnter` läuft nur am Anfang des Spiels und eines Kapitels (`opens`): Jeder andere Spielstand hat ihn hinter sich, ein Raum aus der Adresse beginnt in Ruhe. */
export const startsAnew = ({ room, saved, opens }: Pick<GameOptions, "room" | "saved" | "opens">): boolean => !room && (!saved || opens === true);
