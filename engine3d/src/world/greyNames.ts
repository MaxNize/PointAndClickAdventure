/** Schrift auf Graukästen ohne Hotspot. Die ID eines Assets ist für den Code, im Bild steht ein deutscher Name. */
const NAMES: Record<string, string> = {
  "bibliothek-leiter": "Leiter", "bibliothek-lesetisch": "Lesetisch", "buecher-boden": "Bücher", fensterlicht: "Licht vom Fenster", gefaehrt: "Gefährt", "lehrsaal-fenster": "Fenster", mitschueler: "Mitschüler", "professor-regal": "Regal",
  "professor-sessel": "Sessel", "professor-globus": "Globus", "professor-kiste": "Kiste", "professor-teppich": "Teppich", "professor-wand": "Hakenleiste", "professor-voegel": "Vögel", "r03-kesselinhalt": "Kesselinhalt", "r03-topf": "Topf", "bibliothek-regal": "Regal",
  "saeule-blei": "Säule", "saeule-gold": "Säule", vorfuehrtisch: "Vorführtisch", "bank-links": "Bank", "bank-rechts": "Bank", "fenster-hoch": "Fenster",
  "krankenfluegel-bett": "Bett", "krankenfluegel-ablage": "Truhe", "anwesen-tisch": "Tafel", "anwesen-familie": "Familie", "anwesen-vorhang": "Vorhang", "wachgang-bogen": "Bogen", "wachgang-mauer": "Mauer", "wachgang-meteor": "Incendium",
  "platz-abend-huelle": "Boden", "platz-abend-stein": "Incendium", "platz-abend-scherben": "Trümmer", "platz-abend-krater": "Krater", "platz-abend-ring": "Ring", "platz-abend-frueher": "Incendium",
};

/** Name zur ID, die Nummer am Ende zählt nicht mit. Ein Asset ohne Eintrag heißt wie sein Wort, groß geschrieben. */
export function greyName(id: string): string {
  const kind = id.replace(/-\d+$/, "");
  return NAMES[kind] ?? kind.charAt(0).toUpperCase() + kind.slice(1).replaceAll("-", " ");
}
