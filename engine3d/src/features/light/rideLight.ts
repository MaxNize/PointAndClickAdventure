// Was das Licht der Figuren und Türen bei einem Raumwechsel tut. Durch eine Tür blendet es über, und an der Schwelle spiegelt
// jede Seite ihren Raum. Ohne Tür springt es mit dem Bild: Es gibt keine Stelle, an der beide Räume zugleich gelten.
import type { SceneEvents } from "../../world/context.ts";
import type { FigureLights } from "./figureLight.ts";

export function rideLight(group: Pick<FigureLights, "between" | "follow" | "arrive">, { phase, from, to, passage }: SceneEvents["transit"]): void {
  if (phase === "end") group.arrive(to);
  else if (phase === "threshold") { group.follow(to, { snap: passage !== undefined }); if (passage) group.arrive(to); }
  else if (!passage) group.between(from, to);
}
