// Zeitspiele als Szene der Regie (FA-E-63, FA-E-64): je Raum mit `timings` ein eigenes Bild. Rechnung und Regeln liegen im Kern. Kein `index.ts`: So eine lädt die Engine von selbst als eigenes Paket.
import type { RoomPart } from "../../world/context.ts";
import type { CreateScene } from "../../world/gameExtras.ts";
import type { StageRoom } from "../../world/stage.ts";
import { timingSource } from "./source.ts";
import { creatingTimingView, type createTimingView } from "./view.ts";

export const createTimings: CreateScene = (ctx, desk) => {
  const views = new Map<string, NonNullable<ReturnType<typeof createTimingView>>>(), source = timingSource(ctx.host.runtime);
  const entering = function* (room: StageRoom): Generator<string, RoomPart> {
    const view = yield* creatingTimingView(ctx, desk, room, source);
    if (view) views.set(room.id, view);
    return { dispose() { views.delete(room.id); view?.dispose(); } };
  };
  return {
    room: (room) => (Object.keys(room.world.timings).length ? entering(room) : undefined),
    update() { for (const view of views.values()) view.update(); },
    reset() { for (const view of views.values()) view.reset(); },
    dispose() { for (const view of views.values()) view.dispose(); views.clear(); },
  };
};
