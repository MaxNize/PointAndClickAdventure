// Namen und Grundwerte aller Materialien. Reine Daten ohne three: Kit und Prüfung lesen sie in
// Node, die Bibliothek im Browser. Neue Namen nur nach Absprache.
export type MaterialSpec = {
  /** Grundton, zugleich Platzhalterfarbe in der GLB. */
  color: number;
  metal: number;
  rough: number;
  /** Wie stark blanke Kanten von selbst gemalt werden, wenn das Asset nichts vorgibt (Kit). */
  wear: number;
  /** `uv` in Metern wird gebraucht: `grain` = Faser entlang U, `wall` = V senkrecht. Sonst zählt die Lage im Raum. */
  uv?: "grain" | "wall";
  transparent?: true;
};

const spec = (color: number, metal: number, rough: number, wear: number, extra: Partial<MaterialSpec> = {}): MaterialSpec => ({ color, metal, rough, wear, ...extra });

/** Leuchten einer gelieferten Figur: ein Programm für alle, die Farbe `#rrggbb` steht am Netz (`extras.color`). */
export const FIGURE_GLOW = "leuchten-figur";

/**
 * Splitter des Meteors (shard.ts): konvexer Körper aus 4 bis 16 ebenen Flächen, leuchtet je Objekt mit `userData.glow`. Heißt nach
 * `glas`, weil überall dieselben Regeln gelten: kein Schatten, Licht geht beim Backen hindurch, keine Verwandlung.
 */
export const SHARD = "glas-splitter";

/** Leuchtfarben der Artstyle-Palette. Sie heißen `leuchten-<farbe>`. */
export const GLOW_COLORS = {
  gold: 0xffcf6b, kupfer: 0xc9824a, gruen: 0x7dffb0, orange: 0xff9a4f, wasser: 0x5ac8ff, erde: 0xc98a4e, eisen: 0xb8c0cc,
  violett: 0xc77bff, rot: 0xff6a5a, kristall: 0xffe46b, flamme: 0xffd84a, glut: 0xff8a2a, eis: 0xbfe9f5, mond: 0xfff8e0,
  // Erkennungsfarben der Figuren, nur für sie
  lio: 0x7fe3ff, hubert: 0xff6a3c,
} as const;
export type GlowColor = keyof typeof GLOW_COLORS;
export type GlowName = `leuchten-${GlowColor}`;

