// Gemeinsame Bausteine der Programme: Zeit, Flugbahn, Strich mit Kern und Lichthof, weiche Kante gegen die Szene, Farbe
// glühender Teilchen. Farben sind mit der Deckung vormultipliziert: Alpha 0 heißt reines Licht, 1 deckt.
import { AddEquation, CustomBlending, DoubleSide, NodeMaterial, OneFactor, OneMinusSrcAlphaFactor, Vector2, type Node, type TextureNode } from "three/webgpu";
import { cameraProjectionMatrix, cameraProjectionMatrixInverse, exp, float, getViewPosition, mix, modelViewMatrix, screenUV, smoothstep, uniform, vec2, vec3, vec4 } from "three/tsl";
import type { Air } from "./ballistics.ts";

export type Shading = {
  time: Node<"float"> & { value: number };
  /** Zeit des vorigen Bildes. Steht die Szene oder springt sie, gleich `time`. */
  before: Node<"float"> & { value: number };
  /** Bis zum ersten Bild: Dann gibt es noch keine Zeit davor. */
  fresh: boolean;
  /** „Bewegung verringern“, wechselt weich zwischen 0 und 1: x jetzt, y im vorigen Bild */
  calm: Node<"vec2"> & { value: Vector2 };
  /** Stärke der Tiefenschärfe, 0 bis 1 */
  blur: Node<"float"> & { value: number };
  /** Breite eines Bildpunkts in 1 m Abstand, in m */
  pixel: Node<"float"> & { value: number };
  /** 1 weit vor der Szene, 0 dahinter. `viewZ` ist negativ, `range` die Tiefe des Übergangs in m. */
  soft(viewZ: Node<"float">, range: number | Node<"float">): Node<"float">;
  /** Tiefe der Szene am Bildpunkt als `viewZ`, negativ */
  sceneZ(): Node<"float">;
};

export function createShading(sceneDepth: TextureNode): Shading {
  // Über den Kehrwert der Projektion: Im Spiegelbild des Bodens liegt die Nahebene schräg (render/floorEye.ts).
  const sceneZ = () => (getViewPosition(screenUV, sceneDepth.sample(screenUV).r, cameraProjectionMatrixInverse) as unknown as Node<"vec3">).z;
  return {
    fresh: true, time: uniform(0), before: uniform(0), calm: uniform(new Vector2()), blur: uniform(0), pixel: uniform(0.001), sceneZ,
    soft: (viewZ, range) => viewZ.sub(sceneZ()).div(range).clamp(0, 1),
  };
}

/** Lage eines Teilchens `dt` Sekunden nach dem Anfang seines Abschnitts, wie `positionAt` in ballistics.ts */
export function flight(p: Node<"vec3">, v: Node<"vec3">, dt: Node<"float">, { lift, drag }: Air): Node<"vec3"> {
  const end = vec3(0, lift / drag, 0);
  return p.add(end.mul(dt)).add(v.sub(end).mul(float(1).sub(exp(dt.mul(-drag))).div(drag)));
}

export type Beam = { clip: Node<"vec4">; /** x entlang (m), y quer (m), z Länge (m), w halbe Breite des Kerns (m) */ shape: Node<"vec4">; viewZ: Node<"float">; /** Ausgleich, wenn der Kern schmaler als ein Bildpunkt wäre */ gain: Node<"float"> };

/**
 * Strich zwischen zwei Punkten, immer zur Kamera gedreht. `corner` −1 … 1. Das Viereck ist `halo`-mal so breit wie der
 * Kern, damit der Lichthof Platz hat. Der Kern wird nie schmaler als ein Bildpunkt, dafür entsprechend blasser: So
 * flimmert ein Funken nicht, wenn er fern ist.
 */
