// Flüssigkeiten in Bewegung. Alles fährt denselben Weg: gehen, anhalten, stehen, winken.
// viewer.html?scene=fluessigkeit                 Probegefäße: drei Füllstände, halb gemischt, kantige Flasche
// viewer.html?scene=fluessigkeit&gefaess=vita    zweimal Vita, vorn (links) wie im Clip, dahinter gerechnet (`rechts=pendel`: nur die Bewegung)
// Weitere Schalter: quality, backend, ruhig=1 („Bewegung verringern“), mischen=0…1, ruehren=0…1, glow. Ansichten: --view all
import { Box3, BoxGeometry, Group, LatheGeometry, Mesh, PerspectiveCamera, Vector2, Vector3, type Object3D } from "three/webgpu";
import vitaSpec from "../../../world3d/figuren/vita.json";
import { createLibrary, type Library } from "../../materials/library.ts";
import { exposePage } from "../../render/pageHook.ts";
import { createPipeline } from "../../render/pipeline.ts";
import { isQualityName, QUALITY } from "../../render/quality.ts";
import { createRenderer, setOutputSize } from "../../render/renderer.ts";
import { createCharacterRig, figureSchema } from "../../world/characterRig.ts";
import { createLiquid } from "../../world/liquids.ts";
import { loadAsset } from "../asset.ts";
import { liquidSwitch } from "../figure.ts";
import { createStage } from "../stage.ts";

/** Anhalten zwischen diesen Zeiten, Winken ab `wave`, danach von vorn. */
const STOP = [1.8, 2.05] as const, WAVE = 4.2, END = 7.2, FRAME = 1 / 60;
const spec = figureSchema.parse(vitaSpec), potion = spec.liquids![0]!, juiceSlosh = potion.slosh;

/** Gefahrene Strecke bei Gehtempo `speed`: gleichmäßig, dann in 0,25 s zum Stehen. */
function distance(t: number, speed: number): number {
  const [from, to] = STOP, late = Math.min(Math.max(0, t - from), to - from);
  return speed * (Math.min(t, from) + late - (late * late) / (2 * (to - from)));
}

const viewsOf = (count: number) => ["alle", ...Array.from({ length: count }, (_, i) => `nah-${i + 1}`)];

type Actor = { root: Object3D; focus(): Vector3; restart(): void; update(dt: number, t: number): void };

/** Rundkolben und Flasche aus einem Profil: außen Glas, innen die Flüssigkeit als volles Innenmaß. */
function vessel(library: Library, kind: "kolben" | "flasche", fill: number, glow: number, calm: boolean, mixed: [number, number]): Actor {
  const root = new Group(), wall = 0.0032, profile = [0, ...Array.from({ length: 26 }, (_, i) => (i + 1) / 26)].map((k) => { const a = k * 2.62; return new Vector2(Math.sin(a) * 0.045, -Math.cos(a) * 0.045); });
  const round = (inner: number, neck: boolean) => new LatheGeometry([...profile.map((p) => p.clone().multiplyScalar((0.045 - inner) / 0.045)), ...(neck ? [new Vector2(0.021, 0.055), new Vector2(0.02, 0.085), new Vector2(0.026, 0.09)] : [new Vector2(0, 0.0395 - inner)])], 64);
  const glass = new Mesh(kind === "kolben" ? round(0, true) : new BoxGeometry(0.07, 0.11, 0.05), library.get("glas")), juice = new Mesh(kind === "kolben" ? round(wall, false) : new BoxGeometry(0.07 - 2 * wall, 0.11 - 2 * wall, 0.05 - 2 * wall), library.liquid("leuchten-gruen", "schnitt"));
  juice.name = "inhalt"; juice.userData.glow = glow;
  root.add(juice, glass);
  const liquid = createLiquid(root, { node: "inhalt", shape: "schnitt", fill, slosh: juiceSlosh, second: "leuchten-orange" }, { calm: () => calm }), x = root.position;
  liquid.set({ mix: mixed[0], stir: mixed[1] });
  let home: Vector3 | undefined;
  return {
    root, focus: () => root.getWorldPosition(new Vector3()),
    restart() { home ??= x.clone(); liquid.reset(); },
    update(dt, t) {
      const w = Math.max(0, t - WAVE), on = Math.min(1, w * 3) * Math.min(1, Math.max(0, END - 0.6 - t) * 3);
      x.copy(home!); x.x -= distance(t, 0.96); x.x += 0.07 * Math.sin(w * 8.5) * on; x.y += 0.008 * Math.abs(Math.sin(t * Math.PI / 0.55)) * (t < STOP[1] ? 1 : 0);
      root.rotation.z = -0.35 * Math.sin(w * 8.5) * on;
      root.updateMatrixWorld(true);
      liquid.update(dt);
    },
  };
}

async function vita(library: Library, mode: "alt" | "pendel" | "neu", calm: boolean): Promise<Actor> {
  const asset = await loadAsset("vita", library), root = asset.root, rig = createCharacterRig(root, asset.clips, spec, { calm: () => calm });
  liquidSwitch(rig.liquids, library)(mode);
  const walk = asset.clips.find((c) => c.name === "walk")!, speed = (walk.userData.stride as number) / walk.duration;
  let home: Vector3 | undefined, clip = "";
  const play = (name: string, once = false) => { if (clip !== name) rig.play(name, { once, restart: once }); clip = name; };
  return {
    root, focus: () => rig.bones.get(potion.node)!.getWorldPosition(new Vector3()),
    restart() { home ??= root.position.clone(); root.position.copy(home); clip = "walk"; rig.play("walk", { fade: 0, restart: true }); rig.settle(); },
    update(dt, t) {
      root.rotation.y = -Math.PI / 2;
      root.position.copy(home!).x -= distance(t, speed);
      play(t < STOP[0] + 0.1 ? "walk" : t < WAVE ? "idle" : "winken", t >= WAVE);
      rig.update(dt);
    },
  };
}

