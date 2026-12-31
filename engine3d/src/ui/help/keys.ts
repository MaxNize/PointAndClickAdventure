// Tasten in der Hilfe. Was es im Spiel nicht gibt, steht auch nicht da.
const KEYS = [
  [["Tab"], "Zum nächsten Ziel im Raum"],
  [["Eingabe"], "Menü des Ziels öffnen"],
  [["Leertaste"], "Hingehen, nächster Satz"],
  [["↑", "↓"], "Menü und Antwort wählen"],
  [["1", "bis", "9"], "Antwort geben"],
  [["Esc"], "Schließen, sonst Pause"],
  [["Q", "E"], "Blick drehen"],
  [["+", "−"], "Näher heran und zurück"],
  [["V"], "Zeichnung vergleichen"],
  [["G"], "Grafik einstellen"],
  [["L"], "Performance-Overlay"],
  [["M"], "Ton aus und an"],
  [["H"], "Diese Ordnung zeigen"],
] as const;
/** Steht erst da, wenn es ein Rezeptbuch gibt. */
const BOOK = [["R"], "Rezeptbuch auf und zu"] as const;
/** Steht nur da, wenn das Spiel Zeichnungen hat. */
const COMPARE = "V";

/** `drawings`: Hat das Spiel Zeichnungen? `book`: Gibt es schon ein Rezeptbuch? */
export const keysFor = ({ drawings, book }: { drawings: boolean; book: boolean }) => [...KEYS.filter(([[key]]) => drawings || key !== COMPARE), ...(book ? [BOOK] : [])];
