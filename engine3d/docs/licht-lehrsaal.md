# Licht im Lehrsaal

Ergänzt [Licht und Bild](licht-und-bild.md) um den ersten Raum von Kapitel 1.

**Der Lehrsaal wird dunkel** (Kapitel 1, Flags `lehrsaal.laden-1` bis `-3`): Jedes Flag schließt ein Fenster mit dem Clip `verdunkeln` des Assets (`laeden.json`, `hold`, rückwärts geht es wieder auf). Die Schattenkarte der Sonne zieht von selbst nach, denn bewegte Läden zeichnet `src/render/shadowCache.ts` jedes Bild neu. Die Sonne bleibt deshalb an: Durch die gesägten Sterne wirft sie Lichtpunkte auf den Boden. Was sie im Raum nachahmt, geht je Fenster aus (`himmel-1`, `fleck-1` und weiter, Schichten `fenster-1` bis `-3` in `licht.json`). Mit dem dritten Fenster kommt `glut-nacht` (Ofen). Die Schicht `nacht` (Kessel, Leuchtstein, Schein der Sterne, blauviolette Luft) folgt 1,1 s später mit dem Flag `lehrsaal.dunkel`: Dann sind beide Läden zu, erst jetzt leuchtet der Stein. Beim Öffnen geht dieses Flag zuerst.

- **Nicht über die Belichtung abdunkeln.** Die Stimmungen `daemmer-1`, `daemmer-2` und `dunkel` heben nur den Kontrast und nehmen höchstens 8 % Belichtung, sonst verschluckt der Saal das Licht des Ofens. Sie tönen auch nicht: Das Blau kommt aus `nachtluft` und `nachtluft-links`, so bleiben Leuchtstein, Tränke und Augen, wie sie sind.
- **Läden** (`assets-src/lehrsaal-fenster-1/shutter.ts`, Ablauf in `shut.ts`): Zweiteilig, offen liegen sie in der Laibung und verdecken weder Fenster noch Türfahrt. Erst klappt der innere Flügel auf, dann schlägt der Laden zu, zuletzt schließt ein Fächer aus acht Brettchen den Bogen. Die Fugen deckt der Fensterrahmen dahinter.
- **Klang der Läden** (`fensterladen-zu` und `fensterladen-auf` in `src/features/sound/blocks/lehrsaal.ts`): Er startet mit dem Clip und trägt dessen Vorlauf in sich, der Schlag sitzt bei 0,8 und 1,04 s. Ein Test vergleicht die Zeiten mit `shut.ts`.
- **Zeichenaufrufe:** Beschläge der Läden werfen keinen Schatten, das unterste Brettchen des Fächers bewegt sich nie und verschmilzt mit dem Rest.
- **Feuer im Athanor** (`feuer.json`): zwei Flammen (`flame`), Funken und zwei Lagen Glut. Glut und Ofenlicht (Schicht `glut`) hängen am selben Signal und atmen im selben Takt.
- **Rechte Wand:** `tuerschein` kommt vom Bleiglas der Tür, `abendwand` ist der Abpraller der Sonnenflecken und geht mit dem dritten Fenster aus. `saum-tuer` hebt Figuren dort ab.

## Farben (Albedo)

Der Lehrsaal ist das Stilvorbild der Räume von Kapitel 1. Seine Lampen sind direkt in der [Farbwelt](vertrag/farbwelten.md) `albedo` geschrieben und gebacken (`look.palette`). Im Herbst wird hier also nichts umgerechnet, Winter, Frühling, Kapitel 2 und Kapitel 3 färbt die Engine über die Rollen. Die Aussicht ist je Farbwelt gemalt (`assets-src/aussicht-lehrsaal`), das Signal `aussicht` in `licht.json` zeigt sie immer.

| Licht | Farbe | Rolle |
|---|---|---|
| Sonne im Fenster, Lichtkante der Figuren | `#c6dcff`, `#c4dcff` | `sonne` |
| Himmel, Flecken auf dem Boden | `#93b6ee`, `#7c9cdc` | `himmel` |
| Abpraller an Decke und rechter Wand (`abendrot`, `abendwand`) | `#7c98e0`, `#6c80e0` | `himmel` |
| Grundlicht oben und unten | `#4448c0`, `#3a3080` | von selbst `schatten` |
| Dunst und Lichtbahn | `#98b8ec` | von selbst `dunst` |
| Nachtluft, Schein der Sterne | `#3c50ff`, `#4454f0`, `#bcd0f4` | keine |
| Ofen, Feuer unter dem Kessel | `#ff7a30` | `lampe` |
| Tür | `#ffb060` | keine, teilt sich `ruhe` mit dem Kessel |

- **Warm sind nur kleine Inseln:** Ofen und Kesselfeuer haben halb so viel Licht wie im früheren Abendrot, die Tür ein Drittel.
- **Rötlicher Putz bleibt.** Silber wird darauf leicht violett, das ist so gewollt.
- **Blau auf rötlichem Putz braucht viel Stärke.** Die Oberfläche schluckt es, deshalb steht `nachtluft` auf 12.
- **Aussicht:** `silber` in `aussicht-korridor/{brush,sky,land}.ts`, derselbe Blick wie `tag` ohne Sonnenscheibe. Der Korridor benutzt diese Fassung noch nicht.
- **Winter:** In den Winterwochen steht `part:aussicht-schnee` vor den Fenstern, derselbe Blick mit Schnee auf Dächern, Kuppel und Hängen (`view` mit `snow`, gemalt in `aussicht-korridor/snow.ts`), dazu fällt draußen leichter Schnee (`schnee-draussen` in `effekte.json`). Beides schaltet das Raumteil `jahr-schnee` (`jahreszeiten.json`). Die Wochen stehen in `room.json`: Kapitel 1 nennt 19 und 20, Kapitel 2 setzt sie unter `inheritedParts` neu auf 17 und 20. Das Licht im Raum bleibt gleich.
- **Die goldene Sonne im Planetenwerk** ist stumpfer als früher (`balls.ts`). Blank wirkte sie im weißen Licht wie Seelengold.
- **Sonne ohne gebackenen Anteil** (`"bake": "none"`): Ihren Schein im Raum tragen `himmel-*`, `fleck-*` und `abend*`, damit jedes Fenster einzeln ausgeht.
