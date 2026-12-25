// Arbeit in Schritten: Ein Generator gibt nach jedem Schritt seinen Namen her, damit dazwischen Bilder laufen können (roomHost.ts).
/** Alles in einem Zug, wo ein Halt niemanden stört */
export function finish<T>(steps: Generator<string, T>): T {
  for (;;) { const step = steps.next(); if (step.done) return step.value; }
}

/** Räumt auf, wenn die Schritte scheitern oder jemand sie abbricht (`return()`) */
export function* undoing<T>(steps: Generator<string, T>, undo: () => void): Generator<string, T> {
  let done = false;
  try { const made = yield* steps; done = true; return made; } finally { if (!done) undo(); }
}
