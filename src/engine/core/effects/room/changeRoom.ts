// Effekt `changeRoom { room, spawn }` (FA-E-16 Raumwechsel, Asset-Vertrag: Aktionen). Setzt den aktuellen Raum, stellt
// die Spielfigur an den Spawn des Zielraums, meldet `roomEntered` und lässt danach `onEnter` des Zielraums laufen.
// Die Darstellung baut den Raum aus dem Zustand neu auf (Raumteile, Akteure, Figurenanimation) oder zeigt den
// Fehlerraum, wenn er ungültig ist (NF-V-04). Hier dockt der Befehl `exit` an (Ausgang-Hotspot).
import type { ContentIndex } from "../../content/load.ts";
import { isRoomInvalid } from "../../content/resolveRoom.ts";
import type { RuntimeError } from "../../runtime/events.ts";
import type { Effect, Facing } from "../../schema/index.ts";
import type { EffectContext, EffectHandler, Outcome } from "../types.ts";

const missing = (message: string): { error: RuntimeError } => ({ error: { code: "content.ref-missing", message } });

/** Effektliste `onEnter` des Raums, leer ohne Raum oder ohne Eintrag. Läuft bei jedem Betreten, auch beim Spielstart. */
export const onEnterOf = (content: ContentIndex, room: string): readonly Effect[] => content.rooms.get(room)?.def.onEnter ?? [];

/**
 * Ohne Übergangsanimation sofort fertig. `onEnter` des Zielraums läuft an seiner Stelle, also vor dem Rest der Liste,
 * der danach im Zielraum weiterläuft.
 * Flüchtiges endet mit dem Wechsel: Der vorgemerkte Weg ist leer und niemand spricht mehr, auch keine Figur, die es
 * in beiden Räumen gibt. Die Laufzeit meldet das danach als `actorActivityChanged`.
 * - Raum fehlt ganz oder Spawn fehlt: `content.ref-missing`, der Zustand bleibt unverändert.
 * - Raum ist ungültig (Ladefehler in seinem Ordner): Er wird betreten, die Figur behält ihre Position, `onEnter` entfällt.
 */
export const changeRoom: EffectHandler<"changeRoom"> = (ctx, e) => {
  const room = ctx.content.rooms.get(e.room);
  if (!room) {
    if (!isRoomInvalid(ctx.content, ctx.loadErrors ?? [], e.room)) return missing(`changeRoom: Raum „${e.room}“ gibt es nicht`);
    return enter(ctx, e.room);
  }
  const at = room.def.spawns[e.spawn];
  if (!at) return missing(`changeRoom: Spawn „${e.spawn}“ gibt es in „${e.room}“ nicht`);
  return enter(ctx, e.room, at, room.def.onEnter);
};

type Spawn = { x: number; y: number; facing: Facing };

function enter({ state, events }: EffectContext, room: string, at?: Spawn, onEnter: readonly Effect[] = []): Outcome {
  state.room = room;
  if (at) Object.assign(state.player, { x: at.x, y: at.y, facing: at.facing });
  state.player.path = [];
  state.speaking.clear();
  // Auch beim Wechsel in denselben Raum: `roomEntered` heißt für die Darstellung „Raum neu aus dem Zustand aufbauen“.
  // Deshalb kein `actorMoved` und kein `partVisibilityChanged`.
  events.emit("roomEntered", { room });
  return onEnter.length > 0 ? { next: onEnter } : undefined;
}
