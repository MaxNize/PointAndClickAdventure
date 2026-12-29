// Prüft die Bewegungsunschärfe im Maschinenraum: `npm run e2e:bewegung`. Dasselbe Bild einmal mit offenem und einmal mit geschlossenem
// Verschluss: Drehende Zahnräder und eine Figur, die vor stehender Kamera wandert, verwischen. Ein Standbild, eine reine Kamerafahrt und eine
// Figur, mit der die Kamera mitgeht, bleiben Punkt für Punkt gleich.
// `--shots <ordner>` speichert beide Bilder, `--webgl` prüft WebGL2.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";

const args = parseArgs(process.argv.slice(2), { shots: "wert", webgl: "flag" });
/** Ab so vielen Stufen von 255 gilt ein Punkt als verändert */
const STEP = 3;

const measure = async ({ kind, step }) => {
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  const { game } = window.__spiel, { renderer, pipeline, camera, host } = game.ctx, { shutter } = pipeline.controls, canvas = renderer.domElement, W = canvas.width, H = canvas.height;
  const g = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true });
  const frame = async (dt) => { renderer._nodes.nodeFrame.update(); game.step(dt); await renderer.backend.device?.queue.onSubmittedWorkDone(); };
  const frames = async (count, dt) => { for (let i = 0; i < count; i++) await frame(dt); };
  // Ohne neue Nummer des Bildes läuft nur der letzte Durchgang noch einmal. Szene, FSR und Bewegung sind also dieselben.
  const grab = (open) => { const now = shutter.value; if (!open) shutter.value = 0; pipeline.render(); shutter.value = now; g.drawImage(canvas, 0, 0); return g.getImageData(0, 0, W, H).data; };
  const png = async (data) => { const c = new OffscreenCanvas(W, H); c.getContext("2d").putImageData(new ImageData(data, W, H), 0, 0); const b = new Uint8Array(await (await c.convertToBlob()).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  try {
    host.runtime.setFlag("maschinenraum.laeuft", true);
    await frames(40, 1 / 30);
    if (kind === "raeder") {
      // Von allein drehen sich die Räder so langsam, dass sie scharf bleiben sollen. Hier bekommen alle denselben Schwung dazu.
      const { scene } = game.ctx, turning = [], before = new Map();
      scene.traverseVisible((o) => { if (!o.isBone && !o.isCamera && !o.isLight) before.set(o, o.quaternion.clone()); });
      await frame(1 / 30);
      for (const [o, q] of before) { const d = q.clone().invert().multiply(o.quaternion); if (Math.abs(d.w) < 0.9999999) turning.push([o, d.set(d.x, d.y, d.z, 0).normalize()]); }
      if (!turning.length) throw new Error("Im Maschinenraum dreht sich nichts");
      let n = 0; game.setShot(() => { for (const [o, axis] of turning) { const a = 0.08 * n, t = o.quaternion.clone().set(axis.x * Math.sin(a), axis.y * Math.sin(a), axis.z * Math.sin(a), Math.cos(a)); o.quaternion.multiply(t); o.updateMatrixWorld(true); } });
      for (; n < 12; n++) await frame(1 / 30);
      game.setShot(undefined);
    }
    if (kind === "stand") await frames(4, 0);
    if (["fahrt", "geht", "mitfahrt"].includes(kind)) {
      // Die Zeit steht, der Verschluss bleibt trotzdem offen. „fahrt“: Nur die Kamera fährt und dreht sich. „geht“: Nur die Figur wandert. „mitfahrt“: beide, gleich weit.
      const body = game.ctx.actor("player").root, from = body.position.clone(), own = Object.getOwnPropertyDescriptor(shutter, "value"), at = camera.position.clone(), turn = camera.rotation.y;
      let n = 0, open = 1; Object.defineProperty(shutter, "value", { configurable: true, get: () => open, set: (v) => { if (v === 0 && game.__closing) open = 0; else if (game.__closing) open = 1; } });
      game.__closing = false;
      game.setShot(() => {
        if (kind === "fahrt") { camera.position.set(at.x + 0.06 * n, at.y + 0.01 * n, at.z - 0.05 * n); camera.rotation.y = turn + 0.01 * n; return; }
        body.position.set(from.x + 0.06 * n, from.y, from.z); body.updateMatrixWorld(true);
        if (kind === "mitfahrt") camera.position.set(at.x + 0.06 * n, at.y, at.z);
      });
      for (; n < 8; n++) await frame(0);
      game.__closing = true;
      const on = grab(true).slice(), off = grab(false).slice(); game.setShot(undefined); body.position.copy(from); Object.defineProperty(shutter, "value", { ...own, value: 0 });
      return { changed: count(on, off), W, H, on: await png(on), off: await png(off) };
    }
    const on = grab(true).slice(), off = grab(false).slice();
    return { changed: count(on, off), W, H, on: await png(on), off: await png(off) };
  } finally { game.setShot(undefined); window.requestAnimationFrame = raf; }
  function count(a, b) { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) >= step) n++; return n; }
};

const server = await startServer(), browser = await launch(), problems = [];
try {
  // Mit `kanten=aus` gäbe es keine Bewegung. Hoch auch bei WebGL2, dort ist der Effekt sonst aus.
  const { page, errors } = await openPage(browser, `${server.base}index.html?room=maschinenraum&quality=hoch${args.webgl ? "&backend=webgl" : ""}`, { width: 1280, height: 720, timeout: 180_000 });
  for (const kind of errors.length ? [] : ["raeder", "stand", "fahrt", "geht", "mitfahrt"]) {
    const { changed, W, H, on, off } = await page.evaluate(measure, { kind, step: STEP }), share = (100 * changed) / (W * H);
    console.log(`${kind}: ${share.toFixed(3)} % der Punkte anders`);
    const least = { raeder: 0.3, geht: 0.05 }[kind];
    if (least ? share < least : changed > 0) problems.push(least ? `${kind}: Was sich im Bild bewegt, verwischt nicht` : `${kind}: ${changed} Punkte verwischt, obwohl sich im Bild oder im Raum nichts selbst bewegt`);
    if (args.shots) { fs.mkdirSync(args.shots, { recursive: true }); for (const [name, data] of [["an", on], ["aus", off]]) fs.writeFileSync(path.join(args.shots, `${kind}-${name}.png`), Buffer.from(data, "base64")); }
  }
  problems.push(...errors);
} finally { await browser.close(); await server.close(); }
for (const p of problems) console.error(`FEHLER ${p}`);
console.log(problems.length ? "ROT" : "ok");
process.exit(problems.length ? 1 : 0);
