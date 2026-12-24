// Misst je Material, wie viele Bildpunkte ein Punkt seines feinsten sichtbaren Musters füllt, von nah bis fern, und schreibt muster.json: `npm run schaerfe -- messen`.
import fs from "node:fs";
import { launch, openPage, startServer } from "../lib/browser.mjs";
import { patternKey, TABLE } from "./key.mjs";
import { finestPoint } from "./pattern.ts";

export async function measure() {
  const key = patternKey(), server = await startServer(), browser = await launch();
  try {
    const { page, errors, info } = await openPage(browser, `${server.base}viewer.html?ui=0&asset=probe`, { width: 640, height: 360, timeout: 240_000 });
    if (!info) throw new Error(errors.join("\n"));
    const raw = await page.evaluate(async () => (await import("/tools/schaerfe/patternsPage.ts")).measurePatterns());
    if (errors.length) throw new Error(errors.join("\n"));
    const table = Object.fromEntries(Object.entries(raw).map(([name, c]) => [name, c.map(({ x, y }) => { const both = [finestPoint(x), finestPoint(y)].filter(Boolean); return both.length ? Math.min(...both) : 0; })]));
    fs.writeFileSync(TABLE, `{\n  "key": ${JSON.stringify(key)},\n  "points": {\n${Object.entries(table).map(([name, v]) => `    ${JSON.stringify(name)}: ${JSON.stringify(v)}`).join(",\n")}\n  }\n}\n`);
    return table;
  } finally { await browser.close(); await server.close(); }
}
