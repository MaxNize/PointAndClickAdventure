// Bildstimmung: Belichtung, Farbton, Kontrast und Sättigung als letzter Schritt der Bildkette, dazu die Werte für das
// Schwanken der Kamera (world/sway.ts). Nur Zahlen, kein eigener Durchgang, keine Farbtabelle: Stimmungen lassen sich so
// mischen, und ein Wechsel baut kein Programm. Welche Stimmung gilt, entscheidet features/mood. Anleitung: docs/effekte.md.
import { Color, Vector3, Vector4, type Node } from "three/webgpu";
import { Fn, If, max, mix, smoothstep, uniform, vec3, vec4 } from "three/tsl";
import type { Mood } from "../world/effects.ts";

export type Rgb = readonly [number, number, number];
export type SwayValues = { roll: number; drift: number; zoom: number; sec: number };
/** Eine Stimmung als Zahlen. Die Farben sind linear und haben Helligkeit 1, sie färben also, ohne heller oder dunkler zu machen. */
export type Grading = {
  exposure: number; tint: Rgb; shadows: Rgb; lights: Rgb; contrast: number; saturation: number;
  /** Farbton, der nicht verblasst, wie stark das gilt und wie weit er reicht (Grad) */
  keep: Rgb; keepShare: number; keepWidth: number;
  sway: SwayValues;
};

const WHITE: Rgb = [1, 1, 1];
export const NEUTRAL: Grading = { exposure: 1, tint: WHITE, shadows: WHITE, lights: WHITE, contrast: 1, saturation: 1, keep: WHITE, keepShare: 0, keepWidth: 45, sway: { roll: 0, drift: 0, zoom: 0, sec: 6 } };

