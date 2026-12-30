// Stilprobe: Figuren und Modelle lösen sich auf (FA-E-91). Aufruf: viewer.html?scene=aufloesung&ziel=figur. Jede Ansicht ist ein Stand
// (0 bis 1), der Lauf spielt bis dorthin und hält an. Er läuft nur vorwärts: Wer zurück will, lädt neu.
// ziel=figur (figur=<id>), nah (Ausschnitt am Knochen knochen=<name>, ohne Vorgabe), modell (asset=<id>). heil=1: dasselbe Ziel ohne
// Vorbereitung, zum Vergleich mit Stand 0.
// Dazu yaw, clip, quality, backend.
import { exposePage } from "../../render/pageHook.ts";
import { isQualityName } from "../../render/quality.ts";
import { createSubject, type Kind } from "../dissolveSubject.ts";
import { createFigureStage, type FigureStage } from "../figureStage.ts";

/** Dauer von heil bis weg (s) und Vorlauf */
const SEC = { figur: 7, nah: 6, modell: 7 }, LEAD = 0.6, FRAME = 1 / 60;
const STANDS = ["0", "0.2", "0.4", "0.7", "1"] as const;
type Target = keyof typeof SEC;
type Part = { info: object; output: [number, number]; render(): void; update(level: number, seconds: number, was: number): void; stage: FigureStage };

function options() {
  const query = new URLSearchParams(location.search), read = (key: string, or: string) => query.get(key) ?? or, target = read("ziel", "figur"), quality = read("quality", "hoch");
  if (!Object.hasOwn(SEC, target)) throw new Error(`ziel=${target}: Es gibt ${Object.keys(SEC).join(", ")}`);
  if (!isQualityName(quality)) throw new Error(`Unbekannte Stufe: ${quality}`);
  const bone = read("knochen", ""), whole = read("heil", "0") === "1";
  if (target === "nah" && !bone) throw new Error("ziel=nah zeigt einen Ausschnitt einer Figur. Sag dazu, an welchem Knochen er liegt: knochen=<name>. Die Namen, die jede Figur hat, stehen in tools/check/figureRules.ts.");
  if (target === "nah" && whole) throw new Error("heil=1 zeigt das ganze Ziel und geht nur mit ziel=figur oder ziel=modell.");
  return { read, bone, whole, target: target as Target, quality, webgl: read("backend", "webgpu") === "webgl" };
}

async function open({ read, bone, whole, target, quality, webgl }: ReturnType<typeof options>): Promise<Part> {
  const stage = await createFigureStage({ quality, webgl }), id = target === "modell" ? read("asset", "brunnen") : read("figur", "unbekannte-person");
  const subject = await createSubject({ kind: target as Kind, id, bone, whole, turn: (Number(read("yaw", target === "nah" ? "35" : "22")) * Math.PI) / 180, clip: read("clip", "idle") }, stage);
  subject.aim(stage.camera);
  const pipeline = stage.openPipeline();
  return { info: stage.info, output: stage.output, stage, render: () => pipeline.render(), update: (level, seconds, was) => subject.update(level, seconds, was) };
}

async function start() {
  const asked = options(), part = await open(asked), sec = SEC[asked.target];
  let seconds = 0, goal: number | undefined;
  const levelAtTime = (s: number) => Math.min(1, Math.max(0, (s - LEAD) / sec));
  const step = (dt: number) => { const was = seconds; seconds += dt; part.update(levelAtTime(seconds), seconds, was); };
  /** Rechnet ohne zu zeichnen bis zu dieser Zeit vor */
  const advance = (to: number) => { while (seconds + FRAME * 0.5 < to) step(Math.min(FRAME, to - seconds)); };
  for (let i = 0; i < 4; i++) { step(0); part.render(); await new Promise(requestAnimationFrame); }
  let last = performance.now(), playing = false;
  const loop = (now: number) => {
    if (!playing) { step(goal === undefined ? Math.min(0.1, (now - last) / 1000) : 0); part.render(); }
    last = now;
    requestAnimationFrame(loop);
  };
  if (new URLSearchParams(location.search).get("ui") === "0") goal = 0;
  requestAnimationFrame(loop);
  return {
    ...part, quality: asked.quality,
    stand(value: string) { goal = Number(value); advance(LEAD + sec * goal + (goal === 1 ? 2.5 : 0)); },
    /** `frames` Bilder mit 60 je Sekunde, jedes gezeichnet. Bleibt auf dem letzten stehen. */
    async play(from: number, frames: number) { playing = true; goal = 0; advance(from); for (let i = 0; i < frames; i++) { step(FRAME); part.render(); await new Promise(requestAnimationFrame); } },
    resume() { playing = false; },
  };
}

export function run(): void {
  let app: Awaited<ReturnType<typeof start>> | undefined;
  const ready = start().then((a) => { app = a; }, (e: unknown) => { document.getElementById("info")!.textContent = `Fehler: ${e instanceof Error ? e.message : String(e)}`; throw e; });
  const need = () => { if (!app) throw new Error("Seite ist noch nicht bereit"); return app; };
  exposePage({
    ready, views: STANDS, info: () => ({ ...(need().info as ReturnType<NonNullable<Window["__k3d"]>["info"]>), output: need().output, quality: need().quality }),
    setView: (v) => { need().resume(); need().stand(v); }, play: (from, frames) => need().play(from, frames),
    async settle(frames) { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); },
  });
  (window as unknown as { __aufloesung?: () => unknown }).__aufloesung = () => need().stage;
}
