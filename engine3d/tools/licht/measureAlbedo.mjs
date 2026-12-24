// Misst die mittlere Farbe und den Metallanteil jedes Materials und schreibt albedo.json: `node tools/licht/measureAlbedo.mjs`.
import fs from "node:fs";
import { launch, openPage, startServer } from "../lib/browser.mjs";

const server = await startServer(), browser = await launch();
try {
  const { page, errors, info } = await openPage(browser, `${server.base}viewer.html?ui=0&asset=probe`, { width: 640, height: 360 });
  if (!info) throw new Error(errors.join("\n"));
  const table = await page.evaluate(async () => {
    const { measureAlbedo } = await import("/tools/licht/measureAlbedoPage.ts");
    return measureAlbedo();
  });
  if (errors.length) throw new Error(errors.join("\n"));
  fs.writeFileSync(new URL("albedo.json", import.meta.url), `{\n${Object.entries(table).map(([name, v]) => `  ${JSON.stringify(name)}: ${JSON.stringify(v)}`).join(",\n")}\n}\n`);
  console.log(`${Object.keys(table).length} Materialien gemessen`);
} finally { await browser.close(); await server.close(); }
