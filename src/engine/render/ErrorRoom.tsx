// Fehlerraum (NF-V-04): steht an der Stelle eines Raums, der sich nicht laden oder aufbauen lässt. Zeigt Fehlercode,
// Datei und Meldung. Die Seite bleibt bedienbar, statt weiß zu bleiben.
import type { ContentError } from "../core/schema/index.ts";

export function ErrorRoom({ error }: { error: ContentError }) {
  return (
    <section className="error-room" data-testid="error-room" data-code={error.code} role="alert" aria-label="Fehlerraum">
      <h2>Dieser Raum lässt sich nicht anzeigen</h2>
      <p>
        <code className="code">{error.code}</code> <span className="file">{error.file}</span>
      </p>
      <p className="message">{error.message}</p>
    </section>
  );
}
