// Wann entsteht ein Teilchen? Reine Rechnung über der Zeit, unabhängig von der Bildrate. Zeiten in Sekunden der Szene.

/** Alle Zeitpunkte k / rate in (from, to]. */
export function birthTimes(rate: number, from: number, to: number): number[] {
  if (rate <= 0 || to <= from) return [];
  const out: number[] = [];
  for (let k = Math.floor(from * rate) + 1; k / rate <= to; k++) out.push(k / rate);
  return out;
}

/**
 * Zeitpunkte in (from, to], zu denen eine Phase die Stelle `at` erreicht. `before` und `now` sind ihre Umdrehungen an
 * den Rändern. Gleiche Zählung wie `phaseHit` in drives.ts, dazu der genaue Augenblick innerhalb des Bildes.
 */
export function crossings(before: number, now: number, at: number, from: number, to: number): number[] {
  const out: number[] = [];
  for (let n = Math.floor(before - at) + 1; n <= Math.floor(now - at); n++) out.push(from + ((n + at - before) / (now - before)) * (to - from));
  return out;
}

/** Wiederholbarer Zufall 0 bis 1 (mulberry32), damit zwei Aufnahmen derselben Zeit gleich aussehen. */
export function createRandom(seed: number): () => number {
  let a = Math.floor(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
