// Zugang für Werkzeuge: Bilder (tools/shots) über `exposePage`, Klicktest (e2e) über `window.__spiel`. Der Klicktest
// liest hier nur, wo etwas zu sehen ist, und klickt dann mit der echten Maus.
import { Vector3 } from "three/webgpu";
import { snapshotState, type StateSnapshot } from "@engine/core/runtime/state.ts";
import { measure } from "../render/measure.ts";
import { exposePage } from "../render/pageHook.ts";
import type { RoomFrame } from "../world/roomFrame.ts";
import { DEFAULT_OUTLINE } from "../world/roomShape.ts";
import type { Game } from "./startGame.ts";
import { playArea } from "./playArea.ts";
import { shotOf, viewsOf, type Shot } from "./views.ts";

/** Freie Ansicht „x,y,z>x,y,z@fov“ in raumlokalen Metern, für Nahaufnahmen */
function freeShot(name: string): Shot | undefined {
  const [from, rest] = name.split(">"), [to, fov] = (rest ?? "").split("@"), numbers = (t = "") => t.split(",").map(Number) as Shot["from"];
  const shot = { from: numbers(from), to: numbers(to), fov: Number(fov ?? 30) };
  return [shot.from, shot.to].every((v) => v.length === 3 && v.every(Number.isFinite)) && shot.fov > 0 ? shot : undefined;
}

export type TargetSize = { target: string; /** Anteil des Bildes */ share: number; width: number; height: number };
export type GameHandle = {
  /** `dialog`: nur die wählbaren Antworten */
  state(): StateSnapshot & { ended: boolean; busy: boolean; held: boolean; approaching: boolean; speech?: string; dialog: string[] };
  /** Klickpunkt im Fenster, an dem wirklich dieses Ziel getroffen wird. `undefined`, wenn es gerade nirgends zu treffen ist. */
  screenOf(target: string): { x: number; y: number } | undefined;
  /** Bildschirmpunkt zu einem Punkt des Grundrisses auf dem Boden */
  floor(x: number, y: number): { x: number; y: number } | undefined;
  /** Tastet das Bild ab und misst, wie groß jedes Klickziel darin ist. */
  targetSizes(step?: number): TargetSize[];
  /** Alle Klickziele des aktiven Raums, auch die gerade nicht im Bild sind */
  targets(): string[];
  /** Codes aller Fehlerereignisse des Kerns seit dem Start, dazu Befehle und Ereignisse zum Prüfen */
  errors: string[];
  commands: string[];
  /** Schickt Lio zu einem Punkt, nur für Messungen */
  walk(x: number, y: number): void;
  footsteps(): number;
  inCutscene(): boolean;
  /** Das laufende Spiel, nur zum Messen und für Nahaufnahmen (e2e/figures.mjs) */
  readonly game: Game;
};

declare global { interface Window { __spiel?: GameHandle } }

