// Alle Farben des Abends über dem Vorplatz an einer Stelle: Himmel, Dunst, Lampen und was ihr Licht auf jeder Oberfläche tut.
// Was selbst brennt (Glut des Incendiums, Wachfeuer, Laternen), gehört nicht zum Abend und steht bei seinem Bauteil, ebenso die
// eigene Farbe von Stein, Holz und Laub. Beschreibung: docs/eroeffnung.md, „Farben“.

/** Linear, über 1 heißt heller als Weiß im Bild */
export type Rgb = readonly [number, number, number];

export const HEAVEN = {
  /** Himmel oben, in der Mitte, am Horizont und der Schein um die Sonne. Aus denselben vier Tönen entsteht der Dunst. */
  violet: "#42243a", rose: "#9a4e44", amber: "#e8a16a", gold: "#ffcf6b",
  /** Kern des Scheins, die Scheibe selbst, von der Sonne beschienene Wolkenränder */
  core: [1, 0.72, 0.34], disc: [9, 5.6, 2.3], cloud: [1.25, 0.66, 0.27],
  /** Rest des Abends unter dem Zitat, und wie viel jeder Farbanteil dort zählt */
  veil: [0.24, 0.15, 0.3], weigh: [0.3, 0.5, 0.2],
  /** Hinter allem */
  behind: 0x120b10,
} as const satisfies Record<string, string | number | Rgb>;

/** Lampen für das Gefährt und die Gegenstände: Farbe und Stärke */
export const LAMPS = {
  sun: [0xff9c4a, 7], sky: [0x8a6a92, 1], fill: [0x9a6f9a, 0.55],
  /** Laterne am Gefährt, sie brennt selbst */ lantern: [0xffb45c, 5],
} as const;
/** Schein vom Boden, überall am Gefährt und verstärkt unter seinem Bauch */
export const GROUND = 0x5a3426;
/** Figuren stehen fast schwarz im Gegenlicht: Saum, Himmel, Boden */
export const FIGURE = { rim: 0xffa04e, sky: 0x6d4a78, ground: 0x4a2616 } as const;
/** Rückwurf vom Boden auf Hände und Box in der Nahaufnahme */
export const BOUNCE = 0xff9a55;

/** Was das Licht auf jeder Oberfläche tut. `sky`: vom Himmel, `low`: von der Sonne, `bounce`: vom Boden. */
export const ON = {
  soil: { sky: [0.37, 0.235, 0.285], low: [1.08, 0.55, 0.235], bounce: [0.34, 0.16, 0.07], glint: [1, 0.66, 0.32], sheen: [1, 0.7, 0.34] },
  grass: { sky: [0.62, 0.42, 0.44], through: [1, 0.72, 0.36] },
  leaves: { sky: [0.3, 0.2, 0.2], low: [6.5, 3.4, 1.1], through: [1, 0.8, 0.62] },
  /** Akademie. `cool`: Nachthimmel von rechts */
  wall: { sky: [0.8, 0.52, 0.62], cool: [0.34, 0.3, 0.62], low: [3.4, 1.7, 0.72], bounce: [0.7, 0.36, 0.14] },
  wood: { sky: [0.43, 0.31, 0.26], low: [1.05, 0.44, 0.15], bounce: [0.42, 0.2, 0.08] },
  iron: { sky: [0.34, 0.27, 0.32], low: [1.08, 0.55, 0.235] },
  /** Incendium, `top`: was nach oben zeigt */
  meteor: { sky: [0.5, 0.33, 0.4], low: [2.1, 1.02, 0.55], top: [0.75, 0.34, 0.36] },
  rest: { sky: [0.42, 0.28, 0.34], low: [3.4, 1.7, 0.7] },
} as const satisfies Record<string, Record<string, Rgb>>;

/** Was weit weg steht, trägt die Abendluft schon in seiner Farbe: Höhenzüge von vorn nach hinten, hintere Reihen der Akademie, Rauch */
export const AFAR = {
  ridges: ["#33201d", "#432827", "#52312d", "#623b34", "#6f443b", "#7d4e43"],
  rows: { second: "#38222a", third: "#573432", last: "#7a4a3e" }, smoke: "#4a2a30",
} as const;
