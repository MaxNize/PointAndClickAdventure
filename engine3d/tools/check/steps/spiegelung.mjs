// Aufnahmen für Spiegelungen (src/render/capture.ts) müssen die Programme des Hauptpasses benutzen und dasselbe zeigen wie der Weg
// von three. Dazu der Ort: Eine Kugel irgendwo im Raum spiegelt das Richtige (e2e/roomMirror.ts). Baut die Aufnahme eigene, verlängert jedes Material das Laden zweimal. Im Browser, mit WebGPU und WebGL2, Hoch und Mittel.
import { launch, openPage, startServer } from "../../lib/browser.mjs";

/** Neue Programme der ersten Aufnahme: die Kopie in den Würfel. Jede weitere baut nichts. */
const FIRST = 1;
/** Median je Seite, Stufen von 255 */
const APART = 2;
/** Mittel über die Kugel, Stufen von 255: höchstens so weit neben einer Aufnahme an ihrem Ort, ohne Kastenkorrektur mindestens so weit */
const PLACE = 3, FLAT = 12;
/** Gemalte Flammen: höchstens so viele Bildpunkte neben einer leuchtenden Kugel, verdeckt höchstens so hell */
const GLOW = 1.5, HIDDEN = 0.1;

/** Nur die Meldungen, deren Bedingung zutrifft */
const failed = (...checks) => checks.flatMap(([bad, text]) => (bad ? [text] : []));
const nameOf = (webgl) => (webgl ? "WebGL2" : "WebGPU");

async function checkPrograms(page, webgl, quality) {
  const name = `${nameOf(webgl)}, ${quality}`, { first, again, faces, mirrored, empty } = await page.evaluate(async ([w, q]) => (await import("/e2e/capture.ts")).checkCapture(w, q), [webgl, quality]), least = Math.min(...mirrored);
  const errors = failed(
    [first > FIRST, `${name}: Die erste Aufnahme baut ${first} Programme statt höchstens ${FIRST}. Ziele oder mrt-Knoten weichen vom Hauptpass ab`],
    [again, `${name}: Eine weitere Aufnahme baut ${again} Programme`],
    ...faces.map((f, i) => [!(f <= APART), `${name}: Seite ${i} liegt ${f.toFixed(1)} Stufen neben der Aufnahme von three`]),
    [!(least > APART), `${name}: Eine gespiegelte Seite fällt nicht auf (${least.toFixed(1)} Stufen), der Vergleich sagt nichts`],
    [empty, `${name}: Die leere Spiegelung ist nicht schwarz (${empty.toFixed(1)})`],
  );
  return { errors, note: `${name}: ${first} und ${again} Programme, Seiten höchstens ${Math.max(...faces).toFixed(2)}, gespiegelt mindestens ${least.toFixed(1)}` };
}

async function checkPlace(page, webgl) {
  const name = nameOf(webgl), { apart, flat, programs } = await page.evaluate(async (w) => (await import("/e2e/roomMirror.ts")).checkMirror(w), webgl), least = Math.min(...flat);
  const errors = failed(
    ...apart.map((a, i) => [!(a <= PLACE), `${name}: Die Kugel an Ort ${i + 1} spiegelt den Raum an der falschen Stelle (${a.toFixed(1)} Stufen daneben)`]),
    [!(least >= FLAT), `${name}: Ohne Kastenkorrektur fällt nichts auf (${least.toFixed(1)} Stufen), der Vergleich sagt nichts`],
    [programs, `${name}: Eine andere Aufnahme baut ${programs} Programme`],
  );
  return { errors, note: `${name}: Kugel ${apart.map((a) => a.toFixed(1)).join(", ")}, ohne Kasten ${flat.map((a) => a.toFixed(1)).join(", ")}` };
}

async function checkGlow(page, webgl) {
  const name = nameOf(webgl), { apart, hidden, programs } = await page.evaluate(async (w) => (await import("/e2e/captureGlow.ts")).checkGlow(w), webgl);
  const errors = failed(
    ...apart.map((a, i) => [!(a <= GLOW), `${name}: Die Flamme auf Seite ${i} sitzt ${a.toFixed(1)} Bildpunkte neben ihrem Ort`]),
    [!(hidden <= HIDDEN), `${name}: Eine verdeckte Flamme scheint durch (${hidden.toFixed(2)})`],
    [programs, `${name}: Eine weitere Aufnahme mit Flammen baut ${programs} Programme`],
  );
  return { errors, note: `${name}: Flammen höchstens ${Math.max(...apart).toFixed(2)} Bildpunkte daneben, verdeckt ${hidden.toFixed(3)}` };
}

export default {
  name: "spiegelung", order: 62, browser: true,
  async run() {
    const errors = [], notes = [], server = await startServer(), browser = await launch();
    try {
      const { page, errors: broken, info } = await openPage(browser, `${server.base}viewer.html?ui=0&asset=probe`, { width: 320, height: 180, timeout: 120_000 });
      if (!info) return { errors: broken };
      const WAYS = [false, true], runs = [...WAYS.flatMap((webgl) => ["hoch", "niedrig"].map((quality) => () => checkPrograms(page, webgl, quality))), ...WAYS.map((webgl) => () => checkPlace(page, webgl)), ...WAYS.map((webgl) => () => checkGlow(page, webgl))];
      for (const run of runs) { const { errors: wrong, note } = await run(); errors.push(...wrong); notes.push(note); }
      errors.push(...broken);
    } finally { await browser.close(); await server.close(); }
    return { errors, info: notes.join(" · ") };
  },
};
