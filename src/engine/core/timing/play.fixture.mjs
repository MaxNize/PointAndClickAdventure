// Hilfen für die Tests der Zeitspiele: Bilder in verschiedener Folge und ein fester Zufall, damit jeder Lauf derselbe ist.

/** Zufallszahlen von 0 bis unter 1 aus einer Saat (Park und Miller) */
export function randomFrom(seed) {
  let x = seed * 7919 + 1;
  return () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
}

/** Bildabstände in ms: ruhig, zäh und schwankend von 4 bis 240 */
export const FRAMES = {
  "125 Bilder/s": () => 8,
  "30 Bilder/s": () => 33,
  "20 Bilder/s": () => 50,
  "5 Bilder/s": () => 200,
  schwankend: (random) => 4 + 236 * random() ** 3,
};

/**
 * Lässt Bilder bis `endMs` laufen und reicht jede Eingabe mit ihrer eigenen Zeit weiter: vor dem Bild, in das sie fällt, wie im
 * Spiel. `lateMs`: Sie kommt erst an, wenn so viel Zeit schon gewertet ist. Zurück kommen Urteile und Fehler.
 */
export function playFrames(judge, inputs, { frame = FRAMES["125 Bilder/s"], endMs = 60_000, lateMs = 0, seed = 1 } = {}) {
  const random = randomFrom(seed), todo = [...inputs], verdicts = [];
  let now = 0, faults = 0;
  while (now < endMs && !judge.done) {
    now = Math.min(endMs, now + frame(random));
    while (todo.length && todo[0].at + lateMs <= now) verdicts.push(todo.shift().send(judge));
    faults += judge.pass(now);
  }
  return { verdicts, faults: faults + verdicts.filter((v) => v === "miss").length, done: judge.done };
}
