// Zeichnet im Browser eine Fläche mit gebackenem Licht und liest den Bildpunkt: Kommt der Wert an, genau einmal, ohne
// Verdeckung der Vertexfarbe und ohne Grundlicht? Mit WebGPU und WebGL2.
import { launch, openPage, startServer } from "../../lib/browser.mjs";

const ALBEDO = 0.5;
/** Glanzschicht: Was sie spiegelt, zieht three vom zerstreuten Licht ab, bei rauem Nichtmetall 1,5 %. */
const LAYER = 0.985, TOLERANCE = 0.015;
/** Schimmer des Grundlichts auf rauen Flächen. Er bleibt, gebacken ist nur das zerstreute Licht. */
const SHEEN = 0.005;

export default {
  name: "gebackenes-licht", order: 60, browser: true,
  async run() {
    const errors = [], server = await startServer(), browser = await launch();
    try {
      const { page, errors: broken, info } = await openPage(browser, `${server.base}viewer.html?ui=0&asset=probe`, { width: 320, height: 180, timeout: 120_000 });
      if (!info) return { errors: broken };
      for (const webgl of [false, true]) {
        const got = await page.evaluate(async (w) => (await import("/e2e/baked.ts")).measureBaked(w), webgl), name = webgl ? "WebGL2" : "WebGPU";
        // Halbes Gewicht abgezogen: Übrig bleibt die Hälfte des gebackenen Lichts, ohne den Schimmer.
        [3, 2, 1].forEach((light, i) => {
          const e = (light * ALBEDO * LAYER) / Math.PI, seen = 2 * (got.baked[i] - got.half[i]), rest = got.baked[i] - seen;
          if (!(Math.abs(seen - e) <= e * TOLERANCE)) errors.push(`${name}, Kanal ${"RGB"[i]}: gebackenes Licht zeigt ${seen.toFixed(4)} statt ${e.toFixed(4)}`);
          if (!(Math.abs(rest) <= SHEEN)) errors.push(`${name}, Kanal ${"RGB"[i]}: ${rest.toFixed(4)} Licht ohne Herkunft, das Grundlicht zählt doppelt`);
        });
        if (got.plain.some((v, i) => Math.abs(v - got.standard[i]) > 0.002)) errors.push(`${name}: Objekt ohne Eintrag weicht vom Licht in Echtzeit ab, ${got.plain} statt ${got.standard}`);
        const mix = await page.evaluate(async (w) => (await import("/e2e/baked.ts")).measureMix(w), webgl);
        if (!(mix.wrong <= 0.004 && mix.next <= 0.004)) errors.push(`${name}: Der Mischer zählt eine Schicht falsch, Farbanteile ${mix.wrong.toFixed(4)} daneben, beim zweiten Raum ${mix.next.toFixed(4)}`);
        if (mix.programs !== 1) errors.push(`${name}: ${mix.programs} Mischprogramme, es genügt eins`);
        if (!(got.standard[0] > 0.05)) errors.push(`${name}: Das Vergleichslicht fehlt`);
      }
      errors.push(...broken);
    } finally { await browser.close(); await server.close(); }
    return { errors, info: "WebGPU und WebGL2" };
  },
};