const LUMA: Rgb = [0.2126, 0.7152, 0.0722], lumaOf = (c: Rgb) => c[0] * LUMA[0] + c[1] * LUMA[1] + c[2] * LUMA[2];
/** #rrggbb → linear mit Helligkeit 1. Weiß bleibt genau 1. */
function hue(hex: string | undefined): Rgb {
  if (hex === undefined || /^#f{6}$/i.test(hex)) return WHITE;
  const { r, g, b } = new Color(hex), l = Math.max(0.02, lumaOf([r, g, b]));
  return [r / l, g / l, b / l];
}

/** Werte aus stimmungen.json, was fehlt, bleibt neutral. */
export function gradingOf({ keep, sway, tint, shadows, lights, ...rest }: Mood): Grading {
  const numbers = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
  return { ...NEUTRAL, ...numbers, tint: hue(tint), shadows: hue(shadows), lights: hue(lights), ...(keep && { keep: hue(keep.color), keepShare: 1, keepWidth: keep.width }), sway: sway ?? NEUTRAL.sway };
}

/** Bei 0 und 1 und zwischen gleichen Werten genau, ohne Rundung: Nur dann ist „neutral“ wieder bildgleich. */
export const blend = (a: number, b: number, k: number) => (a === b ? a : a * (1 - k) + b * k);
const blendRgb = (a: Rgb, b: Rgb, k: number): Rgb => [blend(a[0], b[0], k), blend(a[1], b[1], k), blend(a[2], b[2], k)];

/** Zwischen zwei Stimmungen. Ohne ausgenommenen Farbton gilt der der anderen, und ohne Schwanken deren Umlauf. */
export function between(a: Grading, b: Grading, share: number): Grading {
  const k = Math.min(1, Math.max(0, share)), one = (key: "exposure" | "contrast" | "saturation" | "keepShare") => blend(a[key], b[key], k);
  if (k === 0) return a;
  if (k === 1) return b;
  const still = (s: SwayValues) => s.roll === 0 && s.drift === 0 && s.zoom === 0;
  const alone = a.keepShare === 0 ? b : b.keepShare === 0 ? a : undefined, moving = still(a.sway) ? b.sway : still(b.sway) ? a.sway : undefined;
  return {
    exposure: one("exposure"), contrast: one("contrast"), saturation: one("saturation"), keepShare: one("keepShare"),
    tint: blendRgb(a.tint, b.tint, k), shadows: blendRgb(a.shadows, b.shadows, k), lights: blendRgb(a.lights, b.lights, k),
    keep: alone?.keep ?? blendRgb(a.keep, b.keep, k), keepWidth: alone?.keepWidth ?? blend(a.keepWidth, b.keepWidth, k),
    sway: { roll: blend(a.sway.roll, b.sway.roll, k), drift: blend(a.sway.drift, b.sway.drift, k), zoom: blend(a.sway.zoom, b.sway.zoom, k), sec: moving?.sec ?? blend(a.sway.sec, b.sway.sec, k) },
  };
}

/** Der Reihe nach: Jede Ebene mischt sich mit ihrem Anteil über das, was davor herauskam. Ohne Ebenen genau `NEUTRAL`. */
export const mixMoods = (layers: readonly { mood: Grading; share: number }[]): Grading => layers.reduce((below, l) => between(below, l.mood, l.share), NEUTRAL);

const plain = (c: Rgb) => c[0] === 1 && c[1] === 1 && c[2] === 1;
/** Ändert diese Stimmung am Bild nichts? Das Schwanken zählt nicht, das macht die Kamera. */
export const isPlain = (g: Grading) => g.exposure === 1 && g.contrast === 1 && g.saturation === 1 && plain(g.tint) && plain(g.shadows) && plain(g.lights);

/** Mittleres Grau, darum dreht der Kontrast */
const GREY = 0.18;

export type Grade = { node(image: Node<"vec4">): Node<"vec4">; set(grading: Grading): void };

export function createGrade(): Grade {
  const on = uniform(0), exposure = uniform(1), contrast = uniform(1), saturation = uniform(1);
  const tint = uniform(new Vector3(1, 1, 1)), shadows = uniform(new Vector3(1, 1, 1)), lights = uniform(new Vector3(1, 1, 1));
  /** xyz: Richtung des ausgenommenen Farbtons, w: Anteil */
  const keep = uniform(new Vector4(1, 0, 0, 0)), keepFar = uniform(0), keepNear = uniform(1), luma = vec3(...LUMA);
  return {
    // Verzweigt statt immer zu rechnen: Schon pow(x, 1) rundet, und neutral soll das Bild Punkt für Punkt gleich lassen.
    node: (image) => Fn(() => {
      const out = vec4(image).toVar();
      If(on.greaterThan(0.5), () => {
        const source = max(out.rgb, vec3(0)).toVar(), before = source.dot(luma).max(1e-5).toVar();
        // Wie weit der Farbton vom ausgenommenen weg ist. Graues hat keinen und verblasst immer mit.
        const chroma = source.div(before).sub(1).toVar(), strength = chroma.length();
        const kept = smoothstep(keepFar, keepNear, chroma.div(strength.max(1e-4)).dot(keep.xyz)).mul(smoothstep(0.15, 0.6, strength)).mul(keep.w);
        const c = source.mul(exposure).toVar(), l = c.dot(luma).max(1e-5).toVar();
        c.mulAssign(tint.mul(mix(shadows, lights, l.div(l.add(GREY)))));
        c.mulAssign(l.clamp(1e-3, 4).div(GREY).pow(contrast.sub(1)));
        const grey = c.dot(luma);
        out.assign(vec4(max(mix(vec3(grey), c, mix(saturation, max(saturation, 1), kept)), vec3(0)), out.a));
      });
      return out;
    })() as unknown as Node<"vec4">,
    set(g) {
      on.value = isPlain(g) ? 0 : 1;
      exposure.value = g.exposure; contrast.value = g.contrast; saturation.value = g.saturation;
      tint.value.set(...g.tint); shadows.value.set(...g.shadows); lights.value.set(...g.lights);
      const away = new Vector3(g.keep[0] - 1, g.keep[1] - 1, g.keep[2] - 1).normalize();
      keep.value.set(away.x, away.y, away.z, away.lengthSq() > 0 ? g.keepShare : 0);
      const rad = (g.keepWidth * Math.PI) / 180;
      keepFar.value = Math.cos(rad); keepNear.value = Math.cos(rad * 0.6);
    },
  };
}
