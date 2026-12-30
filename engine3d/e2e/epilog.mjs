// Schattenbilder eines Epilogs in der 3D-Fassung (FA-E-79), im Browser: `node e2e/epilog.mjs [--out <ordner>] [--backend webgl]`. Auf der Bühne wird der
// Scheinwerfer geöffnet: Die Kamera fährt ruhig zur Wand, ein Klick geht ein Bild weiter, gehalten endet die Folge, danach läuft die
// Liste weiter.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { launch, parseArgs, startServer } from "../tools/lib/browser.mjs";

const { out, backend = "webgpu" } = parseArgs(process.argv.slice(2), { out: "wert", backend: "wert" });
if (out) writeFileSync(path.join(out, "pid.txt"), String(process.pid));
const server = await startServer(), browser = await launch(), wrong = [];
const limit = setTimeout(async () => { console.log("ROT Zeitgrenze 170 s"); await browser.close(); process.exit(1); }, 170_000);
const want = (what, ok) => { console.log(`${ok ? "ok " : "ROT"} ${what}`); if (!ok) wrong.push(what); };

/** Startet den Epilog über das Klickziel und misst den Weg der Kamera je Bild, bis sie `ms` lang lief */
const ride = async (ms) => {
  const { game } = window.__spiel, { ctx } = game, seen = [];
  const spot = ctx.host.runtime.content.rooms.get("buehne").def.hotspots["hotspot-scheinwerfer"], [, ...rest] = spot.verbs.open;
  ctx.host.runtime.runEffects(rest);
  const from = performance.now();
  while (performance.now() - from < ms) {
    await new Promise(requestAnimationFrame);
    const { x, y, z } = ctx.camera.position;
    seen.push({ t: performance.now() - from, at: [x, y, z] });
  }
  const speed = seen.slice(1).map((s, i) => Math.hypot(...s.at.map((v, k) => v - seen[i].at[k])) / Math.max(0.001, (s.t - seen[i].t) / 1000));
  return { way: Math.hypot(...seen.at(-1).at.map((v, k) => v - seen[0].at[k])), fastest: speed.toSorted((a, b) => a - b)[Math.floor(speed.length * 0.95)], late: Math.max(...speed.slice(-5)) };
};

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), box = page.getByTestId("epilog");
  page.on("pageerror", (e) => wrong.push(`Ausnahme: ${String(e).slice(0, 300)}`));
  page.on("console", (m) => { if (m.type() === "error") console.log("Konsole:", m.text().slice(0, 300)); });
  await page.goto(`${server.base}index.html?backend=${backend}&gfx=output:1080p,upscale:native&room=buehne&flags=foyer.intro-gesehen,buehne.besucht,buehne.scheinwerfer-an`);
  await page.waitForFunction(() => window.__spiel && !window.__spiel.state().held && !window.__spiel.game.ctx.host.runtime.busy, undefined, { timeout: 100_000 });
  const shot = async (name) => { if (out) await page.screenshot({ path: path.join(out, `${name}.png`) }); };
  const epilog = () => page.evaluate(() => window.__spiel.game.ctx.host.runtime.state.epilog?.step);
  // Die Figur steht da, wo der Befehl „Öffnen“ sie hinschickt.
  await page.evaluate(() => window.__spiel.game.ctx.host.runtime.runEffects([{ type: "walkTo", hotspot: "hotspot-scheinwerfer" }]));
  await page.waitForFunction(() => !window.__spiel.game.ctx.host.runtime.busy, undefined, { timeout: 20_000 });
  await page.waitForTimeout(1500);
  await shot("0-vorher");
  const way = await page.evaluate(ride, 6000);
  want(`Kamera fährt ${way.way.toFixed(1)} m, höchstens ${way.fastest.toFixed(1)} m/s, am Ende ${way.late.toFixed(2)} m/s`, way.way > 2 && way.fastest < 4 && way.late < 0.05);
  want("Text des ersten Bilds steht da", (await box.textContent()).includes("Es war einmal"));
  await shot("1-bild");
  await page.mouse.click(960, 400);
  await page.waitForTimeout(400);
  want("Ein Klick geht ein Bild weiter", (await epilog()) === 1);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1100);
  want("Die Eingabetaste auch", (await epilog()) === 2);
  await shot("2-golden");
  await page.waitForTimeout(900);
  await shot("3-eigene-farbe");
  await page.mouse.move(960, 400);
  await page.mouse.down();
  await page.waitForTimeout(2500);
  await page.mouse.up();
  want("Gehalten endet die Folge", (await epilog()) === undefined && (await box.count()) === 0);
  want("Danach läuft die Liste weiter", await page.evaluate(() => window.__spiel.game.ctx.host.runtime.state.speech?.text.includes("ohne Souffleur")));
  await page.waitForTimeout(700);
  await shot("4-rueckfahrt");
} finally {
  clearTimeout(limit);
  await browser.close();
  await server.close?.();
}
console.log(wrong.length ? `epilog: ${wrong.length} Fehler\n${wrong.join("\n")}` : "epilog: grün");
process.exit(wrong.length ? 1 : 0);