function createHandle(game: Game): GameHandle {
  const { ctx, actors, pickAt, toScreen } = game, { runtime } = ctx.host, { stage } = ctx;
  const errors: string[] = [], commands: string[] = [];
  let steps = 0;
  runtime.events.on("error", (e) => errors.push(e.code));
  ctx.host.onCommand((c) => commands.push(c.type));
  ctx.events.on("footstep", () => { steps++; });
  const objectOf = (target: string) => [...actors.targets(), ...stage.active.targets].find((o) => o.userData.target === target);
  return {
    game, errors, commands, walk: (x, y) => void runtime.dispatch({ type: "walkTo", point: [x, y] }), footsteps: () => steps, inCutscene: () => runtime.state.cutscenes.length > 0,
    state: () => ({
      ...snapshotState(runtime.state), ended: runtime.state.ended, busy: runtime.busy, held: ctx.host.held, approaching: runtime.approaching,
      ...(runtime.state.speech ? { speech: runtime.state.speech.text } : {}), dialog: (runtime.state.dialog?.options ?? []).filter((o) => !o.locked).map((o) => o.id),
    }),
    screenOf(target) {
      const o = objectOf(target);
      const middle = o && toScreen(o.getWorldPosition(new Vector3()));
      if (!middle) return undefined;
      const { x: x0, y: y0, width, height } = playArea.now, inside = (x: number, y: number) => x > x0 + 2 && y > y0 + 2 && x < x0 + width - 2 && y < y0 + height - 2;
      const hits = (x: number, y: number) => inside(x, y) && document.elementFromPoint(x, y)?.tagName === "CANVAS" && pickAt(x, y)?.target === target;
      // Mit Rand: Gleitet die Kamera noch ein paar Bildpunkte, trifft der Klick trotzdem dasselbe Ziel.
      const safe = (x: number, y: number) => hits(x, y) && [-10, 10].every((d) => hits(x + d, y) && hits(x, y + d));
      // Von der Mitte aus in Ringen suchen, falls davor etwas anderes liegt.
      for (const good of [safe, hits]) for (let r = 0; r <= 160; r += 8) for (let i = 0; i < (r ? 12 : 1); i++) {
        const a = (i / 12) * 2 * Math.PI, x = middle.x + r * Math.cos(a), y = middle.y + r * Math.sin(a);
        if (good(x, y)) return { x, y };
      }
      // Ragt das Ziel nur mit einem Rand ins Bild (Tür, wenn Lio links steht), das ganze Bild absuchen.
      for (let y = y0 + 6; y < y0 + height; y += 12) for (let x = x0 + width - 6; x > x0; x -= 12) if (hits(x, y)) return { x, y };
      return undefined;
    },
    targets: () => [...new Set([...actors.targets(), ...stage.active.targets].map((o) => o.userData.target as string))],
    floor: (x, y) => toScreen(stage.active.frame.toWorld([x, y])),
    targetSizes(step = 6) {
      const { now: area } = playArea, found = new Map<string, { n: number; x0: number; x1: number; y0: number; y1: number }>();
      for (let y = area.y + step / 2; y < area.y + area.height; y += step) for (let x = area.x + step / 2; x < area.x + area.width; x += step) {
        const target = pickAt(x, y)?.target;
        if (target === undefined) continue;
        const f = found.get(target) ?? { n: 0, x0: x, x1: x, y0: y, y1: y };
        found.set(target, { n: f.n + 1, x0: Math.min(f.x0, x), x1: Math.max(f.x1, x), y0: Math.min(f.y0, y), y1: y });
      }
      const total = (area.width / step) * (area.height / step);
      return [...found].map(([target, f]) => ({ target, share: f.n / total, width: f.x1 - f.x0 + step, height: f.y1 - f.y0 + step })).sort((a, b) => a.share - b.share);
    },
  };
}

/** Ansicht über die Kamera des Spiels legen */
function look({ ctx: { camera } }: Game, frame: RoomFrame, { from, to, fov }: Shot) {
  const at = ([x, y, z]: Shot["from"]) => frame.toWorld([x / 0.005, z / 0.005], y);
  camera.position.copy(at(from));
  camera.lookAt(at(to));
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
}

export function exposeGame(starting: Promise<Game>): void {
  let game: Game | undefined, shot: Shot | undefined;
  const need = () => { if (!game) throw new Error("Das Spiel ist noch nicht bereit"); return game; };
  const frames = async (n: number) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); };
  const ready = starting.then(async (g) => {
    game = g;
    window.__spiel = createHandle(g);
    g.setShot(() => { if (shot) look(g, g.ctx.stage.active.frame, shot); });
    // Bilder und Messungen warten auf alle Räume. Der Titel öffnet früher (main.tsx).
    await g.warmup.done;
    await frames(3);
  });
  exposePage({
    ready,
    info: () => ({ ...need().info, quality: need().ctx.settings.graphics.values.preset, output: need().output() }),
    get views() { return viewsOf(need().ctx.stage.active.def); },
    setView(name) {
      const { def, view, world, frame } = need().ctx.stage.active;
      shot = freeShot(name) ?? shotOf(name, { def, view, outline: world.frame.outline ?? DEFAULT_OUTLINE, floorAt: frame.floorAt });
      if (!shot && name !== "standard") throw new Error(`Unbekannte Ansicht in „${def.id}“: ${name}. Es gibt: ${viewsOf(def).join(", ")}`);
      if (!shot) window.dispatchEvent(new Event("resize"));
    },
    setTime: (seconds) => need().freeze(seconds),
    settle: frames,
    async measure(options) {
      if (options.mode !== "ausgelastet") throw new Error("Die Spielseite misst nur ausgelastet");
      // Die eigene Schleife des Spiels steht still, sonst liefen zwei nebeneinander.
      window.requestAnimationFrame = () => 0;
      const g = need();
      return measure(g.ctx.renderer, (dtMs) => g.step(dtMs / 1000), options);
    },
    async play(from, count) {
      need().freeze(from);
      for (let i = 0; i < count; i++) { await frames(1); need().step(1 / 60); }
      await frames(1);
    },
  });
}
