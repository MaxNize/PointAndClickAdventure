// Eröffnung des Hauptspiels, Bild für Bild mit fester Schrittweite: So ruckelt die Aufnahme auch auf einem vollen Rechner nicht.
//   node tools/shots/eroeffnung.mjs --film eroeffnung.webm --bogen bogen.jpg --out test-results/shots/eroeffnung
//   node tools/shots/eroeffnung.mjs --at 9.5,25,30.2 --bogen runde.jpg       nur Standbilder, schneller
// `--server http://127.0.0.1:5173/` nimmt einen laufenden Server (GAME=hauptspiel npm run dev). `--query "gfx=…"`, `--size`, `--fps`, `--from`, `--to` (s, nur für den Film).
// Am Ende steht, wie viele Programme die Grafik seit dem Klick neu gebaut hat. Jedes davon wäre im Spiel ein Ruckler.
// Zum Zeigen: `--size 1920x1080 --rate 7M --query "gfx=output:1080p,upscale:native"`. `--rate` ist die Datenrate des Films.
// `--ton eroeffnung.wav` schreibt dazu, was das Spiel hören lässt (nur mit `--film`, ton.mjs). Beides zusammen: `ffmpeg -i film.webm -i ton.wav -c:v copy film-mit-ton.webm`.
// `--spalten`, `--breite`: Maße des Bogens. Nur zum Ansehen: Im Spiel läuft die Eröffnung immer in Echtzeit.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

process.env.GAME = "hauptspiel";
const { launch, openPage, startServer } = await import("../lib/browser.mjs"), { catchSound, saveSound } = await import("./ton.mjs");

const text = (value) => ({ type: "string", default: value });
const { values: o } = parseArgs({ options: {
  at: text("1,6,11,14.5,18,22,25,27.6,29.4,31.5,35,38.5,41.5,44,46.4,48.4,50.5,54.5"), to: text(""), from: text("0"), film: text(""), ton: text(""), bogen: text("bogen.jpg"), out: text("test-results/shots/eroeffnung"), size: text("1280x720"),
  fps: text("30"), rate: text("3300k"), server: text(""), query: text(""), spalten: text("3"), breite: text("480"), einzeln: { type: "boolean", default: false },
} });
const [width, height] = o.size.split("x").map(Number), step = 1 / Number(o.fps), out = path.resolve(o.out), times = o.at.split(",").map(Number), until = Number(o.to || Math.max(...times)), withSound = o.film && o.ton;

/** Hält die eigene Schleife des Spiels an und zählt die Bilder von three selbst weiter, sonst zeichnete der Hauptpass kein zweites Mal. */
function takeOver() {
  const raf = window.requestAnimationFrame.bind(window), next = () => new Promise(raf);
  window.requestAnimationFrame = () => 0;
  const device = window.__spiel.game.ctx.renderer.backend.device;
  window.__neu = 0;
  for (const make of device ? ["createRenderPipeline", "createRenderPipelineAsync"] : []) { const old = device[make].bind(device); device[make] = (d) => { window.__neu++; return old(d); }; }
  let sound = 0;
  window.__schritte = async (count, dt) => {
    const { game } = window.__spiel, { renderer } = game.ctx;
    for (let i = 0; i < count; i++) { await next(); renderer._nodes.nodeFrame.update(); renderer.info.reset(); game.step(dt); await window.__tonBis?.(sound += dt); await renderer.backend.device?.queue.onSubmittedWorkDone(); }
    await next(); await next();
  };
}
const run = (page, count, dt = step) => page.evaluate(([n, d]) => window.__schritte(n, d), [count, dt]);

function encoder(file) {
  const root = path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright"), dir = fs.readdirSync(root).filter((d) => d.startsWith("ffmpeg-")).sort().at(-1);
  const args = ["-loglevel", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", o.fps, "-i", "pipe:0", "-c:v", "libvpx-vp9", "-b:v", o.rate, "-deadline", "good", "-cpu-used", "4", "-row-mt", "1", "-threads", "4", file];
  const child = spawn(path.join(root, dir, process.platform === "win32" ? "ffmpeg-win64.exe" : "ffmpeg-linux"), args, { stdio: ["pipe", "inherit", "inherit"] });
  return { add: (image) => child.stdin.write(image), end: () => new Promise((done, fail) => { child.on("close", (code) => (code ? fail(new Error(`ffmpeg endet mit ${code}`)) : done())); child.stdin.end(); }) };
}

async function record(page) {
  const film = o.film ? encoder(path.join(out, o.film)) : undefined, photo = () => page.screenshot({ type: "jpeg", quality: 92 }), shots = [];
  let t = 0;
  if (film && Number(o.from)) { const settle = 1; await run(page, Math.round((Number(o.from) - settle) / 0.1), 0.1); await run(page, Math.round(settle / step)); t = Number(o.from); }
  for (const at of film ? [...times, until] : times) {
    if (film) while (t < at - step / 2) { await run(page, 1); t += step; film.add(await photo()); }
    else { const settle = 12, coarse = Math.max(0, Math.floor((at - t - settle * step) / 0.1)); await run(page, coarse, 0.1); t += coarse * 0.1; await run(page, Math.max(1, Math.round((at - t) / step))); t = at; }
    shots.push({ at, image: await photo() });
  }
  await film?.end();
  return shots.slice(0, times.length);
}

async function sheet(browser, shots) {
  const columns = Number(o.spalten), w = Number(o.breite), page = await browser.newPage({ viewport: { width: columns * (w + 6), height: 100 } });
  const cell = ({ at, image }) => `<figure><img src="data:image/jpeg;base64,${image.toString("base64")}"><figcaption>${at} s</figcaption></figure>`;
  await page.setContent(`<style>body{margin:0;background:#181818;display:grid;grid-template-columns:repeat(${columns},${w}px);gap:6px;color:#ddd;font:13px sans-serif}figure{margin:0}img{width:100%;display:block}</style>${shots.map(cell).join("")}`);
  await page.screenshot({ path: path.join(out, o.bogen), fullPage: true, type: "jpeg", quality: 88 });
}

fs.mkdirSync(out, { recursive: true });
const server = o.server ? undefined : await startServer(), browser = await launch();
try {
  const { page, errors, info } = await openPage(browser, `${server?.base ?? o.server}index.html?${o.query}`, { width, height, timeout: 180_000, prepare: withSound ? (p) => catchSound(p, until + 5) : undefined });
  if (info) {
    await page.locator('[data-testid="title-enter"]').waitFor({ timeout: 180_000 });
    await page.waitForTimeout(1500);
    fs.writeFileSync(path.join(out, "titel.jpg"), await page.screenshot({ type: "jpeg", quality: 92 }));
    await page.evaluate(takeOver);
    await page.locator('[data-testid="title-enter"]').click();
    await page.mouse.move(width / 2, height / 2);
    const shots = await record(page);
    console.log(`Neue Programme seit dem Klick: ${await page.evaluate(() => window.__neu)}`);
    if (withSound) await saveSound(page, path.join(out, o.ton), until);
    if (o.einzeln) for (const { at, image } of shots) fs.writeFileSync(path.join(out, `bild-${at}.jpg`), image);
    await sheet(browser, shots);
  }
  for (const e of new Set(errors)) console.error(`FEHLER ${e.slice(0, 500)}`);
  if (errors.length) process.exitCode = 1;
} finally { await browser.close(); await server?.close(); }
console.log(out);
