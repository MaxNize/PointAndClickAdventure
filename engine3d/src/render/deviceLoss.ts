// Verlust der Grafikkarte: Treiber neu gestartet, Ruhezustand, Absturz im Browser. three zeichnet danach nichts mehr, und zurück geht
// es nur mit einer neu geladenen Seite. Wer davon wissen muss, hört hier zu: Bildschleife, Klang und Meldung (ui/loss).
export type DeviceLoss = {
  /** Die Grafikkarte ist weg. Das bleibt so. */
  readonly lost: boolean;
  /** Die Meldung ist fällig. Beim Verlassen oder Neuladen nicht: Dann nimmt der Browser die Grafik selbst weg. */
  readonly shown: boolean;
  report(): void;
  subscribe(listener: () => void): () => void;
};

/** `page` meldet `pagehide` und `pageshow`. Der Browser kann eine verlassene Seite aufheben und mit „Zurück“ wieder zeigen. */
export function createDeviceLoss(page?: EventTarget): DeviceLoss {
  let lost = false, leaving = false;
  const listeners = new Set<() => void>(), tell = () => { for (const l of [...listeners]) l(); };
  page?.addEventListener("pagehide", () => { leaving = true; tell(); });
  page?.addEventListener("pageshow", () => { leaving = false; tell(); });
  return {
    get lost() { return lost; },
    get shown() { return lost && !leaving; },
    report() { lost = true; tell(); },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
  };
}

/** In Node gibt es kein `window`. */
export const deviceLoss = createDeviceLoss(typeof window === "undefined" ? undefined : window);
