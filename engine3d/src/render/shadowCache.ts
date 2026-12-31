// Zeichnet eine Schattenkarte nur so weit neu, wie sich etwas geändert hat. Ruhendes liegt als Kopie der Tiefe daneben (die
// Ruhekarte). Bewegt sich etwas, kommt die Kopie zurück in die Karte, und nur Bewegtes wird darüber gezeichnet. Der Shader
// liest immer dieselbe Karte. Was ruht, sagt casters.ts. Lampen und Plätze kennt diese Datei nicht (features/light/cachedShadow.ts).
import { DepthTexture, Matrix4, type Camera, type RenderTarget, type Scene, type WebGPURenderer } from "three/webgpu";
import { COVER_LAYER } from "./casterCovers.ts";
import { createCasterWatch, MOVING_LAYER, REST_LAYER, type CasterState, type CasterWatch } from "./casters.ts";

/** Was für eine Karte in diesem Bild gezeichnet wurde: nichts, Bewegtes über die Ruhekarte, alles mit neuer Ruhekarte, alles ohne sie */
export type ShadowStep = "nichts" | "bewegtes" | "alles" | "direkt";
export type ShadowJob = { renderer: WebGPURenderer; scene: Scene; /** Schattenkamera, ihre Ebenen stehen auf denen des Bildes */ eye: Camera; map: RenderTarget; /** Welt → Karte */ matrix: Matrix4; frameId: number };
export type ShadowCache = { draw(job: ShadowJob): ShadowStep; /** Beim nächsten Bild alles neu */ invalidate(): void };

type Rest = { texture: DepthTexture; owner: object | undefined; /** letztes Bild, in dem der Besitzer sie brauchte */ used: number };
/** So viele Ruhekarten gibt es: der Raum und der Nachbar während der Fahrt. Bei 2048² sind es je 16 MB. */
const RESTS = 2;
/** Nach so vielen Bildern ohne Gebrauch darf eine andere Lampe die Ruhekarte haben. */
const IDLE = 10;

let enabled = true, direct = 0, epoch = 0, broken = false;
const rests: Rest[] = [], watches = new WeakMap<Scene, { watch: CasterWatch; frameId: number; looks: number; state: CasterState }>();

/** `schatten=immer`: jede Karte jedes Bild ganz, zum Vergleichen und Messen */
export function setShadowCache(on: boolean): void { enabled = on; epoch++; }
/** Nach dem Einsetzen und Entfernen eines Raums: Jede Lampe zeichnet beim nächsten Mal alles neu. */
export function invalidateShadows(): void { epoch++; }
/** Zeichnet in `run` alles in jede Karte und merkt sich nichts. Für das Aufwärmen, dort liegt nur eine Portion der Netze im Bild. */
export function withoutShadowCache<T>(run: () => T): T {
  direct++;
  try { return run(); } finally { direct--; epoch++; }
}
/** Läuft gerade das Aufwärmen? Dann zeichnen auch dunkle Lampen ihre Karte. */
export const isWarmingShadows = (): boolean => direct > 0;
let borrowed = false;
/** Zeichnet in `run` mit den Karten, wie sie sind. Für ein zweites Auge im selben Bild (floorMirror.ts): three zeichnete sie sonst je Kamera neu. */
export function borrowShadows(run: () => void): void {
  borrowed = true;
  try { run(); } finally { borrowed = false; }
}
export const isBorrowingShadows = (): boolean => borrowed;
/** Wie oft welcher Weg genommen wurde, über alle Lampen seit dem Laden. Für Messungen und Tests. */
export const shadowSteps: Record<ShadowStep, number> = { nichts: 0, bewegtes: 0, alles: 0, direkt: 0 };

/** Einmal je Bild für die ganze Szene, egal welche Lampe zuerst fragt */
function look(scene: Scene, frameId: number) {
  let w = watches.get(scene);
  if (!w) { const watch = createCasterWatch(); watches.set(scene, (w = { watch, frameId, looks: 0, state: watch.look(scene) })); }
  else if (w.frameId !== frameId) { w.frameId = frameId; w.looks++; w.watch.look(scene); }
  return w;
}

function claim(owner: object, map: DepthTexture, now: number): Rest | undefined {
  let rest = rests.find((r) => r.owner === owner) ?? rests.find((r) => !r.owner || now - r.used > IDLE || r.used > now);
  if (!rest && rests.length < RESTS) rests.push((rest = { texture: new DepthTexture(1, 1), owner, used: now }));
  if (!rest) return undefined;
  const { width, height } = map.image as { width: number; height: number }, { texture } = rest, size = texture.image as { width: number; height: number };
  if (size.width !== width || size.height !== height || texture.type !== map.type || texture.format !== map.format) {
    texture.dispose();
    rest.texture = new DepthTexture(width, height, map.type);
    rest.texture.format = map.format;
    rest.texture.name = "Schatten / Ruhekarte";
  }
  rest.owner = owner;
  return rest;
}

export function createShadowCache(): ShadowCache {
  const me = {}, at = new Matrix4();
  /** Wofür die Ruhekarte gilt */
  let rest: Rest | undefined, seen = { epoch: -1, rest: -1, moving: -1, width: 0 }, known = false, turning = false;
  const paint = ({ renderer, scene, eye }: ShadowJob, layer?: number, over = false) => {
    const { mask } = eye.layers, { autoClear } = renderer;
    if (layer !== undefined) eye.layers.set(layer);
    else if (direct > 0) eye.layers.enable(COVER_LAYER); // nur das Programm, gezeichnet wird ein Dreieck ohne Fläche
    renderer.autoClear = !over;
    try { renderer.render(scene, eye); } finally { eye.layers.mask = mask; renderer.autoClear = autoClear; }
  };
  const all = (job: ShadowJob): ShadowStep => { rest = undefined; paint(job); return "direkt"; };

  const step = (job: ShadowJob): ShadowStep => {
    const { renderer, scene, eye, map, matrix, frameId } = job, depth = map.depthTexture;
    if (!enabled || broken || direct > 0 || !depth || !(eye.layers.mask & 1)) return all(job);
    const { state, looks } = look(scene, frameId), moved = !at.equals(matrix), swings = moved && turning;
    at.copy(matrix);
    turning = moved && known;
    known = true;
    // Eine drehende Lampe hat jedes Bild andere Schatten, da lohnt keine Kopie.
    if (swings) return all(job);
    try {
      if (rest?.owner === me && !moved && seen.epoch === epoch && seen.rest === state.rest && seen.width === map.width) {
        rest.used = looks;
        if (seen.moving === state.moving) return "nichts";
        seen.moving = state.moving;
        renderer.copyTextureToTexture(rest.texture, depth);
        if (state.movers) paint(job, MOVING_LAYER, true);
        return "bewegtes";
      }
      rest = claim(me, depth, looks);
      if (!rest) return all(job);
      rest.used = looks;
      seen = { epoch, rest: state.rest, moving: state.moving, width: map.width };
      paint(job, REST_LAYER);
      renderer.copyTextureToTexture(depth, rest.texture);
      if (state.movers) paint(job, MOVING_LAYER, true);
      return "alles";
    } catch (e) {
      broken = true;
      console.warn(`shadow.cache-off: Die Schattenkarte lässt sich nicht kopieren, jede wird wieder ganz gezeichnet (${e instanceof Error ? e.message : String(e)})`);
      return all(job);
    }
  };
  return {
    invalidate() { rest = undefined; },
    draw(job) { const done = step(job); shadowSteps[done]++; return done; },
  };
}
