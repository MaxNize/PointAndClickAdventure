// Stimmt die Farbtabelle, mit der das Licht abprallt (tools/licht/albedo.json), noch mit den Rezepten überein? Misst jedes
// Material neu und noch einmal mit viermal so feinen Bildpunkten. Beides muss gleich hell sein: Sind die Verkleinerungsstufen
// des Rauschens leer, liest das grobe Bild dort 0 und wird zu dunkel, die Tabelle wäre dann genauso falsch wie die Messung.
import fs from "node:fs";
import { launch, openPage, startServer } from "../../lib/browser.mjs";
import { colorErrors } from "../../licht/compareAlbedo.mjs";

export default {
  name: "farbtabelle", order: 46, browser: true,
  async run() {
    const table = JSON.parse(fs.readFileSync(new URL("../../licht/albedo.json", import.meta.url), "utf8")), server = await startServer(), browser = await launch();
    try {
      const { page, errors: broken, info } = await openPage(browser, `${server.base}viewer.html?ui=0&asset=probe`, { width: 320, height: 180, timeout: 120_000 });
      if (!info) return { errors: broken };
      const [coarse, fine] = await page.evaluate(async () => { const { measureAlbedo } = await import("/tools/licht/measureAlbedoPage.ts"); return [await measureAlbedo(), await measureAlbedo(512)]; });
      const { errors, apart } = colorErrors(table, coarse, fine);
      return { errors: [...errors, ...broken], info: `${Object.keys(coarse).length} Materialien, Tabelle höchstens ${(100 * apart.table).toFixed(1)} %, fein gegen grob höchstens ${(100 * apart.scale).toFixed(1)} % daneben` };
    } finally { await browser.close(); await server.close(); }
  },
};
