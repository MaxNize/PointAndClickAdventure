// Satz, dessen Sprechblase ein kurzer Druck ausgeblendet hat (sequence.ts). Im Kern läuft er weiter, die Sequenz behält ihr Tempo.
import type { SpeechLine } from "@engine/core/speech/speech.ts";

/** Es zählt der Satz selbst, nicht sein Text: Jeder Satz ist im Kern ein eigenes Objekt, ein gleichlautender nächster erscheint wieder. */
export type Dismissed = { hide(line: SpeechLine): void; has(line: SpeechLine): boolean; onChange(listener: () => void): () => void };

export function createDismissed(): Dismissed {
  const lines = new WeakSet<SpeechLine>(), listeners = new Set<() => void>();
  return {
    hide(line) { lines.add(line); for (const listener of [...listeners]) listener(); },
    has: (line) => lines.has(line),
    onChange(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
  };
}
