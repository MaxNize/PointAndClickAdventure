# Licht im Lehrsaal

Ergänzt [Licht und Bild](licht-und-bild.md) um den ersten Raum von Kapitel 1.

**Der Lehrsaal wird dunkel** (Kapitel 1, Flags `lehrsaal.laden-1` bis `-3`): Jedes Flag schließt zwei Läden (`laeden.json`, Haltungen mit Feder). Die Schattenkarte der Sonne zieht von selbst nach, denn bewegte Läden zeichnet `src/render/shadowCache.ts` jedes Bild neu. Die Sonne bleibt deshalb an: Durch die gesägten Sterne wirft sie Lichtpunkte auf den Boden. Was sie im Raum nachahmt, geht je Fenster aus (`himmel-1`, `fleck-1` und weiter, Schichten `fenster-1` bis `-3` in `licht.json`). Mit dem dritten Fenster kommen die Schichten `nacht` (Ofen, Kessel, Schein der Sterne, violette Luft) und `stein` (Leuchtstein).

- **Nicht über die Belichtung abdunkeln.** Die Stimmungen `daemmer-1`, `daemmer-2` und `dunkel` färben nur noch, sonst verschluckt der Saal das Licht des Ofens.
- **Läden** (`assets-src/lehrsaal-fenster-1/shutter.ts`) greifen 3,5 cm über das Gewände, sonst fällt ringsum ein heller Strich herein. Offen stehen sie bei 103° bis 108°, weiter stießen die Nachbarn aneinander (`lehrsaal-huelle/lehrsaal.test.ts`).
- **Farben für die Farbwelt von Kapitel 1** stehen an je einer Stelle: Putz in `weather` (`lehrsaal-huelle/index.ts`), Himmel in `aussicht-korridor/{brush,sky}.ts`, Grundlicht in `look.baked.ambient`.
