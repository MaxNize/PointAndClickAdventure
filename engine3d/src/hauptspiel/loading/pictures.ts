// Bilder des Ladebildschirms als Daten: je Anlass eine Reihe von Räumen. Jeder Raum hat zwei Aufnahmen derselben Kamera, dunkel und hell,
// die zweite blendet mit dem Ladestand auf. Entwurf: Die Dateien liegen noch unter assets-out/laden, siehe entwurf.tsx.

/** `front`: Vordergrund als eigene Ebene mit durchsichtigem Rest, er zieht schneller vorbei als der Raum dahinter. `crop`: Mitte des
 *  Ausschnitts im hohen Fenster, 0 bis 1. `glow`: Farbe, die dieses Fenster auf Wand und Boden wirft */
export type Picture = { id: string; dark: string; lit: string; front?: string; crop: number; glow: string };
/** `name`: große Zeile, ohne sie steht der Name des Spiels. `below`: Zeile unter der Linie */
export type Occasion = { name?: string; below?: string; pictures: readonly Picture[] };

const picture = (id: string, crop: number, glow: string, front = false): Picture =>
  ({ id, dark: `/laden/${id}-dunkel.avif`, lit: `/laden/${id}-hell.avif`, ...(front && { front: `/laden/${id}-vorn.avif` }), crop, glow });

const FIRE = "#ff7a3c", LAMP = "#ffb45c", SILVER = "#c4d2f4", LEAF = "#9fd8b0", MOON = "#8fa4ff";

const corridor = picture("korridor", 0.58, FIRE, true), chamber = picture("zimmer", 0.55, LAMP), planets = picture("planetenwerk", 0.42, LEAF);
const classroom = picture("lehrsaal", 0.5, LEAF, true), passage = picture("lehrgang", 0.52, SILVER), study = picture("professorenzimmer", 0.44, SILVER), night = picture("korridor-nacht", 0.4, MOON);

/** Start des Spiels: nur Räume des Prologs. Der erste ist der, mit dem jedes Laden beginnt. */
export const START: Occasion = { pictures: [corridor, chamber, night] };
/** Wechsel zu Kapitel 1: dessen Räume. Der Name steht wie auf der Karte „NIGREDO“ am Ende des Abschieds. */
export const CHAPTER_1: Occasion = { name: "ALBEDO", below: "Kapitel 1", pictures: [study, classroom, passage] };
/** Alle fünf Fenster der zweiten Richtung, von links nach rechts */
export const ROW: readonly Picture[] = [passage, chamber, corridor, planets, study];
