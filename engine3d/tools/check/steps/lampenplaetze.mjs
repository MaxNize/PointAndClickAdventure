// Feste Lampenplätze müssen dasselbe Bild geben wie die Lampen, für die sie stehen: Sonne und Kegel auf demselben Platz, dazu
// die zweite Lampe mit Schatten. Je Raum eine kleine Bühne im Browser, mit WebGPU und WebGL2.
import { launch, openPage, startServer } from "../../lib/browser.mjs";

/** Stufen von 255 je Farbwert */
const APART = 1;

export default {
  name: "lampenplätze", order: 61, browser: true,
  async run() {
    const errors = [], notes = [], server = await startServer(), browser = await launch();
    try {
      const { page, errors: broken, info } = await openPage(browser, `${server.base}viewer.html?ui=0&asset=probe`, { width: 320, height: 180, timeout: 120_000 });
      if (!info) return { errors: broken };
      for (const webgl of [false, true]) {
        const name = webgl ? "WebGL2" : "WebGPU", rooms = await page.evaluate(async (w) => (await import("/e2e/slots.ts")).compareSlots(w), webgl), near = rooms.filter((r) => r.near !== undefined);
        for (const { room, most, second, near: close } of rooms) {
          if (!(most <= APART)) errors.push(`${name}, ${room}: Das Bild der festen Plätze liegt ${most.toFixed(2)} Stufen neben dem der Lampen`);
          if (!(second > 20)) errors.push(`${name}, ${room}: Die zweite Lampe ändert nur ${second.toFixed(1)} Stufen, der Vergleich sagt nichts über ihren Platz`);
          if (close !== undefined && !(close > APART)) errors.push(`${name}, ${room}: Die Gegenprobe mit der Sonne auf 50 m fällt nicht auf (${close.toFixed(2)} Stufen)`);
        }
        if (!near.length) errors.push(`${name}: Kein Raum hat eine Sonne, die Gegenprobe fehlt`);
        notes.push(`${name}: höchstens ${Math.max(...rooms.map((r) => r.most)).toFixed(2)} Stufen, Gegenprobe ${Math.max(...near.map((r) => r.near)).toFixed(1)}`);
      }
      errors.push(...broken);
    } finally { await browser.close(); await server.close(); }
    return { errors, info: notes.join(", ") };
  },
};
