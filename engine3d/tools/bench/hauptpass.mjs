// Woraus besteht der Hauptpass? Schaltet im laufenden Spiel einzelne Teile um, ohne eine Datei zu ändern.
//   node tools/bench/hauptpass.mjs pruefen <raum> <fall,fall> [Optionen]   Abstand des Hauptpasses zu „basis“ und neue Programme. Keine Zeiten.
//   node tools/bench/hauptpass.mjs messen  <raum> <fall,fall> [Optionen]   GPU-Zeit je Fall, Median. Nur bei ruhigem Rechner, nur WebGPU.
// Fälle, mit + kombinierbar: basis (weder Überspringen noch Bewegung je Ecke), ueberspringen, tempo (Bewegung je Ecke),
//   ohne-blitz, ohne-lampen, ohne-schatten, ohne-spiegelung, ohne-bewegung, nur-geometrie.
//   ruhe (ruhende Netze behalten ihre Werte, in allen anderen Fällen rechnet jedes Netz).
//   Gegenproben, sie müssen anschlagen: falsch (überspringt zu viel), naiv (Summen entstehen erst im Zweig), ruhe-falsch (weckt kein Netz). Das Spiel selbst läuft mit ueberspringen+tempo+ruhe.
// Optionen: --blitz (der Blitz brennt), --view "x,y,z>x,y,z@fov" in Metern des Raums oder der Name einer festen Ansicht, --runden 4, --query "backend=webgl"
import { launch, openPage, parseArgs, startServer } from "../lib/browser.mjs";

const CASES = ["basis", "ueberspringen", "tempo", "falsch", "naiv", "ohne-blitz", "ohne-lampen", "ohne-schatten", "ohne-spiegelung", "ohne-bewegung", "nur-geometrie", "ruhe", "ruhe-falsch"];
/** Diese Fälle ändern das Bild nicht. Weicht einer ab, endet `pruefen` mit Fehler. */
const SAME = new Set(["basis", "ueberspringen", "tempo", "ruhe"]);
/** Bildpunkte, und Anteil der Werte, die WebGL2 um eine Stufe anders runden darf, beides wie in tools/check/steps/hauptpass.mjs */
const APART = 0.02, ROUNDED = 0.001;

