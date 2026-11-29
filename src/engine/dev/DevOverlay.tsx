// Overlay im Entwicklungs-Build (FA-DEV-07): zeigt jeden Verstoß gegen den Asset-Vertrag mit Fehlercode und Datei.
// render/ContentErrors.tsx lädt es nur im Entwicklungs-Build nach, im Produktions-Build fehlt es (FA-DEV-06). Neue
// Fehler kommen ohne Neuladen: Speichern unter content/ löst Vites Hot Reload aus, Game.tsx validiert neu.
import type { ContentError } from "../core/schema/index.ts";
import { ErrorList } from "../render/ErrorList.tsx";
import "./devOverlay.css";

export default function DevOverlay({ errors }: { errors: readonly ContentError[] }) {
  if (errors.length === 0) return null;
  return (
    <div className="dev-overlay" data-testid="dev-overlay">
      <p className="dev-overlay-label">Entwicklungsmodus: Validator</p>
      <ErrorList errors={errors} />
    </div>
  );
}
