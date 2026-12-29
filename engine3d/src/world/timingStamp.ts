// Zeigt der Raum ein Zeitspiel selbst (FA-E-63, FA-E-64), und wie weit ist sein Bild verschoben? So lange braucht das Bild auf den Schirm, um so viel zählt ein Klick früher.
// Aus ihr und dem Zeitstempel des Klicks macht src/engine/render/Timing/pace.ts das `after` der Befehle `hit` und `call`.
import type { StageRoom } from "./stageTypes.ts";

type Shown = Pick<StageRoom, "ownTimings">;
/** Nur wenn das Aussehen steht. Der Eintrag in den Daten genügt nicht: Fehlt ein Knoten im Modell, wäre sonst nichts zu sehen. */
export const drawnIn = ({ ownTimings }: Shown, timing: string) => ownTimings.has(timing);
/** `lagMs` aus den Daten des Raums, ohne eigenes Bild keine Verschiebung */
export const lagOf = (room: Shown & Pick<StageRoom, "world">, timing: string) => (drawnIn(room, timing) ? (room.world.timings[timing]?.lagMs ?? 0) : 0);
