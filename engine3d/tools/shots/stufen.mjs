// Farbstufen vorher und nachher: `node tools/shots/stufen.mjs --view maschinenraum:standard --out <ordner>`.
// Beide Bilder stammen aus derselben Seite, nur `renderer.dithering` wechselt. Die Schleife des Spiels steht still, jedes
// Bild wird einzeln gezeichnet und sofort gelesen, damit auch Bild gegen Bild verglichen werden kann.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../lib/browser.mjs";
import { bands, findGradient } from "./bands.mjs";

const SPOTS = "maschinenraum:4.4,1.6,5.2>4,1,0.8@40#0,100 foyer:tuer-maschinenraum#1540,700";
const HELP = `node tools/shots/stufen.mjs [Optionen]
  --view <text>   raum:ansicht[#x,y], mehrere mit Leerzeichen getrennt. x,y ist die linke obere Ecke des Ausschnitts, ohne
                  sie sucht das Werkzeug den dunklen Verlauf mit den breitesten Stufen (Vorgabe "${SPOTS}")
  --size <BxH>    Ausschnitt (Vorgabe 320x180)
  --query <text>  Adresszusatz (Vorgabe quality=hoch&gfx=upscale:native), z. B. mit &backend=webgl
  --gain <n>      Verstärkung der rechten Spalte (Vorgabe 12)
  --frames <n>    Bilder bis zum Auslösen (Vorgabe 90)
  --fahrt         dazu: flimmert es im Stand und bei langsamer Kamerafahrt? Je 60 Bilder
  --out <ordner>  Zielordner (Vorgabe test-results/shots/lokal)
  --name <text>   Dateiname ohne Endung (Vorgabe stufen)`;
const OPTIONS = { view: "wert", size: "wert", gain: "wert", query: "wert", frames: "wert", fahrt: "flag", out: "wert", name: "wert", help: "flag" };

/** Läuft in der Seite und legt `window.__stufen` an. */
function install() {
  window.requestAnimationFrame = () => 0;
  const { game } = window.__spiel, { renderer, camera } = game.ctx, canvas = renderer.domElement;
  const copy = Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height }), c = copy.getContext("2d", { willReadFrequently: true });
  game.freeze(2);
  // Jede Fahrt beginnt an derselben Stelle, sonst vergleicht man verschiedene Ausschnitte.
  const home = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov, side: camera.position.clone().setFromMatrixColumn(camera.matrixWorld, 0) };
  // Sonst hält three das Bild für schon gezeichnet, siehe measure.ts
  const draw = () => { renderer._nodes.nodeFrame.update(); renderer.info.reset(); game.step(0); };
  const wait = async () => { await renderer.backend.device?.queue.onSubmittedWorkDone(); await new Promise((r) => setTimeout(r, 0)); };
  const crop = (x, y, w, h) => { c.drawImage(canvas, 0, 0); return c.getImageData(x, y, w, h); };
  const channel = ({ data }, k = 1) => { const out = new Uint8Array(data.length / 4); for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + k]; return out; };
  window.__stufen = {
    size: [canvas.width, canvas.height], dithering: renderer.dithering,
    async still(on, frames) { renderer.dithering = on; for (let i = 0; i < frames; i++) { draw(); if (i % 2) await wait(); } draw(); c.drawImage(canvas, 0, 0); return copy.toDataURL("image/png"); },
    gray: (box) => channel(crop(...box)),
    /** 60 Bilder, je zwei aufeinanderfolgende verglichen. `speed` in Metern je Bild, 0 = Stand. */
    async watch(on, box, speed) {
      const [, , w, h] = box;
      renderer.dithering = on;
      let moved = 0;
      game.setShot(() => {
        camera.position.copy(home.position).addScaledVector(home.side, moved);
        camera.quaternion.copy(home.quaternion);
        if (camera.fov !== home.fov) { camera.fov = home.fov; camera.updateProjectionMatrix(); }
        camera.updateMatrixWorld();
      });
      for (let i = 0; i < 40; i++) { draw(); if (i % 2) await wait(); }
      let last, lastSoft, sum = 0, soft = 0, big = 0, max = 0, n = 0;
      for (let i = 0; i < 60; i++) {
        moved += speed; draw();
        const now = channel(crop(...box)), blocks = new Float32Array((w >> 3) * (h >> 3));
        for (let y = 0; y < (h >> 3) * 8; y++) for (let x = 0; x < (w >> 3) * 8; x++) blocks[(y >> 3) * (w >> 3) + (x >> 3)] += now[y * w + x] / 64;
        if (last) {
          for (let k = 0; k < now.length; k++) { const d = Math.abs(now[k] - last[k]); sum += d; if (d > 1) big++; if (d > max) max = d; }
          for (let k = 0; k < blocks.length; k++) soft += Math.abs(blocks[k] - lastSoft[k]) / blocks.length;
          n++;
        }
        last = now; lastSoft = blocks;
        await wait();
      }
      return { mean: sum / n / last.length, soft: soft / n, big: (100 * big) / n / last.length, max };
    },
  };
}

