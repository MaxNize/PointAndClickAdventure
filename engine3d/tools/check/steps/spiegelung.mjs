// Aufnahmen für Spiegelungen (src/render/capture.ts) müssen die Programme des Hauptpasses benutzen und dasselbe zeigen wie der Weg
// von three. Baut die Aufnahme eigene, verlängert jedes Material das Laden zweimal. Im Browser, mit WebGPU und WebGL2, Hoch und Mittel.
import { launch, openPage, startServer } from "../../lib/browser.mjs";

/** Neue Programme der ersten Aufnahme: die Kopie in den Würfel. Jede weitere baut nichts. */
const FIRST = 1;
/** Median je Seite, Stufen von 255 */
const APART = 2;

export default {
  name: "spiegelung", order: 62, browser: true,
  async run() {
    const errors = [], notes = [], server = await startServer(), browser = await launch();
    try {
      const { page, errors: broken, info } = await openPage(browser, `${server.base}viewer.html?ui=0&asset=probe`, { width: 320, height: 180, timeout: 120_000 });
      if (!info) return { errors: broken };
      for (const webgl of [false, true]) for (const quality of ["hoch", "mittel"]) {
        const name = `${webgl ? "WebGL2" : "WebGPU"}, ${quality}`, { first, again, faces, mirrored, empty } = await page.evaluate(async ([w, q]) => (await import("/e2e/capture.ts")).checkCapture(w, q), [webgl, quality]);
        if (first > FIRST) errors.push(`${name}: Die erste Aufnahme baut ${first} Programme statt höchstens ${FIRST}. Ziele oder mrt-Knoten weichen vom Hauptpass ab`);
        if (again) errors.push(`${name}: Eine weitere Aufnahme baut ${again} Programme`);
        faces.forEach((f, i) => { if (!(f <= APART)) errors.push(`${name}: Seite ${i} liegt ${f.toFixed(1)} Stufen neben der Aufnahme von three`); });
        if (!(Math.min(...mirrored) > APART)) errors.push(`${name}: Eine gespiegelte Seite fällt nicht auf (${Math.min(...mirrored).toFixed(1)} Stufen), der Vergleich sagt nichts`);
        if (empty) errors.push(`${name}: Die leere Spiegelung ist nicht schwarz (${empty.toFixed(1)})`);
        notes.push(`${name}: ${first} und ${again} Programme, Seiten höchstens ${Math.max(...faces).toFixed(2)}, gespiegelt mindestens ${Math.min(...mirrored).toFixed(1)}`);
      }
      errors.push(...broken);
    } finally { await browser.close(); await server.close(); }
    return { errors, info: notes.join(" · ") };
  },
};
