// Farbstufen in einem Ausschnitt zählen. Laufen in der Seite und in Node, deshalb jede Funktion ohne Hilfen von außen.

/**
 * `gray` ist ein Kanal (0 bis 255), zeilenweise. `run`: Median über die Zeilen aus der längsten Strecke gleicher Werte.
 * `tones`: wie viele Töne in Viertelstufen übrig bleiben, wenn man über 8 × 8 Punkte mittelt, so wie das Auge es tut.
 */
export function bands(gray, width, height) {
  const runs = [], tones = new Set();
  for (let y = 0; y < height; y++) {
    let best = 1, run = 1;
    for (let x = 1; x < width; x++) { run = gray[y * width + x] === gray[y * width + x - 1] ? run + 1 : 1; if (run > best) best = run; }
    runs.push(best);
  }
  for (let y = 0; y + 8 <= height; y += 8) for (let x = 0; x + 8 <= width; x += 8) {
    let sum = 0;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) sum += gray[(y + j) * width + x + i];
    tones.add(Math.round(sum / 16));
  }
  return { run: runs.sort((a, b) => a - b)[runs.length >> 1], tones: tones.size };
}

/** Sucht den Ausschnitt mit den breitesten Stufen: dunkel, mit Verlauf, möglichst viele gleiche Nachbarn. Helligkeit und harte Kanten kosten Punkte, reines Schwarz zählt nicht. */
export function findGradient(gray, width, height, [w, h]) {
  let best = { score: -9, x: 0, y: 0 };
  for (let y = 0; y + h <= height; y += 20) for (let x = 0; x + w <= width; x += 20) {
    const seen = new Uint32Array(256);
    let same = 0, n = 0;
    for (let j = 0; j < h; j += 5) for (let i = 0; i + 1 < w; i += 3) {
      const at = (y + j) * width + x + i, v = gray[at];
      seen[v]++; n++;
      if (v >= 4 && v === gray[at + 1]) same++;
    }
    const share = (part) => { let sum = 0, v = 0; while ((sum += seen[v]) < n * part) v++; return v; };
    const low = share(0.05), range = share(0.95) - low, score = low >= 2 && range >= 4 ? same / n - Math.max(0, range - 12) * 0.02 - Math.max(0, low - 40) * 0.01 : -9;
    if (score > best.score) best = { score, x, y };
  }
  return best;
}
