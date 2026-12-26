// Was am Aushang hängt. Jeder Satz steht so in `kapitel1/content/rooms/lehrgang/room.json` (Klick auf den Aushang), ein Test vergleicht beides.
// Ändert sich dort ein Text, ändert er sich hier mit. Wann welcher Zettel hängt, steht in `world3d/lehrgang/moebel.json`.
import type { V2 } from "../kit/solid.ts";

export type Row = { text: string; /** Höhe von „x“ in Metern, die Breite des Blatts begrenzt sie */ size: number; /** dünn wie mit Bleistift */ thin?: true; strike?: true; /** so oft unterstrichen */ under?: number };
export type Extra = "wegskizze" | "liste" | "los" | "fleck";
export type Note = { id: string; rows: readonly Row[]; extra?: Extra; /** Was der Zusatz sagt, sofern es Text ist */ extraText?: string };
const big = (text: string, more: Partial<Row> = {}): Row => ({ text, size: 0.058, ...more }), small = (text: string, more: Partial<Row> = {}): Row => ({ text, size: 0.031, ...more });

export const NOTES: readonly Note[] = [
  { id: "grundlagen", rows: [small("Heute:"), big("Grundlagen"), big("der Alchemie,"), small("Iuvare Sal,"), small("Lehrsaal.")], extra: "wegskizze" },
  { id: "techniken", rows: [big("Alchemie-"), big("Techniken,"), small("Creare Creta,"), small("Lehrsaal."), small("Hat ihn jemand gesehen?", { thin: true })] },
  { id: "techniken-gefunden", rows: [big("Alchemie-"), big("Techniken,"), small("Lehrsaal."), small("Hat ihn jemand gesehen?", { thin: true, strike: true })] },
  { id: "ueben", rows: [big("Der Lehrsaal"), big("ist abends"), big("zum Üben frei.")], extra: "liste", extraText: "Honor Plumbum" },
  { id: "trends", rows: [big("Trends in"), big("Alchemie,"), small("Novitas Fumus, Lehrsaal."), small("Gruppen werden ausgelost.")], extra: "los" },
  { id: "abendruhe", rows: [big("Nach Sonnen-"), big("untergang"), big("auf die"), big("Zimmer.", { under: 3 })] },
  { id: "geschichte", rows: [big("Geschichte"), big("der Alchemie,"), small("Memoria Pulvis,"), small("Lehrsaal."), big("Pünktlich.")] },
  { id: "ausleihe", rows: [big("Bibliothek:"), small("Ausleihe nur mit"), big("Leihzettel."), small("Ruhe auch ohne.")] },
  { id: "suppe", rows: [big("Bücher"), big("bleiben"), big("sauber.")], extra: "fleck" },
  { id: "post", rows: [big("Post von"), big("zu Hause."), small("Ausgabe im Festsaal,"), small("die Treppe hinauf.")] },
  { id: "pruefung", rows: [big("Semester-"), big("prüfung"), small("im Prüfungssaal,"), small("die Treppe hinauf."), small("Die Sanduhr"), small("wartet nicht.")] },
  { id: "ferien", rows: [big("Ferien."), small("Morgen früh gehen"), big("die Tore auf.")] },
];
/** Der Handschuh hängt ab Woche 19 und bleibt */
export const GLOVE = "Links, Wolle";
/** Zeilen als Satz: Ein Trennstrich am Ende verschwindet nur vor einem kleinen Buchstaben („Semester-/prüfung“). */
export const sentence = (rows: readonly Row[]): string => rows.map(({ text }) => text).join(" ").replace(/- (?=[a-zäöü])/g, "").replace(/- /g, "-");

/** Fäustling in Einheiten der Handbreite, Daumen links */
export const MITTEN: readonly V2[] = [[-0.36, 0], [-0.4, 0.62], [-0.74, 0.86], [-0.78, 1.1], [-0.58, 1.14], [-0.36, 0.98], [-0.38, 1.5], [-0.2, 1.84], [0.06, 1.92], [0.32, 1.78], [0.42, 1.4], [0.4, 0.6], [0.36, 0], [-0.36, 0]];
