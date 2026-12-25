// Führt die Pakete aus und reicht ihnen jeden Raum einzeln: `enter`, sobald er steht, `leave`, bevor er geht. Kommt er wieder,
// beginnt alles von vorn. Pakete kommen in fester Reihenfolge dran und gehen rückwärts: Was später kam, darf auf Früheres bauen.
import type { Feature, FrameTime, Portions, RoomPart, WorldContext } from "./context.ts";

export type Features = {
  /** Der Raum steht auf der Bühne. Scheitert ein Paket daran, läuft der Raum ohne dieses Paket. */
  enter(room: string): void;
  /** Alle Pakete lassen den Raum los. Vor `stage.remove` aufrufen (roomExit.ts). Wirft nie, sonst bliebe er halb stehen. */
  leave(room: string): void;
  update(t: FrameTime): void;
  warmed(room: string): Portions[];
  quiet(): boolean;
  dispose(): void;
};

/** `modules`: je Datei ihre Vorgabe, die Räume der Bühne betreten sie sofort. */
export function runFeatures(ctx: Pick<WorldContext, "stage"> & Partial<WorldContext>, modules: Readonly<Record<string, Feature>>): Features {
  const running = Object.entries(modules).map(([file, feature]) => {
    if (typeof feature !== "function") throw new Error(`feature.invalid: ${file} exportiert keine Funktion als Vorgabe`);
    return { file, feature: feature(ctx as WorldContext), rooms: new Map<string, RoomPart>() };
  });
  const entered = new Set<string>();
  const enter = (id: string) => {
    if (entered.has(id)) throw new Error(`feature.room-twice: „${id}“ ist schon bei den Paketen angemeldet`);
    const room = ctx.stage.room(id);
    entered.add(id);
    for (const { file, feature, rooms } of running) {
      try {
        const part = feature.room?.(room);
        if (part) rooms.set(id, part);
      } catch (e) { console.error(`feature.room-failed: ${file} fällt in „${id}“ aus, der Raum läuft ohne: ${String(e)}`); }
    }
  };
  const leave = (id: string) => {
    if (!entered.delete(id)) return;
    for (const { file, rooms } of running.toReversed()) {
      const part = rooms.get(id);
      rooms.delete(id);
      try { part?.dispose(); } catch (e) { console.error(`feature.leave-failed: ${file} gibt „${id}“ nicht sauber her: ${String(e)}`); }
    }
  };
  for (const id of ctx.stage.rooms.keys()) enter(id);
  return {
    enter, leave,
    update(t) { for (const { feature, rooms } of running) { for (const part of rooms.values()) part.update?.(t); feature.update?.(t); } },
    warmed: (room) => running.flatMap(({ feature }) => feature.warmed?.(room) ?? []),
    quiet: () => running.some(({ feature }) => feature.quiet?.() ?? false),
    dispose() { for (const id of [...entered].reverse()) leave(id); for (const { feature } of running) feature.dispose(); },
  };
}
