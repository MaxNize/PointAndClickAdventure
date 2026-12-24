// Die Schattenkarte aus Ruhekarte und Bewegtem muss dieselbe Tiefe haben wie eine ganz gezeichnete, mit WebGPU und WebGL2.
import { launch, openPage, startServer } from "../../lib/browser.mjs";

/** Größter Abstand der Tiefe (0 bis 1). Beide Wege zeichnen dieselben Dreiecke mit derselben Kamera, also genau gleich. */
const APART = 0;
/** Was in jedem Fall gezeichnet werden muss */
const STEPS = { "erstes Bild": "alles", "Kugel rollt los": "alles", "Kugel rollt": "bewegtes", "alles steht": "nichts", "Tisch weg": "alles", "Lampe woanders": "alles", "Lampe dreht weiter": "direkt", "Lampe steht": "alles", "nach dem Aufwärmen": "alles" };

export default {
  name: "schattenkarte", order: 62, browser: true,
  async run() {
    const errors = [], server = await startServer(), browser = await launch();
    try {
      const { page, errors: broken, info } = await openPage(browser, `${server.base}viewer.html?ui=0&asset=probe`, { width: 320, height: 180, timeout: 120_000 });
      if (!info) return { errors: broken };
      for (const webgl of [false, true]) {
        const name = webgl ? "WebGL2" : "WebGPU", cases = await page.evaluate(async (w) => (await import("/e2e/shadowCache.ts")).compareShadowCache(w), webgl);
        for (const { what, step, apart, stale } of cases) {
          if (step !== STEPS[what]) errors.push(`${name}, ${what}: gezeichnet wurde „${step}“ statt „${STEPS[what]}“`);
          if (!(apart <= APART)) errors.push(`${name}, ${what}: Die Karte liegt bis ${apart.toFixed(5)} neben der voll gezeichneten`);
          if (step === "bewegtes" && !(stale > 0.01)) errors.push(`${name}, ${what}: Die Gegenprobe fällt nicht auf, der Vergleich sagt nichts`);
        }
        if (cases.length !== Object.keys(STEPS).length) errors.push(`${name}: ${cases.length} Fälle statt ${Object.keys(STEPS).length}`);
      }
      errors.push(...broken);
    } finally { await browser.close(); await server.close(); }
    return { errors, info: "gleich mit WebGPU und WebGL2" };
  },
};
