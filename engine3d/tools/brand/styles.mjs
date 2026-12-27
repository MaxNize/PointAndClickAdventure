// Stile der Skizzen. Alle Maße bei 700 Einheiten Versalhöhe.
const base = { H: 700, over: 9, waist: 0, leg: 0.7, space: 300, deep: 200, least: 102, gap: 182, dot: 0 };
export const styles = {
  /** Römische Inschrift: feine Serifen, gebrochener Querstrich im A */
  inschrift: { ...base, thick: 84, thin: 38, flare: 46, spur: 48, soft: 120, reach: 130, broken: true, round: false },
  /** Geschnittene Versalien ohne Serifen, runde E, Punkt im O */
  majuskel: { ...base, thick: 92, thin: 46, flare: 17, spur: 20, soft: 300, reach: 190, waist: 3, broken: true, round: true, dot: 54 },
  /** Eine Linie: gleich starke Striche, die aus der Lichtlinie aufsteigen */
  linie: { ...base, thick: 24, thin: 24, line: true, round: true, dot: 30, gap: 190, least: 90, space: 330 },
};
/** Menüwörter: derselbe Schnitt, weiter gesetzt und etwas kräftiger. Der Punkt im O gehört allein dem Namen. */
styles.menue = { ...styles.majuskel, dot: 0, gap: 188, least: 116, deep: 230, space: 380, thick: 98, thin: 60 };
/** Das O allein, für kleine Bilder */
styles.zeichen = { ...styles.majuskel, thick: 132, thin: 92, dot: 92, over: 0 };
