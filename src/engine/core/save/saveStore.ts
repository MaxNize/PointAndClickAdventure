// Port `SaveStore` (Engine-Konzept: Schichten, FA-E-21). Hält genau einen Spielstand als JSON-Text. Serialisieren und
// Prüfen macht der Kern, der Speicher legt den Text nur ab. Im Browser steckt localStorage dahinter
// (src/engine/adapters/localStorageSave.ts), in Tests und ohne Angabe ein Speicher im Arbeitsspeicher.

export type SaveStore = {
  /** Der zuletzt geschriebene Spielstand, `undefined`, wenn es keinen gibt. Darf werfen, wenn der Speicher nicht lesbar ist. */
  read(): string | undefined;
  /** Ersetzt den Spielstand. Darf werfen, z. B. wenn der Speicher voll oder gesperrt ist. */
  write(text: string): void;
};

/** Speicher im Arbeitsspeicher, z. B. für Tests ohne Browser. Lebt so lange wie das Objekt. */
export function memorySaveStore(initial?: string): SaveStore {
  let text = initial;
  return {
    read: () => text,
    write: (next) => {
      text = next;
    },
  };
}
