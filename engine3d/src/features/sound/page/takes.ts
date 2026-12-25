// Aufnahmen aus dem Prolog: Was man in einem Raum hört, wenn Vita hindurchgeht. Dauerklänge und Takte folgen den Flags wie im
// Spiel, Schritte dem Weg. Hier steht nur, wo sie geht und was sie anfasst.
import type { Point } from "@engine/core/schema/index.ts";

export type Take = {
  file: string; title: string; room: string; seconds: number; flags: string[];
  /** Weg der Spielfigur: [Sekunde, x, y] in Einheiten des Raums. Wo er sich bewegt, setzt sie Füße auf. */ path: [number, number, number][];
  /** Einzelne Geräusche: Schlüssel aus sounds.json, Sekunde, Ort. Ohne Ort gilt der des Assets. */ hits: { key: string; at: number; spot?: Point }[];
  /** Wo steht, wer einen Clip zeigt? Schlüssel ist der Anfang des Klangschlüssels. */ figures?: Record<string, Point>;
};
const PLACE: Point = [900, 510];
export const TAKES: Take[] = [
  { file: "korridor-tag", title: "Korridor am Prüfungstag", room: "korridor", seconds: 38, flags: ["zimmer.regina-kennengelernt"], figures: { mopp: [1010, 120] },
    path: [[4, 2080, 215], [6, 1840, 235], [13, 1840, 235], [21, 860, 215], [38, 860, 215]],
    hits: [{ key: "tuer-auf", at: 0.6 }, { key: "tuer-zu", at: 3 }, { key: "rezeptbuch", at: 9.5 }, { key: "tuer-auf-pruefungssaal", at: 33 }] },
  { file: "korridor-abend", title: "Korridor am Abend", room: "korridor", seconds: 36, flags: ["tag.abend"],
    path: [[5, 600, 180], [18, 1900, 215], [36, 1900, 215]], hits: [{ key: "tuer-auf-pruefungssaal", at: 0.6 }, { key: "tuer-zu-pruefungssaal", at: 3.4 }, { key: "tuer-auf", at: 30 }, { key: "tuer-zu", at: 33.5 }] },
  { file: "pruefungssaal-pruefung", title: "Prüfungssaal, die Prüfung", room: "pruefungssaal", seconds: 40, flags: ["pruefung.begonnen"],
    path: [[3, 1600, 220], [6, 1420, 330], [11, 880, 650], [40, 880, 650]],
    hits: [{ key: "tuer-zu", at: 1 }, { key: "nehmen-klaerwasser", at: 13, spot: PLACE }, { key: "nehmen-bindeleim", at: 15.6, spot: PLACE }, { key: "kupferfigur-getrennt", at: 18.6 }, { key: "nehmen-zinnkopf", at: 18.6, spot: PLACE },
      { key: "zinnfigur-getrennt", at: 22 }, { key: "nehmen-kupferkopf", at: 22, spot: PLACE }, { key: "zinnfigur-kopf-zinn", at: 26 }, { key: "kupferfigur-kopf-kupfer", at: 28.4 }, { key: "kupferfigur-geklebt", at: 32 }, { key: "nehmen-pruefungsstueck", at: 32, spot: PLACE }] },
  { file: "pruefungssaal-daemmerung", title: "Prüfungssaal in der Dämmerung, der Splitter", room: "pruefungssaal", seconds: 32, flags: ["pruefung.begonnen", "pruefung.bestanden"],
    path: [[2, 880, 650], [5, 1250, 640], [32, 1250, 640]], hits: [{ key: "statist-pruefer-pruefungsstueck", at: 0.6, spot: [460, 370] }, { key: "laborregal-rechts-splitter", at: 10 }, { key: "splitter-hand", at: 17.2 }, { key: "splitter-tasche", at: 29.4 }] },
  { file: "zimmer-daemmerung", title: "Vitas Zimmer in der Dämmerung", room: "zimmer", seconds: 32, flags: ["zimmer.gutta-draussen"],
    path: [[4, 470, 350], [6, 620, 350], [16, 620, 350], [21, 144, 300], [23, 144, 100], [32, 144, 100]], hits: [{ key: "tuer-auf", at: 24.5 }, { key: "tuer-zu", at: 28.5 }] },
  { file: "zimmer-abend", title: "Vitas Zimmer am Abend", room: "zimmer", seconds: 40, flags: ["tag.abend"],
    path: [[3, 144, 100], [5, 144, 300], [11, 860, 300], [40, 860, 300]], hits: [{ key: "tuer-zu", at: 1 }, { key: "hotspot-schublade-open", at: 14 }, { key: "tischlampe-docht", at: 34 }, { key: "tischlampe-erlischt", at: 34 }] },
];
