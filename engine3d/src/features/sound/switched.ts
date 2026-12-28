// Geräusche, die ein Drive anschaltet: einmal, sobald er angeht, oder erst, wenn er so lange an ist, wie der Baustein mit `after` sagt.
// Gezählt wird die Zeit des Raums. Steht das Spiel im Menü, wartet das Geräusch mit der Bewegung, zu der es gehört.

/** Merkt sich je Schlüssel, seit wann er an ist. `heard`: hat geklungen oder war schon an, als man kam. */
export function createSwitches() {
  const since = new Map<string, number | "heard" | "off">();
  /** Erklingt es in diesem Bild? `fresh`: Der Raum wurde gerade betreten oder geladen, was jetzt an ist, hat nicht gerade geschaltet. */
  return (key: string, on: boolean, time: number, { after = 0, fresh = false } = {}): boolean => {
    const before = since.get(key);
    if (!on) { since.set(key, "off"); return false; }
    if (fresh || before === undefined || before === "heard") { since.set(key, "heard"); return false; }
    const start = before === "off" ? time : before, due = time - start >= after;
    since.set(key, due ? "heard" : start);
    return due;
  };
}