async function start() {
  const q = new URLSearchParams(location.search), canvas = document.getElementById("view") as HTMLCanvasElement, name = q.get("quality") ?? "hoch", figures = q.get("gefaess") === "vita", right = q.get("rechts") ?? "neu", calm = q.get("ruhig") === "1";
  if (!isQualityName(name)) throw new Error(`Unbekannte Stufe: ${name}`);
  if (right !== "neu" && right !== "pendel") throw new Error(`rechts=${right}: Es gibt neu und pendel`);
  const { renderer, info } = await createRenderer({ canvas, forceWebGL: q.get("backend") === "webgl" }), library = createLibrary(), glow = Number(q.get("glow") ?? 1), stir = Number(q.get("ruehren") ?? 0);
  const make = (kind: "kolben" | "flasche", fill: number, mix = 0) => vessel(library, kind, fill, glow, calm, [mix, stir]);
  const actors = figures ? await Promise.all([vita(library, "alt", calm), vita(library, right, calm)]) : [make("kolben", 0.25), make("kolben", 0.5), make("kolben", 0.8), make("kolben", 0.6, Number(q.get("mischen") ?? 0.5)), make("flasche", 0.6)];
  // Zwei Figuren gehen hintereinander, Gefäße nebeneinander
  actors.forEach((a, i) => { if (figures) a.root.position.set(1.4 + i * 0.9, 0, 0); else a.root.position.set(0.9 + (i - 2) * 0.13, 0.05, 0); });
  const box = figures ? new Box3(new Vector3(-0.7, 0, -0.4), new Vector3(2.7, 1.65, 0.4)) : new Box3(new Vector3(-1.2, 0, -0.1), new Vector3(1.2, 0.2, 0.1)), stage = createStage(renderer, box, figures);
  stage.setLight("raum", true);
  stage.scene.add(...actors.map((a) => a.root));

  const camera = new PerspectiveCamera(28, 16 / 9, 0.02, 60), views = viewsOf(actors.length), output: [number, number] = [0, 0];
  let view = "alle", seconds = 0, frozen = false;
  const aim = () => {
    const near = Number(view.slice(4)), spots = near ? [actors[near - 1].focus()] : actors.map((a) => (figures ? a.root.getWorldPosition(new Vector3()).setY(0.85) : a.focus())), at = spots.reduce((s, p) => s.add(p), new Vector3()).divideScalar(spots.length);
    // Nah folgt die Kamera dem Gefäß, dann sieht man allein, wie sich die Oberfläche neigt. Von schräg oben, sonst ist sie ein Strich.
    const away = near ? (figures ? 0.62 : 0.42) : figures ? 4.4 : 1.55;
    camera.position.copy(at).add(new Vector3(0, near ? 0.34 : 0.25, near ? 0.94 : 0.97).multiplyScalar(away));
    camera.lookAt(at);
  };
  const resize = () => { output[0] = canvas.clientWidth; output[1] = canvas.clientHeight; setOutputSize(renderer, ...output); camera.aspect = output[0] / output[1]; camera.updateProjectionMatrix(); };
  resize();
  window.addEventListener("resize", resize);
  const pipeline = createPipeline({ renderer, scene: stage.scene, camera, quality: { ...QUALITY[name], renderScale: 1, godrays: null, dof: false } });

  const step = (dt: number) => { seconds += dt; for (const a of actors) a.update(dt, seconds); };
  const restart = () => { seconds = 0; for (const a of actors) { a.restart(); a.update(0, 0); } };
  /** Rechnet den Weg bis `to` neu, damit jedes Bild für sich stimmt. */
  const jump = (to: number) => { restart(); const n = Math.round(to / FRAME); for (let i = 0; i < n; i++) step(to / n); };
  restart();
  const frame = (dt: number) => { if (seconds + dt > END) restart(); step(dt); aim(); pipeline.render(); };
  for (let i = 0; i < 3; i++) { frame(0); await new Promise(requestAnimationFrame); }
  let last = performance.now();
  const loop = (now: number) => { frame(frozen ? 0 : Math.min(0.1, (now - last) / 1000)); last = now; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return {
    info: () => ({ ...info, output, quality: name }), views,
    setView(v: string) { if (!views.includes(v)) throw new Error(`Unbekannte Ansicht: ${v}. Es gibt: ${views.join(", ")}`); view = v; },
    setTime(s: number) { frozen = true; jump(s); },
  };
}

export function run(): void {
  let app: Awaited<ReturnType<typeof start>> | undefined;
  const ready = start().then((a) => { app = a; }, (e: unknown) => { document.getElementById("info")!.textContent = `Fehler: ${e instanceof Error ? e.message : String(e)}`; throw e; });
  const need = () => { if (!app) throw new Error("Seite ist noch nicht bereit"); return app; };
  exposePage({
    ready, views: viewsOf(new URLSearchParams(location.search).get("gefaess") === "vita" ? 2 : 5), info: () => need().info(), setView: (v) => need().setView(v), setTime: (s) => need().setTime(s),
    async settle(frames) { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); },
  });
}
