// Qualitätsstufen. Verdeckung und Lichtbahnen sind im Verhältnis zur INNENAUFLÖSUNG
// angegeben, denn feiner als der Hauptpass können sie nichts zeigen. three selbst rechnet mit der Ausgabe, die Bildkette
// rechnet um. Gemessen in Hoch: halbe Ausgabe 4,6 ms, halbe Innenauflösung 2,6 ms für beide zusammen.
// Das Leuchten läuft nach der Kantenglättung und bezieht sich auf die Ausgabe.
import type { Antialias } from "./antialias.ts";

export type QualityName = "niedrig" | "mittel" | "hoch" | "ultra";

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
  /** Bildraumspiegelung auf Boden, Öl und Metall, Maske: materials/mirror.ts. `quality`: Anteil der höchsten Schrittzahl je Strahl */
  ssr: { scale: number; quality: number } | null;
  /** Der Boden zeigt den Raum als Spiegelbild, wo world3d es sagt (floorMirror.ts). `scale`: Kantenlänge im Verhältnis zur Innenauflösung. `least`: kleinere Teile
   *  (Bildpunkte im Spiegelbild) fehlen darin (floorSmall.ts), 0: keine */
  floor: { scale: number; least: number } | null;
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

/**
 * Güten je Effekt. Diese Tabellen sind die einzige Stelle mit Zahlen: Das Menü bietet ihre Namen an, die Stufen unten verweisen darauf.
 * Eine Güte heißt wie die Stufe, zu der sie gehört. Alle Namen in Reihenfolge: aus, niedrig, mittel, hoch, ultra, maximum.
 * Ein Wechsel zwischen zwei Güten ändert nur Werte. Neue Programme braucht allein die Zahl der Proben bei der Verdeckung (GTAONode baut sie fest ein).
 */
export const AO = { aus: null, mittel: { scale: 0.5, samples: 6 }, hoch: { scale: 0.5, samples: 8 }, ultra: { scale: 1, samples: 16 } } as const satisfies Record<string, Quality["ao"]>;
export const GODRAYS = { aus: null, mittel: { scale: 0.5, steps: 16 }, hoch: { scale: 0.5, steps: 24 }, ultra: { scale: 0.5, steps: 48 } } as const satisfies Record<string, Quality["godrays"]>;
export const SSR = { aus: null, mittel: { scale: 0.5, quality: 0.2 }, hoch: { scale: 0.5, quality: 0.3 } } as const satisfies Record<string, Quality["ssr"]>;
export const FLOOR = { aus: null, mittel: { scale: 0.35, least: 6 }, hoch: { scale: 0.5, least: 0 } } as const satisfies Record<string, Quality["floor"]>;
export const BLOOM = { aus: null, mittel: { scale: 0.35 }, hoch: { scale: 0.5 } } as const satisfies Record<string, Quality["bloom"]>;
export const SHADOWS = { niedrig: { size: 1024, hz: 30 }, hoch: { size: 2048, hz: 0 } } as const satisfies Record<string, Quality["sunShadow"]>;

/** Muster der Oberflächen: `coarseness` in materials/filter.ts. Gehört zum Material und nicht zur Bildkette, deshalb steht es nicht in `Quality`. */
export const COARSENESS = { mittel: 2, hoch: 1 } as const;

export const QUALITY: Record<QualityName, Quality> = {
  niedrig: {
    name: "niedrig", renderScale: UPSCALE.balanced, normals: false, antialias: "fsr", sunShadow: SHADOWS.niedrig, shadowSpots: 0,
    ao: AO.aus, godrays: GODRAYS.aus, bloom: BLOOM.hoch, dof: false, ssr: SSR.aus, floor: FLOOR.aus, contact: false, motion: false, particles: 0.4,
  },
  // Hat jeden Effekt von Hoch, nur sparsamer. Nur Werte, deshalb baut der Wechsel zwischen beiden den Hauptpass nicht um.
  mittel: {
    name: "mittel", renderScale: UPSCALE.balanced, normals: true, antialias: "fsr", sunShadow: SHADOWS.hoch, shadowSpots: 1,
    ao: AO.mittel, godrays: GODRAYS.mittel, bloom: BLOOM.mittel, dof: true, ssr: SSR.mittel, floor: FLOOR.mittel, contact: true, motion: true, particles: 1,
  },
  hoch: {
    name: "hoch", renderScale: UPSCALE.balanced, normals: true, antialias: "fsr", sunShadow: SHADOWS.hoch, shadowSpots: 1,
    ao: AO.hoch, godrays: GODRAYS.hoch, bloom: BLOOM.hoch, dof: true, ssr: SSR.hoch, floor: FLOOR.hoch, contact: true, motion: true, particles: 1,
  },
  ultra: {
    name: "ultra", renderScale: UPSCALE.native, normals: true, antialias: "fsr", sunShadow: SHADOWS.hoch, shadowSpots: 2,
    ao: AO.ultra, godrays: GODRAYS.ultra, bloom: BLOOM.hoch, dof: true, ssr: SSR.hoch, floor: FLOOR.hoch, contact: true, motion: true, particles: 1.5,
  },
};

export const isQualityName = (value: unknown): value is QualityName => typeof value === "string" && Object.hasOwn(QUALITY, value);
