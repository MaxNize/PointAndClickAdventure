// Spielstand aus der Adresse, bevor das Spiel beginnt: `flags` und `items`. Ein einzelner Raum (`room`) einer Schicht bekommt vorher
// deren Anfang samt ihrem Flag, sonst zeigte er das Grundspiel (docs/vertrag/schicht.md). Ohne `room` setzt ihn `onEnter` des Startraums.
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { startEffects, type Layer } from "../world/layer.ts";
import type { GameOptions } from "./options.ts";

export function setBeginning(runtime: Pick<Runtime, "runEffects">, { room, flags, items }: Pick<GameOptions, "room" | "flags" | "items">, layer: Layer | undefined): void {
  runtime.runEffects([
    ...(room !== undefined && layer ? startEffects(layer) : []),
    ...flags.map((flag) => ({ type: "setFlag" as const, flag })),
    ...items.map((item) => ({ type: "addItem" as const, item })),
  ]);
}
