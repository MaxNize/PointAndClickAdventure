// Schattentest: `npm run e2e:schatten [-- --backend webgl] [--gegenprobe]`. Zeigt das Spiel mit Ruhekarten (src/render/shadowCache.ts)
// dasselbe Bild wie mit ganz gezeichneten Schatten? Dieselbe Seite, dieselbe Pose, stehende Uhr, 1920 × 1080 nativ ohne
// Kantenfilter. Dazu die Tiefe jeder Karte Punkt für Punkt: Im Bild sind die Schatten des Bewegten oft zu klein, um dort einen
// Fehler zu sehen. Läuft durch: Raum ruht, Presse läuft, Maschine läuft, Türfahrt. Zählt dabei Zeichenaufrufe je Bild.
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { countPrograms } from "./programs.mjs";

const args = parseArgs(process.argv.slice(2), { backend: "wert", gegenprobe: "flag" }), backend = args.backend ?? "webgpu";
/** Höchstens dieser Anteil der Bildpunkte darf mehr als zwei Stufen von 255 abweichen. */
const SHARE = 0.0005;
const server = await startServer(), browser = await launch();
let failed = false;
const check = (what, ok, value = "") => { console.log(`${ok ? "ok  " : "ROT "} ${what} ${value}`); if (!ok) failed = true; };

/** `run`: Bilder, die das Spiel vorher läuft. Vergleicht dann dasselbe stehende Bild mit und ohne Ruhekarten. */
const compare = (page, run) => page.evaluate(async ([frames, fault]) => {
  const { game } = window.__spiel, { renderer } = game.ctx, cache = await import("/src/render/shadowCache.ts"), { nextFrame } = await import("/e2e/frames.ts"), { readDepth, depthApart } = await import("/e2e/shadowCache.ts"), { device } = renderer.backend;
  const done = () => device?.queue.onSubmittedWorkDone(), canvas = renderer.domElement, flat = new OffscreenCanvas(canvas.width, canvas.height).getContext("2d", { willReadFrequently: true });
  const step = (dt) => { nextFrame(renderer); window.__draws = 0; const at = performance.now(); game.step(dt); return [window.__draws, performance.now() - at]; };
  const shoot = async () => { for (let i = 0; i < 3; i++) { step(0); if (i === 2) flat.drawImage(canvas, 0, 0); /* sofort, danach ist die Leinwand leer */ await done(); } return flat.getImageData(0, 0, canvas.width, canvas.height).data; };
  const apart = (a, b) => { let over = 0, most = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > 2) over++; if (d > most) most = d; } return { over: over / (a.length / 4), most }; };
  /** Karten der Räume im Bild, deren Lampe leuchtet */
  const maps = () => { const out = []; for (const r of game.ctx.stage.rooms.values()) if (r.group.visible) for (const l of game.ctx.stage.lights(r.id)) if (l.castShadow && l.intensity > 0) out.push(l.shadow.shadowNode.shadowMap); return out; };
  const depths = async () => { const out = []; for (const map of maps()) out.push(await readDepth(renderer, map)); return out; };
  const median = (v) => v.sort((x, y) => x - y)[v.length >> 1], costs = async (count) => { const all = []; for (let i = 0; i < count; i++) { all.push(step(1 / 60)); await done(); } return all; };
  // Gegenprobe: Ohne die Kopie zurück bleibt Bewegtes stehen, wo es war.
  const copy = renderer.copyTextureToTexture;
  if (fault) renderer.copyTextureToTexture = (from, ...rest) => { if (from.name !== "Schatten / Ruhekarte") copy.call(renderer, from, ...rest); };
  cache.setShadowCache(true);
  for (let i = 0; i < frames; i++) { step(1 / 60); if (i % 10 === 0) await done(); }
  const before = { ...cache.shadowSteps };
  await costs(16);
  const steps = Object.fromEntries(Object.entries(cache.shadowSteps).map(([k, v]) => [k, v - before[k]]));
  const got = await shoot(), noise = apart(got, await shoot()), held = await depths();
  renderer.copyTextureToTexture = copy;
  cache.setShadowCache(false);
  const wanted = await shoot(), whole = await depths();
  // Abwechselnd, damit fremde Last beide Wege gleich trifft. Das erste Bild nach dem Umschalten zählt nicht.
  const cached = [], full = [];
  for (let i = 0; i < 4; i++) for (const [on, list] of [[true, cached], [false, full]]) { cache.setShadowCache(on); await costs(1); list.push(...await costs(8)); }
  cache.setShadowCache(true);
  return { steps, maps: whole.map((d, i) => depthApart(held[i], d)), ...apart(got, wanted), noise, draws: [cached, full].map((c) => median(c.map((x) => x[0]))), ms: [cached, full].map((c) => median(c.map((x) => x[1]))) };
}, [run, Boolean(args.gegenprobe)]);