export function beam(shading: Shading, head: Node<"vec3">, tail: Node<"vec3">, radius: Node<"float">, halo: number, corner: Node<"vec2">): Beam {
  const a = modelViewMatrix.mul(vec4(tail, 1)).xyz.toVar(), b = modelViewMatrix.mul(vec4(head, 1)).xyz.toVar();
  const flat = b.xy.sub(a.xy), length = flat.length().toVar(), along = mix(vec2(1, 0), flat.div(length.max(1e-6)), length.greaterThan(1e-5).select(1, 0)).toVar();
  const least = b.z.negate().mul(shading.pixel).mul(0.75), core = radius.max(least).toVar(), wide = core.mul(halo).toVar();
  const s = mix(wide.negate(), length.add(wide), corner.x.mul(0.5).add(0.5)).toVar(), d = corner.y.mul(wide).toVar();
  const spot = vec3(a.xy.add(along.mul(s)).add(vec2(along.y.negate(), along.x).mul(d)), mix(a.z, b.z, s.div(length.max(1e-6)).clamp(0, 1)));
  return { clip: cameraProjectionMatrix.mul(vec4(spot, 1)), shape: vec4(s, d, length, core), viewZ: spot.z, gain: radius.div(core) };
}

/** Kern und Lichthof eines Strichs, 1 in der Mitte. Der Kern wird zum Ende hin schmal, der Rand läuft auf 0. */
export function beamProfile(shape: Node<"vec4">, halo: number): Node<"float"> {
  const { x: s, y: d, z: length, w: core } = shape;
  const at = s.div(length.max(1e-6)).clamp(0, 1), off = vec2(s.sub(s.clamp(0, length)), d).length().div(core);
  const thin = mix(float(0.35), float(1), at), edge = off.div(halo).oneMinus().clamp(0, 1);
  return exp(off.div(thin).pow2().mul(-1.4)).mul(mix(float(0.25), float(1), at)).add(edge.pow(3).mul(0.05).mul(at));
}

/** Farbe eines glühenden Teilchens bei Hitze 1 (fast weiß) bis 0 (dunkelrot, aus). Linear, über 1 heißt heller als Weiß. */
export function heatColor(heat: Node<"float">): Node<"vec3"> {
  const red = vec3(0.55, 0.035, 0.004), orange = vec3(1, 0.24, 0.025), gold = vec3(1, 0.55, 0.14), white = vec3(1, 0.86, 0.6);
  const c = mix(mix(mix(red, orange, smoothstep(0.05, 0.4, heat)), gold, smoothstep(0.35, 0.75, heat)), white, smoothstep(0.75, 1, heat));
  return c.mul(heat.pow2());
}

/** Material eines Effekts im Durchgang „glow“: eigene Lage, eigene Farbe, keine Lichter. */
export function glowMaterial(name: string, clip: Node<"vec4">, color: Node<"vec4">): NodeMaterial {
  const m = new NodeMaterial();
  Object.assign(m, {
    name, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, toneMapped: false, fog: false, lights: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  });
  m.vertexNode = clip;
  m.fragmentNode = color;
  return m;
}

/** Größe eines Bildpunkts in 1 m Abstand aus Bildwinkel (Grad) und Zeilenzahl */
export const pixelAt = (fovDeg: number, size: Vector2) => (2 * Math.tan((fovDeg * Math.PI) / 360)) / size.y;

/** So lange (s) dauert der Wechsel zu „Bewegung verringern“ und zurück. */
export const CALM_SEC = 2;
/**
 * Stellt Zeit und Ruhe für das nächste Bild. Im ersten Bild hat sich nichts bewegt, und die Ruhe gilt sofort ganz. Danach wächst die Zeit im Spiel je Bild
 * um höchstens 0,1 s (`MAX_STEP` in startGame.ts), auch nach einer Pause. Größere Sprünge macht nur, wer die Zeit selbst stellt, sie zählen wie ein erstes Bild.
 */
export function advance(shading: Shading, now: number, still: boolean): void {
  const { time, before, calm: { value: calm } } = shading, dt = now - time.value, jump = shading.fresh || Math.abs(dt) >= 0.2, goal = still ? 1 : 0, most = Math.max(0, dt) / CALM_SEC;
  shading.fresh = false;
  before.value = jump ? now : time.value;
  time.value = now;
  const next = jump ? goal : calm.x + Math.min(Math.max(goal - calm.x, -most), most);
  calm.set(next, jump ? next : calm.x);
}
