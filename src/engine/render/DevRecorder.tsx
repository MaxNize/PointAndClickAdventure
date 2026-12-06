// Hängt den Lösungsweg-Rekorder aus src/engine/dev an (FA-DEV-11), nur im Entwicklungs-Build.
// Eigenes Modul wie DevRoomOverlay.tsx, damit die Lazy-Komponente beim Hot Reload von Inhalten erhalten bleibt.
import { lazy, Suspense } from "react";
import type { Runtime } from "../core/runtime/runtime.ts";

// Vite ersetzt import.meta.env.DEV im Produktions-Build durch false und lässt den dynamischen Import weg (FA-DEV-06).
const RecorderPanel = import.meta.env.DEV ? lazy(() => import("../dev/rekorder/RecorderPanel.tsx")) : undefined;

/** Ohne Laufzeit (Fehlerraum, NF-V-04) gibt es nichts aufzuzeichnen. */
export function DevRecorder({ runtime }: { runtime: Runtime | undefined }) {
  if (!RecorderPanel || !runtime) return null;
  return (
    <Suspense fallback={null}>
      <RecorderPanel runtime={runtime} />
    </Suspense>
  );
}
