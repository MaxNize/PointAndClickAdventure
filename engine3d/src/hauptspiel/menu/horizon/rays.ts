// Lichtbahnen im Dunst: Das Licht fällt zwischen den Buchstaben hindurch und fächert sich im Himmel auf. Gezeichnet wird ein Streifen Licht
// in Höhe des Namens, aus dem die Buchstaben ausgeschnitten sind. Acht Durchgänge legen ihn vom Licht weg vergrößert über sich selbst, das
// sind 256 Abzüge für acht Bilder. Drei weitere drehen ihn ein wenig um das Licht: Die Sonne ist kein Punkt, deshalb laufen die Schatten im
// Dunst weich aus. Läuft nur, solange sich das Licht bewegt, und nie beim Laden. Die Bahnen sind Zierde: Ohne Zeichenfläche geht es ohne sie.
import { WORDMARK } from "../../brand/wordmark.ts";
import type { Light } from "./light.ts";

const PASSES = 8;
/** Vergrößerung über alle Durchgänge: So weit tragen die Bahnen, in Höhen des Namens */
const REACH = 7.5;
/** Bildpunkte der Fläche je Bildpunkt der Bahnen. Dunst ist weich, ein Drittel der Auflösung genügt. */
const COARSE = 3;
/** Das Licht steht knapp unter der Linie (in Versalhöhen), sonst liefen die Bahnen neben ihm waagerecht. */
const BELOW = 0.16;
/** So weit reicht die Sonne vom Licht aus gesehen nach beiden Seiten (Bogenmaß), je Drehung halb so viel */
const SPREAD = [0.052, 0.026, 0.013] as const;
/** Streulicht: Je weiter vom Licht, desto mehr füllt es die Schatten (Anteil des Wegs bis zum Rand, Deckkraft) */
const HAZE = [[0, 0], [0.22, 0.02], [0.5, 0.11], [0.78, 0.05], [1, 0]] as const;
/** Je Durchgang etwas mehr als die Hälfte, damit weit oben noch Licht ankommt */
const SHARE = 0.522;
const FALLOFF = [[0, 1], [0.1, 0.86], [0.3, 0.5], [0.62, 0.22], [1, 0]] as const;
const AIR = [[0, "#ffe6b4"], [0.13, "#ffbe72"], [0.32, "#ee8350"], [0.58, "#b0506099"], [1, "#6a3f8f40"]] as const;

/** Vergrößerung je Durchgang. Jeder verdoppelt die Zahl der Abzüge, deshalb verdoppelt sich ihr Abstand. */
export const zooms = (reach = REACH, passes = PASSES): number[] => Array.from({ length: passes }, (_, k) => reach ** (2 ** k / (2 ** passes - 1)));

type Sheet = { canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D };
function sheet(canvas = document.createElement("canvas")): Sheet | undefined {
  // Halbe Gleitkommazahlen, wo der Browser sie kennt: Sonst entstehen nach acht Durchgängen Stufen im Dunkeln.
  const pen = canvas.getContext("2d", { colorType: "float16" } as CanvasRenderingContext2DSettings);
  return pen ? { canvas, pen } : undefined;
}
export type Rays = { size(width: number, height: number, name: number): void; draw(light: Light): void };

const NONE: Rays = { size() {}, draw() {} };

