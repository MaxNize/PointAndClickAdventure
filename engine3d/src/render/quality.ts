// Qualitätsstufen. Verdeckung und Lichtbahnen sind im Verhältnis zur INNENAUFLÖSUNG
// angegeben, denn feiner als der Hauptpass können sie nichts zeigen. three selbst rechnet mit der Ausgabe, die Bildkette
// rechnet um. Gemessen in Hoch: halbe Ausgabe 4,6 ms, halbe Innenauflösung 2,6 ms für beide zusammen.
// Das Leuchten läuft nach der Kantenglättung und bezieht sich auf die Ausgabe.
import type { Antialias } from "./antialias.ts";

export type QualityName = "mittel" | "hoch" | "ultra";

export type Quality = {
  name: QualityName;
  /** Innenauflösung des Hauptpasses im Verhältnis zur Ausgabe, eine der Stufen aus UPSCALE. */
  renderScale: number;
  /** Der Hauptpass schreibt immer auch Normalen, selbst wenn sie gerade keiner braucht. Sonst baute jeder Schalter alle Materialien neu. */
  normals: boolean;
  /** Kantenfilter, siehe antialias.ts. Im Spiel immer `fsr`, ohne WebGPU tritt `traa` an seine Stelle. */
  antialias: Antialias;
  sunShadow: { size: number; /** Höchstens so oft je Sekunde neu, 0 heißt jedes Bild. */ hz: number };
  /** Zahl der Spots, die zusätzlich zur Sonne Schatten werfen. */
  shadowSpots: number;
  ao: { scale: number; samples: number } | null;
  godrays: { scale: number; steps: number } | null;
  bloom: { scale: number } | null;
  /** Tiefenschärfe hängt in der Kette. Ob sie gerade läuft, entscheidet die Kamera über `controls.blur`, bei 0 kostet sie nichts. */
  dof: boolean;
  /** Bildraumspiegelung auf Boden, Öl und Metall, Maske: materials/mirror.ts */
  ssr: boolean;
  /** Der Boden zeigt den Raum als Spiegelbild, wo world3d es sagt (floorMirror.ts). `scale`: Kantenlänge im Verhältnis zur Innenauflösung */
  floor: { scale: number } | null;
  /** Kontaktschatten des Hauptlichts */
  contact: boolean;
  /** Bewegungsunschärfe für Gegenstände und Figuren, siehe motionBlur.ts */
  motion: boolean;
  /** Anteil der Partikel. */
  particles: number;
};

/** Hochskalierung: Innenauflösung je Achse im Verhältnis zur Ausgabe. Andere Werte gibt es im Spiel nicht. */
export const UPSCALE = { performance: 0.5, balanced: 0.57, quality: 0.67, ultraQuality: 0.75, native: 1 } as const;
export type UpscaleName = keyof typeof UPSCALE;

export const QUALITY: Record<QualityName, Quality> = {
  mittel: {
    name: "mittel", renderScale: UPSCALE.balanced, normals: false, antialias: "fsr", sunShadow: { size: 1024, hz: 30 }, shadowSpots: 0,
    ao: null, godrays: null, bloom: { scale: 0.5 }, dof: false, ssr: false, floor: null, contact: false, motion: false, particles: 0.4,
  },
  hoch: {
    name: "hoch", renderScale: UPSCALE.balanced, normals: true, antialias: "fsr", sunShadow: { size: 2048, hz: 0 }, shadowSpots: 1,
    ao: { scale: 0.5, samples: 8 }, godrays: { scale: 0.5, steps: 24 }, bloom: { scale: 0.5 }, dof: true, ssr: true, floor: { scale: 0.5 }, contact: true, motion: true, particles: 1,
  },
  ultra: {
    name: "ultra", renderScale: UPSCALE.native, normals: true, antialias: "fsr", sunShadow: { size: 2048, hz: 0 }, shadowSpots: 2,
    ao: { scale: 1, samples: 16 }, godrays: { scale: 0.5, steps: 48 }, bloom: { scale: 0.5 }, dof: true, ssr: true, floor: { scale: 0.5 }, contact: true, motion: true, particles: 1.5,
  },
};

export const isQualityName = (value: unknown): value is QualityName => typeof value === "string" && Object.hasOwn(QUALITY, value);
