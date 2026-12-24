// Schaltet Licht vor stehender Kamera: `npm run e2e:nachziehen`. Rot, wenn FSR danach länger am alten Bild hängt als das unveränderte
// `@pmndrs/upscaler`, oder wenn das eingeschwungene Bild nicht mehr schärfer ist als seines. Beide Programme laufen nacheinander auf derselben
// Seite, deshalb gibt es keine festen Grenzen für die Szene. Nur WebGPU, ohne gibt es kein FSR. `--shots <ordner>` speichert die Bilder.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";

/** So viele Stufen von 255 darf im Mittel mehr vom alten Bild stehen als beim Paket: ein Prozent. Einen kleineren Unterschied der Helligkeit sieht man
 *  auch nebeneinander kaum, hier vergeht er in wenigen Bildern. Das Sammeln im Stand ohne den kurzen Verlauf liegt bei 3,4 (Maschine) bis 20 (Blitz).
 *  Das Mittel sieht keine einzelnen Ränder oder Muster: Nach Änderungen am Verfahren auch die Bilder ansehen (`--shots`). */
const MORE = 2.5;
/** Dafür gibt es das Sammeln im Stand: mindestens ein Zehntel mehr Zeichnung als das Paket */
const SHARPER = 1.1;

/** Läuft in der Seite. Bilder schreibt es als PNG heraus, wenn `keep` steht. */
const measure = async ({ kind, program, keep }) => {
  const { game } = window.__spiel, { renderer, stage, host } = game.ctx, { runtime } = host, core = window.__fsr.upscaler._core, code = window.__fsrCode[program], canvas = document.querySelector("canvas"), W = canvas.width, H = canvas.height;
  if (core._accumulateShader !== code) { core._accumulateShader = code; core._passes.delete("accumulate"); core._requests.delete("accumulate"); await core.prepare(); }
  const g = (window.__plane ??= new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true })), queue = renderer.backend.device.queue;
  const draw = async (dt) => { renderer._nodes.nodeFrame.update(); if (dt) game.step(dt); else game.freeze(0); }, frames = async (n, dt = 0) => { for (let i = 0; i < n; i++) { await draw(dt); await queue.onSubmittedWorkDone(); } };
  const grab = async () => { await draw(0); const b = await createImageBitmap(canvas); g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, W, H).data; };
  /** Unterschied der Mittel in Kacheln von 8 Bildpunkten. Mehr oder weniger Schärfe zählt darin nicht. */
  const rest = (a, b) => { let sum = 0, n = 0; for (let y = 0; y + 8 <= H; y += 8) for (let x = 0; x + 8 <= W; x += 8) { const d = [0, 0, 0]; for (let v = y; v < y + 8; v++) for (let u = x; u < x + 8; u++) { const i = (v * W + u) * 4; for (let c = 0; c < 3; c++) d[c] += a[i + c] - b[i + c]; } sum += Math.max(...d.map(Math.abs)) / 64; n++; } return sum / n; };
  const drawing = (a) => { let sum = 0; for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = (y * W + x) * 4; sum += Math.abs(a[i + 1] - a[i + 5]) + Math.abs(a[i + 1] - a[i + 1 + W * 4]); } return sum / W / H; };
  const dt = 1 / 30, machine = (on) => runtime.setFlag("maschinenraum.laeuft", on);
  machine(kind === "aus"); await frames(100, dt); await frames(50);
  // Der Blitz der Effekte, drei Bilder lang vor dem Kessel. Von allein steht er nur bei Funken an einem Ort und in Reichweite.
  let flash; const lamp = stage.lights(stage.active.id).find((l) => l.name === "blitz"), stop = game.onFrame(() => { if (flash === undefined) return; lamp.position.set(5, 1.6, 2.2); lamp.distance = 9; lamp.color.set(0xffb765); lamp.intensity = flash; });
  if (kind === "blitz") { flash = 60; await frames(3); flash = 0; } else { machine(kind === "an"); await frames(12, dt); }
  const first = await grab(); await frames(4); const soon = await grab(); await frames(80); const calm = await grab(); stop();
  const png = async (d) => { g.putImageData(new ImageData(d, W, H), 0, 0); const b = await g.canvas.convertToBlob(); return new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(",")[1]); f.readAsDataURL(b); }); };
  return { first: rest(first, calm), soon: rest(soon, calm), sharp: drawing(calm), images: keep ? { eins: await png(first), sechs: await png(soon), ruhe: await png(calm) } : {} };
};