export function createRays(target: HTMLCanvasElement): Rays {
  const shown = sheet(target), stencil = shown && sheet(), one = stencil && sheet(), two = one && sheet();
  if (!two) { console.warn("menu.no-canvas: Der Browser gibt keine Zeichenfläche her, das Menü bleibt ohne Lichtbahnen"); return NONE; }
  const pages = [one, two] as const, steps = zooms(), outline = new Path2D(WORDMARK.letters.map((l) => l.d).join(""));
  let wide = 1, high = 1, name = 1;
  const cap = () => (name * WORDMARK.base) / WORDMARK.width;
  /** Streifen Licht hinter dem Namen, zählt nur über seine Deckkraft: von der Lichtquelle weg schwächer, darin fehlen die Buchstaben */
  const source = ({ pen, canvas }: Sheet, x: number) => {
    const glow = pen.createRadialGradient(x, high, 0, x, high, name * 0.56), soft = pen.createLinearGradient(0, high - cap() * 1.5, 0, high - cap() * 0.9);
    for (const [at, light] of FALLOFF) glow.addColorStop(at, `rgb(255 255 255 / ${light})`);
    pen.globalCompositeOperation = "copy"; pen.globalAlpha = 1; pen.fillStyle = glow; pen.fillRect(0, 0, canvas.width, canvas.height);
    soft.addColorStop(0, "#000"); soft.addColorStop(1, "#0000");
    pen.globalCompositeOperation = "destination-out"; pen.fillStyle = soft; pen.fillRect(0, 0, canvas.width, high - cap() * 0.9); pen.drawImage(stencil.canvas, 0, 0);
  };
  /** Legt ein Blatt noch einmal über sich, um das Licht gedreht oder von ihm weg vergrößert */
  const layer = ({ pen }: Sheet, from: Sheet, share: number, [x, y]: readonly [number, number], [turn, zoom]: readonly [number, number], how: GlobalCompositeOperation) => {
    const c = Math.cos(turn) * zoom, s = Math.sin(turn) * zoom;
    pen.globalAlpha = share; pen.globalCompositeOperation = how; pen.setTransform(c, s, -s, c, x - c * x + s * y, y - s * x - c * y); pen.drawImage(from.canvas, 0, 0); pen.resetTransform();
  };
  const veil = (pen: CanvasRenderingContext2D, x: number) => {
    const haze = pen.createRadialGradient(x, high, 0, x, high, high);
    for (const [at, light] of HAZE) haze.addColorStop(at, `rgb(255 255 255 / ${light})`);
    pen.globalAlpha = 1; pen.globalCompositeOperation = "lighter"; pen.fillStyle = haze; pen.fillRect(0, 0, wide, high);
  };
  /** Farbe des Dunstes nach dem Abstand vom Licht: Gold, Glut, dann das Violett der Nacht */
  const tint = (pen: CanvasRenderingContext2D, x: number) => {
    const air = pen.createRadialGradient(x, high, 0, x, high, high * 1.25);
    for (const [at, tone] of AIR) air.addColorStop(at, tone);
    pen.globalCompositeOperation = "source-in"; pen.fillStyle = air; pen.fillRect(0, 0, wide, high);
  };
  return {
    size(width, height, letters) {
      wide = Math.max(1, Math.round(width / COARSE)); high = Math.max(1, Math.round(height / COARSE)); name = letters / COARSE;
      for (const { canvas } of [shown, stencil, ...pages]) { canvas.width = wide; canvas.height = high; }
      const k = name / WORDMARK.width;
      stencil.pen.setTransform(k, 0, 0, k, (wide - name) / 2, high - WORDMARK.base * k); stencil.pen.fill(outline);
    },
    draw({ x, power }) {
      if (power <= 0) { shown.pen.clearRect(0, 0, wide, high); return; }
      const at = wide / 2 + x * name, down = high + cap() * BELOW;
      let [from, to] = pages;
      source(from, at);
      for (const zoom of steps) { layer(to, from, SHARE, [0, 0], [0, 1], "copy"); layer(to, from, SHARE, [at, down], [0, zoom], "lighter"); [from, to] = [to, from]; }
      for (const turn of SPREAD) { layer(to, from, 0.5, [at, down], [turn, 1], "copy"); layer(to, from, 0.5, [at, down], [-turn, 1], "lighter"); [from, to] = [to, from]; }
      layer(shown, from, 1, [0, 0], [0, 1], "copy"); veil(shown.pen, at); tint(shown.pen, at);
    },
  };
}
