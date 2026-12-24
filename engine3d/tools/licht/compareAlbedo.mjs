// Vergleicht die Farbtabelle mit einer frischen Messung, für den Prüfschritt „farbtabelle“.

/** So weit darf die Tabelle neben der Messung liegen, als Anteil der Helligkeit. Mehr heißt: Rezept geändert, nicht neu gemessen. */
export const TABLE_APART = 0.03;
/** Vier Bildpunktgrößen zeigen andere Einzelheiten, im Mittel aber dieselbe Farbe. Leere Verkleinerungsstufen machten 14 bis 43 % aus. */
export const SCALE_APART = 0.06;

/** @typedef {Record<string, { color: number[]; metal: number }>} Table */
const bright = (/** @type {number[]} */ [r, g, b]) => r * 0.2126 + g * 0.7152 + b * 0.0722;
const gap = (a, b) => { const p = bright(a.color), q = bright(b.color); return Math.max(Math.abs(p - q) / Math.max(q, 1e-3), Math.abs(a.metal - b.metal)); };

/** @param {Table} table @param {Table} coarse @param {Table} fine @returns {{ errors: string[]; apart: { table: number; scale: number } }} */
export function colorErrors(table, coarse, fine) {
  const errors = [], apart = { table: 0, scale: 0 }, percent = (v) => `${(100 * v).toFixed(0)} %`;
  for (const [name, now] of Object.entries(coarse)) {
    const old = table[name], scale = gap(now, fine[name]);
    apart.scale = Math.max(apart.scale, scale);
    if (scale > SCALE_APART) errors.push(`Material „${name}“ ist aus der Ferne ${percent(scale)} anders hell als nah. Fehlt der Messung prepareNoise? (tools/licht/measureAlbedoPage.ts)`);
    if (!old) { errors.push(`Material „${name}“ fehlt in albedo.json. Neu messen: node tools/licht/measureAlbedo.mjs, danach npm run licht`); continue; }
    const off = gap(old, now);
    apart.table = Math.max(apart.table, off);
    if (off > TABLE_APART) errors.push(`Material „${name}“ liegt ${percent(off)} neben albedo.json. Neu messen: node tools/licht/measureAlbedo.mjs, danach npm run licht`);
  }
  return { errors, apart };
}
