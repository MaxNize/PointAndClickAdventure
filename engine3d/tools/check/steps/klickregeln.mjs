// Klickregeln der 3D-Oberfläche gegen das Original der Engine, im Browser ohne Grafik (e2e/rules.tsx).
import { launch, startServer } from "../../lib/browser.mjs";

export default {
  name: "klickregeln", order: 60, browser: true,
  async run() {
    const server = await startServer(), errors = [];
    let browser;
    try {
      browser = await launch();
      const page = await browser.newPage({ viewport: { width: 960, height: 1080 } });
      page.on("pageerror", (e) => errors.push(`Ausnahme: ${e.stack ?? e}`));
      page.on("console", (m) => { if (m.type() === "error") errors.push(`Konsole: ${m.text()}`); });
      await page.goto(`${server.base}e2e/rules.html`);
      await page.waitForFunction(() => window.__regeln, undefined, { timeout: 30_000 }).catch(() => { throw new Error(["Seite wurde nicht fertig", ...errors].join("\n")); });
      const { cases, steps, problems } = await page.evaluate(() => window.__regeln);
      return { errors: [...errors, ...problems], info: `${cases} Lagen, ${steps} Schritte wie im Original` };
    } finally { await browser?.close(); await server.close(); }
  },
};