const open = async (query) => {
  const { page, errors, info } = await openPage(browser, `${server.base}index.html?ui=0&title=0&quality=hoch&gfx=output:1080p,upscale:native&kanten=aus&backend=${backend}&${query}`, { width: 1920, height: 1080, timeout: 180_000 });
  if (!info) throw new Error(errors.join("; "));
  await page.evaluate(() => window.__spiel.game.warmup.done);
  await page.evaluate(() => {
    window.__draws = 0;
    for (const type of [globalThis.GPURenderPassEncoder, globalThis.WebGL2RenderingContext]) for (const name of ["draw", "drawIndexed", "drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
      const original = type?.prototype[name];
      if (original) type.prototype[name] = function (...a) { window.__draws++; return original.apply(this, a); };
    }
    window.__spiel.game.freeze(0);
  });
  return { page, errors };
};
const report = (what, { steps, maps, over, most, noise, draws, ms }, wanted) => {
  check(`${what}: Bild gleich`, over <= Math.max(SHARE, noise.over * 1.5), `${(over * 100).toFixed(4)} % über 2 Stufen, höchstens ${most} (Rauschen ${(noise.over * 100).toFixed(4)} %, ${noise.most})`);
  check(`${what}: Schattenkarten gleich`, maps.length > 0 && maps.every((m) => m.most === 0), maps.map((m) => `${(m.share * 100).toFixed(4)} % anders, höchstens ${m.most.toFixed(5)}`).join(" | "));
  check(`${what}: Weg`, steps[wanted] > 0, `${JSON.stringify(steps)}, Aufrufe je Bild ${draws[0]} statt ${draws[1]}, Rechenzeit im Skript ${ms[0].toFixed(1)} statt ${ms[1].toFixed(1)} ms`);
};
const flag = (page, name) => page.evaluate((f) => window.__spiel.game.ctx.host.runtime.setFlag(f), name);

try {
  const shop = await open("room=werkstatt");
  report("Werkstatt ruht", await compare(shop.page, 140), "bewegtes");
  await flag(shop.page, "werkstatt.presse-repariert");
  report("Werkstatt, Presse läuft", await compare(shop.page, 90), "bewegtes");
  // Türfahrt: Beide Räume stehen im Bild, die Tür schwenkt.
  await countPrograms(shop.page);
  await shop.page.evaluate(() => { const { game } = window.__spiel, { host, stage } = game.ctx, spots = stage.active.def.hotspots; game.freeze(undefined); host.runtime.dispatch({ type: "exit", target: Object.keys(spots).find((h) => spots[h].exit) }); });
  await shop.page.waitForFunction(() => window.__spiel.game.transit.active && !window.__spiel.game.transit.waiting, undefined, { timeout: 60_000 });
  await shop.page.evaluate(() => window.__spiel.game.freeze(0));
  for (const [i, frames] of [30, 60, 60].entries()) report(`Türfahrt ${i + 1}`, await compare(shop.page, frames), "bewegtes");
  const built = await shop.page.evaluate(() => window.__programs);
  check("Die Fahrt baut keine Programme", built === 0, `${built}`);
  check("Werkstatt ohne Fehler", shop.errors.length === 0, shop.errors.join("; ").slice(0, 300));
  await shop.page.close();
  const engine = await open("room=maschinenraum");
  await flag(engine.page, "maschinenraum.laeuft");
  report("Maschinenraum, Maschine läuft", await compare(engine.page, 240), "bewegtes");
  check("Maschinenraum ohne Fehler", engine.errors.length === 0, engine.errors.join("; ").slice(0, 300));
} catch (e) { check("Ablauf", false, e.message); } finally { await browser.close(); await server.close(); }
process.exit(failed ? 1 : 0);
