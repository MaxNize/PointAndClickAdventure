# Licht im Lehrsaal

Ergänzt [Licht und Bild](licht-und-bild.md) um den ersten Raum von Kapitel 1.

**Der Lehrsaal wird dunkel** (Kapitel 1, Flags `lehrsaal.laden-1` bis `-3`): Jedes Flag schließt ein Fenster mit dem Clip `verdunkeln` des Assets (`laeden.json`, `hold`, rückwärts geht es wieder auf). Die Schattenkarte der Sonne zieht von selbst nach, denn bewegte Läden zeichnet `src/render/shadowCache.ts` jedes Bild neu. Die Sonne bleibt deshalb an: Durch die gesägten Sterne wirft sie Lichtpunkte auf den Boden. Was sie im Raum nachahmt, geht je Fenster aus (`himmel-1`, `fleck-1` und weiter, Schichten `fenster-1` bis `-3` in `licht.json`). Mit dem dritten Fenster kommt `glut-nacht` (Ofen). Die Schicht `nacht` (Kessel, Leuchtstein, Schein der Sterne, violette Luft) folgt 1,1 s später mit dem Flag `lehrsaal.dunkel`: Dann sind beide Läden zu, erst jetzt leuchtet der Stein. Beim Öffnen geht dieses Flag zuerst.

- **Nicht über die Belichtung abdunkeln.** Die Stimmungen `daemmer-1`, `daemmer-2` und `dunkel` färben nur noch, sonst verschluckt der Saal das Licht des Ofens.
- **Läden** (`assets-src/lehrsaal-fenster-1/shutter.ts`, Ablauf in `shut.ts`): Zweiteilig, offen liegen sie in der Laibung und verdecken weder Fenster noch Türfahrt. Erst klappt der innere Flügel auf, dann schlägt der Laden zu, zuletzt schließt ein Fächer aus acht Brettchen den Bogen. Die Fugen deckt der Fensterrahmen dahinter.
- **Klang der Läden** (`fensterladen-zu` und `fensterladen-auf` in `src/features/sound/blocks/lehrsaal.ts`): Er startet mit dem Clip und trägt dessen Vorlauf in sich, der Schlag sitzt bei 0,8 und 1,04 s. Ein Test vergleicht die Zeiten mit `shut.ts`.
- **Zeichenaufrufe:** Beschläge der Läden werfen keinen Schatten, das unterste Brettchen des Fächers bewegt sich nie und verschmilzt mit dem Rest.
- **Feuer im Athanor** (`feuer.json`): zwei Flammen (`flame`), Funken und zwei Lagen Glut. Glut und Ofenlicht (Schicht `glut`) hängen am selben Signal und atmen im selben Takt.
- **Rechte Wand am Abend:** `tuerschein` kommt vom Bleiglas der Tür, `abendwand` ist der Abpraller der Sonnenflecken und geht mit dem dritten Fenster aus. `saum-tuer` hebt Figuren dort ab.
- **Farben für die Farbwelt von Kapitel 1** stehen an je einer Stelle: Putz in `weather` (`lehrsaal-huelle/index.ts`), Himmel in `aussicht-korridor/{brush,sky}.ts`, Grundlicht in `look.baked.ambient`.
