// Arbeit in Schritten: Ein Generator gibt nach jedem Schritt seinen Namen her, damit dazwischen Bilder laufen können (roomHost.ts).
/** Alles in einem Zug, wo ein Halt niemanden stört */
export function finish<T>(steps: Generator<string, T>): T {
  for (;;) { const step = steps.next(); if (step.done) return step.value; }
}

/** Eine lange Rechnung über `count` Zeilen oder Stücke, mit einer Pause nach je `many` */
export function* portions(name: string, count: number, many: number, each: (i: number) => void): Generator<string, void> {
  for (let i = 0; i < count; i++) { each(i); if ((i + 1) % many === 0) yield name; }
}

/** Räumt auf, wenn die Schritte scheitern oder jemand sie abbricht (`return()`) */
export function* undoing<T>(steps: Generator<string, T>, undo: () => void): Generator<string, T> {
  let done = false;
  try { const made = yield* steps; done = true; return made; } finally { if (!done) undo(); }
}

/** Schreibt mit, wie lange ein Stück das Bild aufhält, für die Entwicklerwerkzeuge des Browsers und e2e/bedarf.mjs */
export function timed<T>(name: string, run: () => T): T {
  const start = performance.now();
  try { return run(); } finally { performance.measure(`raum ${name}`, { start }); }
}
