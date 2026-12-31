// Kamera im Browser: drehen, zoomen, loslassen, Türfahrt aus gedrehter Ansicht. `node e2e/camera.mjs --room galerie --out <datei>`
// Misst mit echter Maus, dass Ziehen kein Klick ist und die Kamera genau zurückkehrt, und legt eine Bilderfolge ab.
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";

const args = parseArgs(process.argv.slice(2), { room: "wert", out: "wert", exit: "wert" }), room = args.room ?? "galerie", size = { width: 1280, height: 720 };
const server = await startServer(), browser = await launch(), images = [];
let failed = false;
try {
  const { page, errors } = await openPage(browser, `${server.base}index.html?quality=niedrig&room=${room}`, { ...size, timeout: 90_000 });
  const pose = () => page.evaluate(() => { const c = window.__spiel.game.ctx.camera; return [...c.position.toArray(), ...c.quaternion.toArray()]; });
  const off = (a, b) => Math.hypot(...[0, 1, 2].map((i) => a[i] - b[i])), shoot = async () => images.push((await page.screenshot({ type: "jpeg" })).toString("base64"));
  const check = (what, ok, value) => { console.log(`${ok ? "ok  " : "ROT "} ${what}: ${value}`); if (!ok) failed = true; };
  await page.waitForTimeout(1500);
  const home = await pose(), walked = await page.evaluate(() => window.__spiel.commands.length);
  await shoot();
  await page.mouse.move(640, 400);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(640 - i * 50, 400); if (i % 3 === 0) await shoot(); }
  await page.mouse.up();
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -120);
  await page.waitForTimeout(500);
  await shoot();
  check("gedreht um (m)", off(await pose(), home) > 1, off(await pose(), home).toFixed(2));
  check("Ziehen ist kein Klick", (await page.evaluate(() => window.__spiel.commands.length)) === walked, "Befehle unverändert");
  await page.waitForTimeout(3300);
  await shoot();
  await page.waitForTimeout(2700);
  await shoot();
  check("zurück bis auf (mm)", off(await pose(), home) < 0.001, (off(await pose(), home) * 1000).toFixed(3));
  if (args.exit) {
    const p = await page.evaluate((t) => window.__spiel.screenOf(t), args.exit);
    await page.mouse.click(p.x, p.y);
    while (!(await page.evaluate(() => window.__spiel.state().held))) { await page.mouse.wheel(0, -30); await page.keyboard.press("e", { delay: 60 }); }
    // Weitester Sprung der Kamera von Bild zu Bild, über die ganze Fahrt
    const jump = page.evaluate(() => new Promise((done) => {
      const { game } = window.__spiel, c = game.ctx.camera, last = c.position.clone();
      let most = 0, after = 0;
      const stop = game.onFrame((t) => { if (t.dt > 0) most = Math.max(most, c.position.distanceTo(last) / Math.max(t.dt, 1 / 60)); last.copy(c.position); if (!game.transit.active && ++after > 20) { stop(); done(most); } });
    }));
    for (let i = 0; i < 6; i++) { await shoot(); await page.waitForTimeout(750); }
    const speed = await jump;
    check("Kamera höchstens (m/s)", speed < 16, speed.toFixed(1));
  }
  for (const e of new Set(errors)) check("Konsole", false, e.slice(0, 300));
  if (args.out) {
    const sheet = await browser.newPage({ viewport: { width: 1500, height: 100 } });
    await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,500px);background:#000">${images.map((b) => `<img width="500" src="data:image/jpeg;base64,${b}">`).join("")}</body>`);
    await sheet.screenshot({ path: args.out, fullPage: true, type: "jpeg", quality: 80 });
  }
} finally { await browser.close(); await server.close(); }
process.exit(failed ? 1 : 0);
