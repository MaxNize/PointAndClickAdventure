// Alle Farben des Abends über dem Vorplatz an einer Stelle: Himmel, Dunst, Lampen und was ihr Licht auf jeder Oberfläche tut.
// Was selbst brennt (Glut des Incendiums, Wachfeuer, Laternen), gehört nicht zum Abend und steht bei seinem Bauteil, ebenso die
// eigene Farbe von Stein, Holz und Laub. Beschreibung: docs/eroeffnung.md, „Farben“.

/** Linear, über 1 heißt heller als Weiß im Bild */
export type Rgb = readonly [number, number, number];

export const HEAVEN = {
  /** Himmel oben, in der Mitte, am Horizont und der Schein um die Sonne. Aus denselben vier Tönen entsteht der Dunst. */
  violet: "#150e2a", rose: "#4c1a34", amber: "#9a3616", gold: "#d63c12",
  /** Bis zu diesen Höhen geht der Horizont in die Mitte und die Mitte in Schwarzviolett über (0 Horizont, 1 senkrecht oben) */
  bands: [0.12, 0.34],
  /** Wolken im Schatten: Anteil von `violet` fern der Sonne und von `rose` vor ihr, dazu wie dicht sie decken */
  shadow: [0.42, 0.24, 0.78],
  /** Kern des Scheins, die Scheibe selbst, von der Sonne beschienene Wolkenränder */
  core: [0.5, 0.1, 0.02], disc: [1.6, 0.24, 0.04], cloud: [0.8, 0.15, 0.06],
  /** Rest des Abends unter dem Zitat, und wie viel jeder Farbanteil dort zählt */
  veil: [0.24, 0.15, 0.3], weigh: [1, 1.8, 0.7],
  /** Hinter allem */
  behind: 0x0e0a16,
} as const satisfies Record<string, string | number | Rgb | readonly [number, number]>;

/** Lampen für das Gefährt und die Gegenstände: Farbe und Stärke */
export const LAMPS = {
  sun: [0xe0562c, 5.5], sky: [0x4a3e86, 1.1], fill: [0x5a4c9c, 0.6],
  /** Laterne am Gefährt, sie brennt selbst */ lantern: [0xffb45c, 5],
} as const;
/** Schein vom Boden, überall am Gefährt und verstärkt unter seinem Bauch */
export const GROUND = 0x5a2c2c;
/** Figuren stehen fast schwarz im Gegenlicht: Saum, Himmel, Boden */
export const FIGURE = { rim: 0xff6a3a, sky: 0x4e4290, ground: 0x4a2022 } as const;
/** Rückwurf vom Boden auf Hände und Box in der Nahaufnahme */
export const BOUNCE = 0xff8652;

/** Was das Licht auf jeder Oberfläche tut. `sky`: vom Himmel, `low`: von der Sonne, `bounce`: vom Boden. */
export const ON = {
  soil: { sky: [0.24, 0.19, 0.42], low: [1.12, 0.3, 0.17], bounce: [0.32, 0.12, 0.1], glint: [1, 0.66, 0.4], sheen: [1, 0.7, 0.42] },
  grass: { sky: [0.42, 0.33, 0.62], through: [1.05, 0.8, 0.48] },
  leaves: { sky: [0.2, 0.17, 0.34], low: [7, 2, 0.9], through: [1, 0.72, 0.6] },
  /** Akademie. `cool`: Nachthimmel von rechts */
  wall: { sky: [0.5, 0.4, 0.92], cool: [0.3, 0.28, 0.76], low: [3.8, 1.1, 0.56], bounce: [0.7, 0.26, 0.18] },
  wood: { sky: [0.28, 0.23, 0.42], low: [1.2, 0.33, 0.15], bounce: [0.4, 0.15, 0.1] },
  iron: { sky: [0.24, 0.21, 0.4], low: [1.25, 0.36, 0.18] },
  /** Incendium, `top`: was nach oben zeigt */
  meteor: { sky: [0.32, 0.25, 0.56], low: [2.4, 0.72, 0.44], top: [0.6, 0.27, 0.46] },
  rest: { sky: [0.28, 0.23, 0.5], low: [3.8, 1.1, 0.54] },
} as const satisfies Record<string, Record<string, Rgb>>;

/** Was weit weg steht, trägt die Abendluft schon in seiner Farbe: Höhenzüge von vorn nach hinten, hintere Reihen der Akademie, Rauch */
export const AFAR = {
  ridges: ["#241422", "#30192a", "#3e1e2e", "#4c2332", "#5a2835", "#682d38"],
  rows: { second: "#2a1a30", third: "#43223a", last: "#5e2a3c" }, smoke: "#2e1a2e",
} as const;