/** Läuft in der Seite: schneidet aus und verstärkt um den mittleren Ton jedes Kanals, damit einzelne Stufen sichtbar werden. */
async function cut([url, [x, y, w, h], gain, given]) {
  const image = new Image(), canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), c = canvas.getContext("2d");
  image.src = url;
  await image.decode();
  c.drawImage(image, -x, -y);
  const pixels = c.getImageData(0, 0, w, h), plain = canvas.toDataURL(), { data } = pixels;
  const middle = given ?? [0, 1, 2].map((k) => { const all = data.filter((_, i) => i % 4 === k).sort(); return all[all.length >> 1]; });
  for (let i = 0; i < data.length; i++) if (i % 4 < 3) data[i] = 128 + (data[i] - middle[i % 4]) * gain;
  c.putImageData(pixels, 0, 0);
  return { plain, strong: canvas.toDataURL(), middle };
}

const num = (v, digits = 3) => v.toFixed(digits).replace(".", ",");

async function main() {
  const args = parseArgs(process.argv.slice(2), OPTIONS);
  if (args.help) { console.log(HELP); return 0; }
  const [w, h] = (args.size ?? "320x180").split("x").map(Number), out = path.resolve(args.out ?? "test-results/shots/lokal"), gain = Number(args.gain ?? 12), rows = [];
  if (!w || !h) throw new Error("--size erwartet z. B. 640x360");
  fs.mkdirSync(out, { recursive: true });
  const server = await startServer(), browser = await launch();
  let failed = 0;
  try {
    for (const spot of (args.view ?? SPOTS).split(/\s+/)) {
      const [place, corner] = spot.split("#"), [room, view = "standard"] = place.split(/:(.*)/s);
      const { page, errors, info } = await openPage(browser, `${server.base}index.html?ui=0&${args.query ?? "quality=hoch&gfx=upscale:native"}&room=${room}`, { width: 1920, height: 1080, timeout: 180_000 });
      if (info) {
        await page.evaluate((v) => window.__k3d.setView(v), view);
        await page.evaluate(install);
        const { size, dithering } = await page.evaluate(() => ({ size: window.__stufen.size, dithering: window.__stufen.dithering }));
        const frames = Number(args.frames ?? 90), images = {}, found = {};
        const gray = async (box) => Uint8Array.from(await page.evaluate((b) => Array.from(window.__stufen.gray(b)), box));
        let box;
        for (const on of [false, true]) {
          images[on] = await page.evaluate(([o, n]) => window.__stufen.still(o, n), [on, frames]);
          if (!box) { const spotAt = corner ? corner.split(",").map(Number) : (({ x, y, score }) => { if (score === -9) throw new Error(`${spot}: kein dunkler Verlauf gefunden, bitte #x,y anhängen`); return [x, y]; })(findGradient(await gray([0, 0, ...size]), ...size, [w, h])); box = [...spotAt, w, h]; }
          found[on] = bands(await gray(box), w, h);
        }
        const pixels = await gray(box), sorted = [...pixels].sort((a, b) => a - b), low = sorted[Math.floor(sorted.length * 0.01)], high = sorted[Math.floor(sorted.length * 0.99)];
        console.log(`${spot} (${info.backend}, ${size.join(" × ")}), Start mit Rauschen: ${dithering ? "ja" : "nein"}, Ausschnitt ${box.join(",")}, Grün ${low} bis ${high}`);
        for (const on of [false, true]) console.log(`  ${on ? "nachher" : "vorher "}: Strecke gleicher Werte ${found[on].run} Punkte, Töne nach 8 × 8 ${found[on].tones}`);
        if (args.fahrt) for (const [name, speed] of [["Stand", 0], ["Fahrt", 0.002]]) for (const on of [false, true]) {
          const m = await page.evaluate(([o, b, s]) => window.__stufen.watch(o, b, s), [on, box, speed]);
          console.log(`  ${name} ${on ? "nachher" : "vorher "}: Bild gegen Bild ${num(m.mean)} Stufen, nach 8 × 8 ${num(m.soft)}, über 1 Stufe ${num(m.big, 2)} %, größter Sprung ${m.max}`);
        }
        let middle; // Beide Stände bekommen dieselbe Verstärkung.
        for (const on of [false, true]) { const part = await page.evaluate(cut, [images[on], box, gain, middle]); middle = part.middle; rows.push({ spot, on, ...part }); }
      }
      for (const e of new Set(errors)) console.error(`FEHLER ${spot}: ${e.slice(0, 1500)}`);
      failed += errors.length;
      await page.close();
    }
    const cell = (r, strong) => `<figure><img src="${strong ? r.strong : r.plain}"><figcaption>${r.spot.split(":")[0]} ${r.on ? "nachher" : "vorher"}, ${strong ? `Kontrast × ${gain}` : "1:1"}</figcaption></figure>`;
    if (rows.length) {
      const sheet = await browser.newPage({ viewport: { width: 2 * w + 8, height: rows.length * (h + 34) }, deviceScaleFactor: 1 });
      await sheet.setContent(`<style>body{margin:0;background:#111;color:#eee;font:18px sans-serif;display:grid;grid-template-columns:${w}px ${w}px;column-gap:8px}figure{margin:0}img{display:block}figcaption{height:34px;line-height:34px;padding-left:8px;white-space:nowrap}</style>${rows.map((r) => cell(r, false) + cell(r, true)).join("")}`, { waitUntil: "load" });
      const target = path.join(out, `${args.name ?? "stufen"}.png`);
      await sheet.screenshot({ path: target });
      console.log(`Blatt: ${target.replaceAll("\\", "/")}`);
    }
  } finally { await browser.close(); await server.close(); }
  return failed ? 1 : 0;
}

main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
