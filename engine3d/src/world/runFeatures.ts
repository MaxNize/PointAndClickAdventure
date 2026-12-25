// Führt die Pakete aus und reicht ihnen jeden Raum einzeln: `enter`, sobald er steht, `leave`, bevor er geht. Kommt er wieder,
// beginnt alles von vorn. Ein Fehler beim Start bricht das Spiel ab, später fällt nur das Paket in diesem Raum aus. Pakete kommen in fester Reihenfolge dran und gehen rückwärts: Was später kam, darf auf Früheres bauen.
import { finish } from "./steps.ts";
import type { Feature, FrameTime, Portions, RoomPart, WorldContext } from "./context.ts";

export type Features = {
  /** Ein Raum kommt im laufenden Spiel und steht auf der Bühne. Scheitert ein Paket daran, läuft der Raum ohne dieses Paket. Danach `newLamps` rufen (src/app/graphicsControl.ts). */
  enter(room: string): void;
  /** Wie `enter`, aber in Schritten, mindestens einer je Paket. `return()` bricht ab, danach `leave` rufen. */
  entering(room: string): Generator<string, void>;
  /** Alle Pakete lassen den Raum los. Vor `stage.remove` aufrufen (roomExit.ts). Wirft nie, sonst bliebe er halb stehen. */
  leave(room: string): void;
  update(t: FrameTime): void;
  warmed(room: string): Portions[];
  quiet(): boolean;
  dispose(): void;
};

/** `modules`: je Datei ihre Vorgabe, die Räume der Bühne betreten sie sofort. Scheitert dabei ein Paket, wirft es: Noch spielt niemand, und die Seite zeigt den Fehler. */
export function runFeatures(ctx: Pick<WorldContext, "stage"> & Partial<WorldContext>, modules: Readonly<Record<string, Feature>>): Features {
  const running = Object.entries(modules).map(([file, feature]) => {
    if (typeof feature !== "function") throw new Error(`feature.invalid: ${file} exportiert keine Funktion als Vorgabe`);
    return { file, feature: feature(ctx as WorldContext), rooms: new Map<string, RoomPart>() };
  });
  const entered = new Set<string>();
  const entering = function* (id: string, failed: (message: string, cause: unknown) => void): Generator<string, void> {
    if (entered.has(id)) throw new Error(`feature.room-twice: „${id}“ ist schon bei den Paketen angemeldet`);
    const room = ctx.stage.room(id);
    entered.add(id);
    for (const { file, feature, rooms } of running) {
      try {
        const made = feature.room?.(room), part = made && "next" in made ? yield* made : made;
        if (part) rooms.set(id, part);
      } catch (e) { failed(`feature.room-failed: ${file} scheitert in „${id}“: ${String(e)}`, e); }
      yield `Paket ${file.split("/").at(-2) ?? file}`;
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
  for (const id of ctx.stage.rooms.keys()) finish(entering(id, (message, cause) => { throw new Error(message, { cause }); }));
  const later = (id: string) => entering(id, (message) => console.error(`${message}. Der Raum läuft ohne dieses Paket`));
  return {
    enter: (id) => finish(later(id)), entering: later, leave,
    update(t) { for (const { feature, rooms } of running) { for (const part of rooms.values()) part.update?.(t); feature.update?.(t); } },
    warmed: (room) => running.flatMap(({ feature }) => feature.warmed?.(room) ?? []),
    quiet: () => running.some(({ feature }) => feature.quiet?.() ?? false),
    dispose() { for (const id of [...entered].reverse()) leave(id); for (const { feature } of running) feature.dispose(); },
  };
}