const SURFACES = {
  messing: spec(0xc9824a, 1, 0.42, 0.8),
  kupfer: spec(0xc9824a, 1, 0.35, 0.6),
  gusseisen: spec(0x3a242b, 0.8, 0.62, 0.8),
  nietenstahl: spec(0x4a2c33, 0.9, 0.5, 0.7),
  // Große Blechwände (recipes-wand.ts). UV je Blech, siehe `WALL_PLATE`
  "nietenstahl-wand": spec(0x5a4550, 0.6, 0.45, 0.6),
  "stahl-blank": spec(0xb8c0cc, 1, 0.22, 0.4),
  "eisen-matt": spec(0xb8c0cc, 0.6, 0.75, 0.3),
  ziegel: spec(0x9a4e44, 0, 0.9, 0.5, { uv: "wall" }),
  holz: spec(0x5e353a, 0, 0.7, 0.8, { uv: "grain" }),
  "holz-dunkel": spec(0x3a242b, 0, 0.7, 0.8, { uv: "grain" }),
  dielen: spec(0x5e353a, 0, 0.55, 0.6, { uv: "grain" }),
  glas: spec(0xbfe9f5, 0, 0.05, 0, { transparent: true }),
  // Klare alte Scheibe mit Schlieren. Weiches Licht ohne Schatten spiegelt sich nicht darin (library.ts)
  "glas-alt": spec(0xe6dcc8, 0, 0.05, 0, { transparent: true }),
  "glas-rauch": spec(0x2a181d, 0, 0.05, 0, { transparent: true }),
  wachs: spec(0xff6a5a, 0, 0.4, 0.2),
  leder: spec(0x33202a, 0, 0.8, 0.7),
  stoff: spec(0x33202a, 0, 0.8, 0.2),
  gummi: spec(0x2a181d, 0, 0.9, 0.2),
  "lack-rot": spec(0xff6a5a, 0, 0.3, 0.7),
  tafel: spec(0x2a181d, 0, 0.85, 0.4),
  papier: spec(0xc98a4e, 0, 0.95, 0.3),
  // Rotunde, Galerie, Bühne (recipes-halls.ts)
  stein: spec(0x4a2c33, 0, 0.85, 0.5),
  putz: spec(0x9a4e44, 0, 0.9, 0.3),
  fliese: spec(0x5e353a, 0, 0.35, 0.2, { uv: "wall" }),
  samt: spec(0x5a2530, 0, 0.95, 0.2),
  gold: spec(0xffcf6b, 1, 0.3, 0.6),
  pappe: spec(0x9a4e44, 0, 0.95, 0.5),
  wasser: spec(0x5ac8ff, 0, 0.05, 0, { transparent: true }),
  // Liegender Schnee, deckend (recipes-schnee.ts). Heißt nach `wasser`, damit das Backen ihn übergeht: Unter eigenem Namen bräuchte er eine
  // gemessene Farbe in tools/licht/albedo.json, und das machte das fertige Licht aller Räume ungültig.
  "wasser-schnee": spec(0xdfe6f0, 0, 0.95, 0),
  himmel: spec(0xf29a5e, 0, 1, 0, { uv: "wall" }),
  // Gemalte Farbe ohne Raumlicht. COLOR_0 ist hier RGB in sRGB und A = Anteil der Umgebungsverdeckung (kit.paintColor)
  bild: spec(0xe0a84f, 0, 1, 0),
  // Wie `bild`, mit Korn und Relief (recipes-fels.ts). A ist hier die Rauheit der Stelle, nicht die Verdeckung.
  "bild-fels": spec(0x262d3c, 0, 1, 0),
  figur: spec(0x140e10, 0, 0.85, 0),
  "figur-hell": spec(0x26191d, 0, 0.85, 0),
  schnitt: spec(0x140e10, 0, 1, 0),
  // Farbige Figur: Vita und alle gelieferten (recipes-figur.ts). COLOR_0 wie bei `bild`: RGB ist die Farbe selbst in sRGB,
  // A die Umgebungsverdeckung. Der Regler `dark` macht daraus die dunkle Figur.
  "figur-gesicht": spec(0xfde0ce, 0, 0.75, 0),
  "figur-haut": spec(0xfde0ce, 0, 0.62, 0),
  "figur-haar": spec(0xf59468, 0, 0.5, 0, { uv: "grain" }),
  "figur-stoff": spec(0x8a5639, 0, 0.82, 0, { uv: "grain" }),
  "figur-leder": spec(0x4a2e20, 0, 0.5, 0, { uv: "grain" }),
  "figur-schleier": spec(0xa583a3, 0, 0.6, 0),
  "figur-glanz": spec(0xffffff, 0, 0.1, 0),
} satisfies Record<string, MaterialSpec>;

/**
 * UV von `nietenstahl-wand`, in Metern: U = Abstand zur näheren senkrechten Kante, in der unteren Hälfte negativ. V = Abstand
 * zur näheren waagerechten Kante plus `id` mal Nummer des Blechs. Daraus kommen Fuge, blanke Kante und Rost je Niet.
 * Niete sitzen `inset` vom Rand, alle `pitch` von beiden Enden her gezählt. Greift ein anderes Bauteil über die Kante, kommt
 * `cover` mal (1 + Tiefe in `under`) dazu: Dort liegt statt der blanken Kante der Schatten des Bauteils.
 * Nummer `plain` ist kein Blech, sondern Niet, Winkel, Lasche oder Gurt.
 */
export const WALL_PLATE = { pitch: 0.15, inset: 0.042, id: 24, cover: 2, under: 0.01, plain: 90 } as const;

export type SurfaceName = keyof typeof SURFACES;
/** Materialien der farbigen Figur: Vertexfarbe ist die sichtbare Farbe, nicht Verdeckung und Abnutzung. */
export const FIGURE_COLORS = ["figur-gesicht", "figur-haut", "figur-haar", "figur-stoff", "figur-leder", "figur-schleier", "figur-glanz"] as const satisfies readonly SurfaceName[];
export type FigureColorName = (typeof FIGURE_COLORS)[number];
export type MaterialName = SurfaceName | GlowName | typeof FIGURE_GLOW | typeof SHARD;

export const MATERIALS = {
  ...SURFACES,
  ...Object.fromEntries(Object.entries(GLOW_COLORS).map(([name, color]) => [`leuchten-${name}`, spec(color, 0, 0.5, 0)])),
  [FIGURE_GLOW]: spec(GLOW_COLORS.gold, 0, 0.5, 0),
  [SHARD]: spec(0x8dffbd, 0, 0.05, 0),
} as Record<MaterialName, MaterialSpec>;

export const MATERIAL_NAMES = Object.keys(MATERIALS) as MaterialName[];
export const isMaterialName = (value: string): value is MaterialName => Object.hasOwn(MATERIALS, value);
/** Name in der GLB, z. B. `mat:messing`. */
export const MATERIAL_PREFIX = "mat:";
