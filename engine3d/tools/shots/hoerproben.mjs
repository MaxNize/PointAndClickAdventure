// Schreibt die Aufnahmen aus src/features/sound/page/takes.ts als WAV: `node tools/shots/hoerproben.mjs <ordner> [spiel] [name …]`.
// Meldet je Datei Mittelwert und Spitze in dB. Braucht einen Browser, aber keine Grafikkarte.
import fs from "node:fs";
import path from "node:path";

const [dir, game = "hauptspiel", ...only] = process.argv.slice(2);
if (!dir) { console.error("FEHLER Ordner fehlt: node tools/shots/hoerproben.mjs <ordner> [spiel] [name …]"); process.exit(1); }
process.env.GAME = game; // vor allem, was die Pfade des Spiels kennt
const { launch, startServer } = await import("../lib/browser.mjs"), { writeWav } = await import("./ton.mjs");

const db = (x) => (20 * Math.log10(Math.max(1e-6, x))).toFixed(1).replace(".", ",");
const server = await startServer(), browser = await launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => { console.error(`FEHLER ${e.message}`); process.exitCode = 1; });
  await page.goto(`${server.base}klang.html?messen`);
  await page.waitForFunction(() => window.__klang, undefined, { timeout: 60_000 });
  fs.mkdirSync(dir, { recursive: true });
  for (const name of (await page.evaluate(() => window.__klang.takes)).filter((n) => !only.length || only.includes(n))) {
    const { text, peak, rms } = await page.evaluate(async (file) => {
      const { channels: [l, r] } = await window.__klang.take(file), out = new Int16Array(l.length * 2);
      let peak = 0, sum = 0, text = "";
      for (let i = 0; i < l.length; i++) for (const [c, v] of [l[i], r[i]].entries()) { peak = Math.max(peak, Math.abs(v)); sum += v * v; out[i * 2 + c] = Math.round(Math.max(-1, Math.min(1, v)) * 32767); }
      const bytes = new Uint8Array(out.buffer);
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return { text: btoa(text), peak, rms: Math.sqrt(sum / out.length) };
    }, name);
    writeWav(path.join(dir, `${name}.wav`), Buffer.from(text, "base64"));
    console.log(`${name}.wav: Mittel ${db(rms)} dB, Spitze ${db(peak)} dB`);
  }
} finally { await browser.close(); await server.close(); }
