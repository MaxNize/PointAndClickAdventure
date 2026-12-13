// Overlay im Entwicklungs-Build (FA-DEV-07): zeigt jeden Verstoß gegen den Asset-Vertrag mit Fehlercode und Datei.
// render/ContentErrors.tsx lädt es nur im Entwicklungs-Build nach, im Produktions-Build fehlt es (FA-DEV-06). Neue
// Fehler kommen ohne Neuladen: Speichern unter content/ löst Vites Hot Reload aus, Game.tsx validiert neu.
// Dazu kommen Fehler beim Start über URL-Parameter (urlStart.ts, FA-DEV-14).
import { useSyncExternalStore } from "react";
import type { ContentError } from "../core/schema/index.ts";
import { ErrorList } from "../render/ErrorList.tsx";
import { urlStartErrors } from "./urlStart.ts";
import "./devOverlay.css";

export default function DevOverlay({ errors }: { errors: readonly ContentError[] }) {
  const fromUrl = useSyncExternalStore(urlStartErrors.subscribe, urlStartErrors.getSnapshot);
  const all = fromUrl.length > 0 ? [...errors, ...fromUrl] : errors;
  if (all.length === 0) return null;
  return (
    <div className="dev-overlay" data-testid="dev-overlay">
      <p className="dev-overlay-label">Entwicklungsmodus: Validator</p>
      <ErrorList errors={all} />
    </div>
  );
}
