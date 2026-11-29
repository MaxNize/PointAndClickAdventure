// Zeigt Inhaltsfehler: im Entwicklungs-Build im Overlay aus src/engine/dev (FA-DEV-07), sonst als Liste.
// Eigenes Modul, damit die Lazy-Komponente beim Hot Reload von Inhalten erhalten bleibt: Game.tsx läuft dabei neu,
// dieses Modul nicht. Sonst hinge sich Suspense bei jeder Änderung neu ein und das Overlay käme verzögert.
import { lazy, Suspense } from "react";
import type { ContentError } from "../core/schema/index.ts";
import { ErrorList } from "./ErrorList.tsx";

// Vite ersetzt import.meta.env.DEV im Produktions-Build durch false und lässt den dynamischen Import samt Overlay
// weg (FA-DEV-06).
const DevOverlay = import.meta.env.DEV ? lazy(() => import("../dev/DevOverlay.tsx")) : undefined;

export function ContentErrors({ errors }: { errors: readonly ContentError[] }) {
  if (!DevOverlay) return <ErrorList errors={errors} />;
  return (
    <Suspense fallback={<ErrorList errors={errors} />}>
      <DevOverlay errors={errors} />
    </Suspense>
  );
}
