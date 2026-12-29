// Verschiebung eines Zeitspiels in seinem Raum (FA-E-63): So lange braucht das Bild auf den Schirm, um so viel zählt ein Klick früher.
// Aus ihr und dem Zeitstempel des Klicks macht src/engine/render/Timing/pace.ts das `after` der Befehle `hit` und `call`.
import type { Room3D } from "./schema.ts";

/** `lagMs` aus den Daten des Raums, ohne eigenes Bild keine Verschiebung */
export const lagOf = ({ timings }: Pick<Room3D, "timings">, timing: string) => timings[timing]?.lagMs ?? 0;
