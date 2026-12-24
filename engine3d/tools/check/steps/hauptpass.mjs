// Was der Hauptpass überspringt oder früher rechnet, darf das Bild nicht ändern. Vergleicht kleine Szenen im Browser mit dem
// Weg, wie three ihn vorgibt, mit WebGPU und WebGL2. Das ganze Spiel vergleicht `node tools/bench/hauptpass.mjs pruefen`.
import { launch, openPage, startServer } from "../../lib/browser.mjs";

/** Bildpunkte. Zwei Rechenwege runden verschieden, ab hier wäre es im Verlauf der Kantenglättung zu sehen. */
const APART = 0.02;
/** Mit WebGPU sind die Bilder gleich. Mit WebGL2 fasst der Übersetzer Rechnungen anders zusammen: Einzelne Werte runden in die
 *  Nachbarstufe der halben Genauigkeit (7 von 147.456 gezählt). Mehr als eine Stufe darf es nie sein. */
const ROUNDED = 0.001;

export default {
  name: "hauptpass", order: 60, browser: true,
  async run() {
    const errors = [], notes = [], server = await startServer(), browser = await launch();
    try {
      const { page, errors: broken, info } = await openPage(browser, `${server.base}viewer.html?ui=0&asset=probe`, { width: 320, height: 180, timeout: 120_000 });
      if (!info) return { errors: broken };
      for (const webgl of [false, true]) {
        const name = webgl ? "WebGL2" : "WebGPU";
        const { apart, largest } = await page.evaluate(async (w) => (await import("/e2e/velocity.ts")).compareVelocity(w), webgl);
        if (!(apart <= APART)) errors.push(`${name}: Bewegung je Ecke liegt ${apart.toFixed(3)} Bildpunkte neben der je Bildpunkt`);
        if (!(largest > 5)) errors.push(`${name}: In der Prüfszene bewegt sich nichts (${largest.toFixed(2)} Bildpunkte), der Vergleich sagt nichts`);
        const lamps = await page.evaluate(async (w) => (await import("/e2e/lamps.ts")).compareLamps(w), webgl), percent = (v) => `${(100 * v).toFixed(2)} %`;
        for (const [when, a] of [["", lamps.dark], [", wenn der Blitz brennt", lamps.flash], [" an dunklen Figuren mit einer Lampe im Rücken", lamps.figures]]) if (webgl ? a.steps > 1 || a.share > ROUNDED : a.count) errors.push(`${name}: Lampen überspringen ändert ${a.count} Farbwerte um bis zu ${a.steps} Stufen${when}`);
        if (!lamps.shadowReads[0] || lamps.shadowReads[0] !== lamps.shadowReads[1]) errors.push(`${name}: Dunkle Figuren lesen Schatten ${lamps.shadowReads.join(" und mit Überspringen ")} Mal. Was die Lichtfarbe braucht, gehört in den Zweig (src/materials/skipLamps.ts)`);
        if (!(lamps.lightens.share > 0.3)) errors.push(`${name}: Der Blitz erhellt nur ${percent(lamps.lightens.share)} der Prüfszene`);
        if (!(lamps.wrong.share > 0.01)) errors.push(`${name}: Die Gegenprobe überspringt zu viel und fällt nicht auf`);
        if (!(lamps.facing.share > 0.01)) errors.push(`${name}: Dunkle Figuren ohne Lampen im Rücken sehen gleich aus, die Prüfszene sagt über ihre Lichtkante nichts`);
        if (!(lamps.naive.share > 0.01)) errors.push(`${name}: Die Falle mit den Summen (src/materials/skipLamps.ts) fällt nicht mehr auf. Hat three sie behoben, können Vorkehrung und Gegenprobe weg`);
        notes.push(`${name}: Bewegung ${apart.toExponential(0)} von ${largest.toFixed(0)} Bildpunkten, Lampen ${lamps.dark.count}, ${lamps.flash.count} und an dunklen Figuren ${lamps.figures.count} Farbwerte anders, Gegenproben ${percent(lamps.wrong.share)} und ${percent(lamps.facing.share)}`);
      }
      errors.push(...broken);
    } finally { await browser.close(); await server.close(); }
    return { errors, info: notes.join(", ") };
  },
};
