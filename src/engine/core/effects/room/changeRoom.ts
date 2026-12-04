// Effekt `changeRoom { room, spawn }` (FA-E-16 Raumwechsel, Asset-Vertrag: Aktionen). Setzt den aktuellen Raum, stellt
// die Spielfigur an den Spawn des Zielraums und meldet `roomEntered`. Die Darstellung baut danach den Raum aus dem
// Zustand neu auf (Raumteile, Akteure, Figurenanimation). Hier dockt der Befehl `exit` an (Ausgang-Hotspot).
import type { RuntimeError } from "../../runtime/events.ts";
import type { EffectHandler } from "../types.ts";

const missing = (message: string): { error: RuntimeError } => ({ error: { code: "content.ref-missing", message } });

/**
 * Ohne Übergangsanimation sofort fertig: Der nächste Effekt der Liste läuft schon im Zielraum.
 * Flüchtiges endet mit dem Wechsel: Der vorgemerkte Weg ist leer und niemand spricht mehr, auch keine Figur, die es
 * in beiden Räumen gibt. Die Laufzeit meldet das danach als `actorActivityChanged`.
 * Raum oder Spawn unbekannt (z. B. Raum ungültig und deshalb nicht geladen): Fehler, der Zustand bleibt unverändert.
 */
export const changeRoom: EffectHandler<"changeRoom"> = ({ content, state, events }, e) => {
  const room = content.rooms.get(e.room);
  if (!room) return missing(`changeRoom: Raum „${e.room}“ gibt es nicht`);
  const at = room.def.spawns[e.spawn];
  if (!at) return missing(`changeRoom: Spawn „${e.spawn}“ gibt es in „${e.room}“ nicht`);

  state.room = e.room;
  Object.assign(state.player, { x: at.x, y: at.y, facing: at.facing, path: [] });
  state.speaking.clear();
  // Auch beim Wechsel in denselben Raum: `roomEntered` heißt für die Darstellung „Raum neu aus dem Zustand aufbauen“.
  // Deshalb kein `actorMoved` und kein `partVisibilityChanged`.
  events.emit("roomEntered", { room: e.room });
};
