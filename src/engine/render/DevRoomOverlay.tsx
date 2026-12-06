// Hängt das Raum-Overlay aus src/engine/dev neben den Raum (FA-DEV-10), nur im Entwicklungs-Build.
// Eigenes Modul, damit die Lazy-Komponente beim Hot Reload von Inhalten erhalten bleibt: Game.tsx läuft dabei neu,
// dieses Modul nicht. So behält das Overlay seinen Zustand (offen, Statusmeldung) über das Speichern hinweg.
import { lazy, Suspense } from "react";
import type { RoomEntry } from "../core/content/load.ts";

// Vite ersetzt import.meta.env.DEV im Produktions-Build durch false und lässt den dynamischen Import samt Overlay
// weg (FA-DEV-06).
const RoomOverlay = import.meta.env.DEV ? lazy(() => import("../dev/raum-overlay/RoomOverlay.tsx")) : undefined;

export function DevRoomOverlay({ room }: { room: RoomEntry }) {
  if (!RoomOverlay) return null;
  return (
    <Suspense fallback={null}>
      <RoomOverlay room={room} />
    </Suspense>
  );
}
