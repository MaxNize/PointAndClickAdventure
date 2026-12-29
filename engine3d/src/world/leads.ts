// Führen und Springen einer Phase (FA-E-63): Ein Zeitspiel gibt die Umdrehungen einer Phase vor, damit Bild, Klang und Wertung
// dieselbe Uhr haben. Ohne Führung läuft sie frei. Innerer Haken der Engine, im Vertrag der Räume kommt er nicht vor.

/** Steht je Bild neu fest. Eine andere `epoch` heißt: Die Phase ist gesprungen, dazwischen hat nichts geschlagen. */
export type PhaseLead = { readonly turns: number; readonly epoch: number };
type Led = { ask: () => PhaseLead; now: number; epoch: number };

/** `free`: Umdrehungen ohne Führung zum Zeitpunkt `t` */
export function createLeads(free: (phase: string, t: number) => number) {
  const leads = new Map<string, Led>(), epochs = new Map<string, number>();
  /** So viel weiter als ihr Schwungrad ist eine Phase nach dem Ende ihrer Führung. Sonst liefe sie dort zurück. */
  const ahead = new Map<string, number>();
  const turns = (phase: string, t: number) => leads.get(phase)?.now ?? free(phase, t) + (ahead.get(phase) ?? 0);
  const jump = (phase: string) => epochs.set(phase, epochOf(phase) + 1);
  const epochOf = (phase: string) => epochs.get(phase) ?? 0;
  const lead = (phase: string, ask: () => PhaseLead, before: number) => {
    const { turns: first, epoch } = ask();
    if (first - before > 1e-6) jump(phase);
    leads.set(phase, { ask, now: Math.max(before, first), epoch });
  };
  return {
    turns, epoch: epochOf,
    /** Führt eine Phase ab sofort. Ohne `ask` läuft sie von ihrem Stand aus frei weiter. */
    steer(phase: string, t: number, ask?: () => PhaseLead) {
      const before = turns(phase, t);
      if (ask) { lead(phase, ask, before); return; }
      leads.delete(phase);
      ahead.set(phase, before - free(phase, t));
    },
    /** Einmal je Bild: So sehen alle, die in diesem Bild fragen, denselben Stand. Zurück läuft er nie. */
    refresh() {
      for (const [phase, led] of leads) {
        const { turns: next, epoch } = led.ask();
        if (epoch !== led.epoch) jump(phase);
        led.now = Math.max(led.now, next); led.epoch = epoch;
      }
    },
  };
}
