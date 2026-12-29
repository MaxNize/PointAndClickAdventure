// Zeitspiele als Szene der Regie (FA-E-63, FA-E-64): je Raum mit `timings` ein eigenes Bild. Rechnung und Regeln liegen im Kern. Kein `index.ts`: So eine lädt die Engine von selbst als eigenes Paket.
import type { CreateScene } from "../../world/gameExtras.ts";
import { timingSource } from "./source.ts";
import { createTimingView } from "./view.ts";

export const createTimings: CreateScene = (ctx, desk) => {
  const views = new Map<string, NonNullable<ReturnType<typeof createTimingView>>>(), source = timingSource(ctx.host.runtime);
  return {
    room(room) {
      const view = createTimingView(ctx, desk, room, source);
      if (!view) return undefined;
      views.set(room.id, view);
      return { dispose() { views.delete(room.id); view.dispose(); } };
    },
    update(dt) { for (const view of views.values()) view.update(dt); },
    reset() { for (const view of views.values()) view.reset(); },
    dispose() { for (const view of views.values()) view.dispose(); views.clear(); },
  };
};