/** Läuft im Browser. */
async function run({ mode, cases, rounds, blitz, view }) {
  const { game } = window.__spiel, { renderer, scene, camera, stage, pipeline } = game.ctx, { device, gl } = renderer.backend;
  // Dieselben Fassungen von three wie das Spiel, Vite hängt eine Nummer an die Adresse.
  const from = async (file, part) => import((await (await fetch(file)).text()).match(new RegExp(`from "([^"]*${part}[^"]*)"`))[1]);
  const T = await from("/src/render/highlight.ts", "three_webgpu"), t = await from("/src/materials/surface.ts", "three_tsl");
  const { skipLamps } = await import("/src/materials/skipLamps.ts"), { measure } = await import("/src/render/measure.ts"), { setCalm } = await import("/src/render/calmMeshes.ts");
  if (view) { window.__k3d.setView(view); await window.__k3d.settle(3); }
  // Die Schleife des Spiels meldet sich in jedem Bild neu an. Einmal verschluckt, steht sie. Danach geht der Aufruf wieder,
  // denn mit WebGL2 wartet three damit auf das Auslesen.
  const nextTick = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  await new Promise((go) => setTimeout(go, 200));
  window.requestAnimationFrame = nextTick;
  const { needsRefresh } = renderer._nodes, drawnOnce = new WeakMap();
  /** Gegenprobe: Ein Netz rechnet nur beim ersten Mal, danach nur noch das erste je Durchgang. */
  const neverWakes = (drawn) => {
    const id = renderer._nodes.nodeFrame.renderId, build = drawn.getNodeBuilderState(), full = needsRefresh.call(renderer._nodes, drawn), old = drawnOnce.has(drawn) && drawnOnce.get(build) === id;
    drawnOnce.set(drawn, id); drawnOnce.set(build, id);
    return old ? 0 : full;
  };
  const calm = (on) => { setCalm(on.has("ruhe") ? "an" : "aus"); renderer._nodes.needsRefresh = on.has("ruhe-falsch") ? neverWakes : needsRefresh; };
  const { nodeFrame } = renderer._nodes, next = () => {
    nodeFrame.update();
    // `time` in den Mustern (Wasser der Rotunde) zählt die echte Uhr. Zum Vergleichen steht sie.
    if (mode === "pruefen") { nodeFrame.time = 20; nodeFrame.deltaTime = 0; }
    renderer.info.reset();
  }, idle = () => device?.queue.onSubmittedWorkDone();
  let made = 0;
  for (const [o, name] of device ? [[GPUDevice.prototype, "createRenderPipeline"], [GPUDevice.prototype, "createRenderPipelineAsync"]] : [[gl, "linkProgram"]]) {
    const old = o[name];
    o[name] = function (...a) { made++; return old.apply(this, a); };
  }

  const pass = pipeline.scenePass, mrtFast = pass.getMRT(), group = stage.active.id, lamps = stage.lights(group), shadowed = lamps.filter((l) => l.castShadow);
  const flashes = []; stage.lamps.traverse((o) => { if (o.name === "blitz") flashes.push(o); }); // Lampen stehen neben der Szene
  const materials = new Set(); scene.traverse((o) => { for (const m of [o.material].flat()) if (m?.isRoomMaterial) materials.add(m); });
  const kept = new Map([...materials].map((m) => [m, { env: m.envNode, key: m.customProgramCacheKey() }]));
  const skipping = {
    aus() {},
    ueberspringen: skipLamps,
    naiv(model) { const { start } = model; skipLamps(model); model.start = start; },
    falsch(model) {
      const direct = model.direct.bind(model);
      model.direct = (input, b) => { t.If(t.normalView.dot(input.lightDirection).greaterThan(0.3), () => { direct(input, b); }); };
      skipLamps(model);
    },
  };
  // Je Weg der Bewegung ein eigener Satz von Zielen, sonst nähme three das alte Programm.
  const fast = t.velocity.setup, mrtSlow = t.mrt({ ...mrtFast.outputNodes }), mrtStill = t.mrt({ ...mrtFast.outputNodes, velocity: t.vec2(0) }), flat = new T.MeshBasicNodeMaterial({ color: 0x884422 });
  const apply = (name) => {
    const on = new Set(name.split("+")), way = ["falsch", "naiv", "ueberspringen"].find((x) => on.has(x)) ?? "aus", tempo = on.has("tempo") ? "tempo" : "";
    if (tempo) t.velocity.setup = fast; else delete t.velocity.setup; // darunter liegt der Weg von three
    calm(on);
    pass.setMRT(on.has("ohne-bewegung") ? mrtStill : tempo ? mrtFast : mrtSlow);
    const want = on.has("ohne-lampen") ? [] : on.has("ohne-blitz") ? lamps.filter((l) => l.name !== "blitz") : lamps;
    if (stage.lights(group).length !== want.length) stage.setLights(group, want);
    for (const l of shadowed) l.castShadow = !on.has("ohne-schatten");
    for (const m of materials) {
      const { env, key } = kept.get(m);
      m.envNode = on.has("ohne-spiegelung") ? null : env;
      m.limitLamps = skipping[way];
      m.customProgramCacheKey = () => key + way + tempo;
      m.needsUpdate = true;
    }
    scene.overrideMaterial = on.has("nur-geometrie") ? flat : null;
  };

  const rest = { at: camera.position.clone(), to: camera.quaternion.clone(), fov: camera.fov };
  let burning = blitz;
  const hold = (shift = 0) => {
    camera.position.copy(rest.at); camera.position.x += shift; camera.quaternion.copy(rest.to);
    if (camera.fov !== rest.fov) { camera.fov = rest.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    // Wieder ausschalten muss es auch diese Zeile: Blitze anderer Räume setzt das Spiel nicht zurück, sie fielen weiter auf die Figuren.
    if (blitz || mode === "pruefen") for (const l of flashes) l.intensity = burning ? 16 : 0;
  };
  const out = [];
  if (mode === "messen") {
    if (view || blitz) game.setShot(() => hold()); else game.setShot(undefined);
    const got = Object.fromEntries(cases.map((c) => [c, []])), middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
    for (let k = 0; k < rounds; k++) for (const c of k % 2 ? [...cases].reverse() : cases) {
      apply(c);
      const m = await measure(renderer, (ms) => game.step(ms / 1000), { mode: "ausgelastet", frames: 60, warmup: 15, perPass: true });
      got[c].push(m.passes.Hauptpass.median);
    }
    for (const c of cases) out.push({ name: c, text: `${middle(got[c]).toFixed(2)} ms (${got[c].map((x) => x.toFixed(2)).join(" ")})` });
    return out;
  }

  // Angehaltene Zeit: Jeder Fall rechnet genau dieselben Bildpunkte. Die Kantenglättung versetzt das Bild in einer Folge von
  // 32 Schritten, jede Aufnahme dauert eine ganze Folge. Im letzten Bild rückt die Kamera, und die Figuren gehen: Lage und Gelenke.
  for (let i = 0; i < 30; i++) { next(); game.step(1 / 60); }
  game.freeze(20);
  const bones = [];
  stage.active.group.parent.traverse((o) => { if (o.isSkinnedMesh) for (const b of o.skeleton.bones) if (!bones.some((x) => x.b === b)) bones.push({ b, q: b.quaternion.clone(), p: b.position.clone() }); });
  scene.traverse((o) => { if (o.isSkinnedMesh) for (const b of o.skeleton.bones) if (!bones.some((x) => x.b === b)) bones.push({ b, q: b.quaternion.clone(), p: b.position.clone() }); });
  const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 0.08);
  let moved = false;
  game.setShot(() => { hold(moved ? 0.02 : 0); for (const { b, q, p } of bones) { b.quaternion.copy(q); b.position.copy(p); if (moved) { b.quaternion.multiply(turn); b.position.x += 0.004; } } });
  const target = pass.renderTarget, { width: W, height: H } = target, moves = target.textures.findIndex((x) => x.name === "velocity");
  const shoot = async () => {
    moved = false;
    for (let i = 0; i < 31; i++) { next(); game.step(0); await idle(); }
    moved = true; next(); game.step(0); await idle();
    const color = await renderer.readRenderTargetPixelsAsync(target, 0, 0, W, H, 0), velocity = await renderer.readRenderTargetPixelsAsync(target, 0, 0, W, H, moves);
    return { color: color.slice(), velocity: velocity.slice() };
  };
  const half = (h) => T.DataUtils.fromHalfFloat(h);
  const compare = (a, b) => {
    let unequal = 0, steps = 0, largest = 0, apart = 0, fastest = 0;
    for (let i = 0; i < a.color.length; i++) if (i % 4 !== 3 && a.color[i] !== b.color[i]) { unequal++; steps = Math.max(steps, Math.abs(a.color[i] - b.color[i])); largest = Math.max(largest, Math.abs(half(a.color[i]) - half(b.color[i]))); }
    const n = a.velocity.length / (W * H);
    for (let i = 0; i < a.velocity.length; i++) if (i % n < 2) {
      const x = half(a.velocity[i]);
      fastest = Math.max(fastest, Math.abs(x) * W / 2);
      // Das Ziel hat halbe Genauigkeit. Bei schneller Bewegung ist eine Stufe schon 0,06 Bildpunkte, so weit rundet jeder Unterschied.
      if (Math.abs(a.velocity[i] - b.velocity[i]) > 1) apart = Math.max(apart, Math.abs(x - half(b.velocity[i])) * W / 2);
    }
    return { share: unequal / (W * H * 3), steps, apart, text: `${unequal} Farbwerte anders (${(100 * unequal / (W * H * 3)).toFixed(4)} %), um höchstens ${largest.toFixed(4)}, ${steps} Stufen; Bewegung höchstens ${apart.toFixed(4)} von ${fastest.toFixed(1)} Bildpunkten daneben` };
  };
  apply("basis");
  const reference = await shoot();
  for (const name of ["basis", ...cases.filter((c) => c !== "basis")]) {
    const before = made;
    apply(name);
    const { text, ...rest } = compare(reference, await shoot()), built = made - before;
    // Danach geht der Blitz an oder aus: Das darf nichts übersetzen. Wieder eine ganze Folge, damit der Versatz weiter stimmt.
    const settled = made;
    burning = !blitz; moved = false;
    for (let i = 0; i < 32; i++) { next(); game.step(0); await idle(); }
    burning = blitz;
    out.push({ name, ...rest, text: `${text}; ${built} Programme beim Umschalten, ${made - settled} danach` });
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2), { blitz: "flag", view: "wert", runden: "wert", query: "wert" }), [mode, room, list = ""] = args._, cases = list.split(",");
  if (!["pruefen", "messen"].includes(mode) || !room) throw new Error("Aufruf: node tools/bench/hauptpass.mjs pruefen|messen <raum> <fall,fall>");
  for (const part of cases.flatMap((c) => c.split("+"))) if (!CASES.includes(part)) throw new Error(`Unbekannter Fall „${part}“. Es gibt: ${CASES.join(", ")}`);
  const server = await startServer(), browser = await launch();
  let failed = false;
  try {
    const query = `ui=0&quality=hoch&gfx=upscale:native&room=${room}${mode === "messen" ? "" : "&items=&flags="}${args.query ? `&${args.query}` : ""}`;
    const { page, errors, info } = await openPage(browser, `${server.base}index.html?${query}`, { width: 1920, height: 1080, timeout: 240_000 });
    if (info) {
      console.log(`${info.adapter} (${info.backend}), ${room}${args.blitz ? ", Blitz brennt" : ""}${args.view ? `, ${args.view}` : ""}`);
      for (const { name, text, share, steps, apart } of await page.evaluate(run, { mode, cases, rounds: Number(args.runden ?? 4), blitz: args.blitz === true, view: args.view })) {
        const wrong = mode === "pruefen" && name.split("+").every((c) => SAME.has(c)) && ((info.backend === "webgpu" ? steps > 0 : steps > 1 || share > ROUNDED) || apart > APART);
        failed ||= wrong;
        console.log(`${wrong ? "FEHLER " : ""}${name}: ${text}`);
      }
    }
    for (const e of new Set(errors)) { failed = true; console.error(`FEHLER ${e.slice(0, 400)}`); }
  } finally { await browser.close(); await server.close(); }
  return failed ? 1 : 0;
}

main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