async function main() {
  const args = parseArgs(process.argv.slice(2), { shots: "wert", only: "wert" }), server = await startServer(), browser = await launch(), failed = [];
  const expect = (what, ok, found) => { console.log(`${ok ? "ok  " : "ROT "} ${what}: ${found}`); if (!ok) failed.push(what); };
  const context = await browser.newContext(), inside = { newPage: async () => { const page = await context.newPage(); await page.setViewportSize({ width: 2560, height: 1440 }); return page; } };
  // Das Paket gibt seine Programme nicht heraus, deshalb merkt sich die Seite beim Laden beide Fassungen und den Knoten dazu. Danach übersetzt sie jedes Programm, wie es ist. Es hebt fertige nach ihrem Text auf, deshalb die Leerzeile.
  const swap = (url, what, by) => context.route(url, async (route) => { const response = await route.fetch(), text = await response.text(), body = text.replace(what, by); if (body === text) throw new Error(`${url}: Stelle nicht gefunden`); await route.fulfill({ response, body }); });
  await swap("**/src/render/fsrProgram.ts*", /const code = sharpenStill\(descriptor\.code\);/, "const code = globalThis.__fsrCode ? descriptor.code : sharpenStill(descriptor.code); globalThis.__fsrCode ??= { paket: `${descriptor.code}\\n`, spiel: code };");
  await swap("**/src/render/antialias.ts*", /const setup = node\.setup\.bind\(node\)/, "globalThis.__fsr = node; $&");
  try {
    const { page, errors } = await openPage(inside, `${server.base}index.html?ui=0&quality=hoch&room=maschinenraum&flags=strom&gfx=output:1440p,upscale:balanced`, { timeout: 240_000 });
    if (errors.length) throw new Error(errors[0]);
    await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
    for (const [kind, name] of [["an", "Maschine geht an"], ["aus", "Maschine geht aus"], ["blitz", "nach einem Blitz"]].filter(([k]) => !args.only || args.only.split(",").includes(k))) {
      const found = {};
      for (const program of ["paket", "spiel"]) {
        const { images, ...values } = (found[program] = await page.evaluate(measure, { kind, program, keep: Boolean(args.shots) }));
        for (const [when, png] of Object.entries(images)) { fs.mkdirSync(args.shots, { recursive: true }); fs.writeFileSync(path.join(args.shots, `${kind}-${program}-${when}.png`), Buffer.from(png, "base64")); }
        console.log(`     ${name}, ${program}: Rest nach einem Bild ${values.first.toFixed(2)}, nach sechs ${values.soon.toFixed(2)} Stufen, Zeichnung ${values.sharp.toFixed(2)}`);
      }
      const { paket, spiel } = found, limit = (v) => v + MORE;
      expect(`${name}: ein Bild danach`, spiel.first <= limit(paket.first), `${spiel.first.toFixed(2)}, erlaubt ${limit(paket.first).toFixed(2)}`);
      expect(`${name}: sechs Bilder danach`, spiel.soon <= limit(paket.soon), `${spiel.soon.toFixed(2)}, erlaubt ${limit(paket.soon).toFixed(2)}`);
      expect(`${name}: im Stand schärfer als das Paket`, spiel.sharp >= paket.sharp * SHARPER, `${(spiel.sharp / paket.sharp).toFixed(2)}-fach`);
    }
    for (const e of new Set(errors)) expect("Keine Fehler in der Konsole", false, e.slice(0, 300));
  } finally { await browser.close(); await server.close(); }
  console.log(failed.length ? `e2e:nachziehen: ${failed.length} rot` : "e2e:nachziehen: grün");
  return failed.length ? 1 : 0;
}
main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.stack}`); process.exit(1); });
