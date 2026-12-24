// Pegel der fertigen Mischung je Raum, gemessen im OfflineAudioContext des Browsers (klang.html). Mit normaler Lautstärke
// darf die Begrenzung nicht eingreifen, mit voller darf nichts übersteuern.
import { launch, startServer } from "../../lib/browser.mjs";

export default {
  name: "klang", order: 70, browser: true,
  async run() {
    const server = await startServer(), errors = [];
    let browser;
    try {
      browser = await launch();
      const page = await browser.newPage();
      page.on("pageerror", (e) => errors.push(`Ausnahme: ${e.stack ?? e}`));
      page.on("console", (m) => { if (m.type() === "error") errors.push(`Konsole: ${m.text()}`); });
      await page.goto(`${server.base}klang.html?messen`);
      await page.waitForFunction(() => window.__klang, undefined, { timeout: 30_000 });
      const levels = await page.evaluate(() => window.__klang.levels());
      if (!levels.length) errors.push("kein Raum mit Klängen gefunden");
      for (const { room, volume, peak, rms, limited } of levels) {
        if (volume < 1 && limited > 0) errors.push(`${room}: bei Lautstärke ${volume} übersteuert, Spitze ${peak.toFixed(2)}, erlaubt 0,70. „gain“ in world3d/${room}/sounds.json senken`);
        if (peak > 0.98) errors.push(`${room}: bei voller Lautstärke Spitze ${peak.toFixed(2)}, erlaubt 0,98`);
        if (rms < 0.003) errors.push(`${room}: fast stumm, Mittelwert ${rms.toFixed(4)}`);
      }
      return { errors, info: levels.map((l) => `${l.room} ${Math.round(l.volume * 100)} %: Spitze ${l.peak.toFixed(2)}, Mittel ${(20 * Math.log10(l.rms)).toFixed(0)} dB`).join("; ") };
    } finally { await browser?.close(); await server.close(); }
  },
};
