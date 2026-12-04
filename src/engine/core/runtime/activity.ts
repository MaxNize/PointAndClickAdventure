// Figurenzustand `idle | walk | talk` (FA-E-12, Engine-Konzept: Zeitmodell). Abgeleitet aus Bewegung und Sprechen.
// Sprechen ist eine Restdauer je Akteur, die `tick` herunterzählt. Beim Effekt `say` gibt der Blocker die Restdauer vor (FA-E-18).

/** Zustand eines Akteurs. Die Darstellung spielt die gleichnamige Animation aus animations.json. */
export type ActorActivity = "idle" | "walk" | "talk";

/** Akteur (Schlüssel wie `data-actor`) → verbleibende Sprechdauer in Millisekunden. */
export type Speaking = Map<string, number>;

/** Laufen geht vor Sprechen: Wer sich bewegt, zeigt `walk`, damit die Figur nicht ohne Beine durch den Raum gleitet. */
export function activityOf(moving: boolean, speaking: boolean): ActorActivity {
  if (moving) return "walk";
  return speaking ? "talk" : "idle";
}

/** Lässt `actor` ab jetzt `durationMs` lang sprechen und ersetzt eine laufende Dauer. Ohne Dauer über 0 endet es. */
export function startSpeaking(speaking: Speaking, actor: string, durationMs: number): void {
  if (Number.isFinite(durationMs) && durationMs > 0) speaking.set(actor, durationMs);
  else speaking.delete(actor);
}

/** Zählt alle Sprechdauern um `dtMs` herunter. Wessen Dauer abgelaufen ist, spricht nicht mehr. */
export function advanceSpeaking(speaking: Speaking, dtMs: number): void {
  if (!(dtMs > 0)) return;
  for (const [actor, left] of speaking) {
    if (left <= dtMs) speaking.delete(actor);
    else speaking.set(actor, left - dtMs);
  }
}
