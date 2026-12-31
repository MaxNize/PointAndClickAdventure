# Licht im Krankenflügel

Ergänzt [Licht und Bild](licht-und-bild.md) um den ersten fertigen Raum von Kapitel 2. Sein Licht ist das Vorbild für die übrigen: blasses gelbes Licht, gekalkte Wände, dunkle Figuren davor. Gold bleibt Leuchtfarbe.

**Leinen trägt das Licht.** Bettzeug und Vorhänge sind die hellen Flächen, Sockel und Balken bleiben dunkel. Wird der Raum flau, liegt es fast immer daran, dass die Wand so hell ist wie die Betten.

## Zeiten und Schichten

Geschaltet wird in `licht.json`, Dinge und ihre Teile in `dinge.json`. Es gilt immer genau ein Stand der Sonne, `src/world/krankenfluegel.test.ts` zählt nach.

| Zeit | Hauptlicht | Schichten | Vor dem Fenster |
|---|---|---|---|
| Tag | `sonne` | `tag-sonne`, `tag-himmel` | gelber Dunst |
| Nacht | `mond`, Stand von `sonne` | `nacht`, `glimmen`, `lampenhof` oder `lampe-weg` | Nachthimmel |
| Zugezogene Vorhänge | `spaltsonne`, Stand von `sonne` | `spalt`, `verhangen` | nichts, die Vorhänge sind gemalt und leuchten |

`look.palette` ist `vorlage`: Die Lampen stehen in blassen Entwurfsfarben, erst die [Farbwelt](vertrag/farbwelten.md) macht daraus Schwefelgelb und Schiefer. So lässt sich die Farbe des Kapitels ändern, ohne neu zu backen. Jede Schicht hat genau eine Rolle. `glimmen` hat keine, es bleibt rot.

## Die eine Lampe

Nachts gibt es nur eine Öllampe. `lampenstrahl` (mit Schatten) und `lampenschein` (2,2 m weit) hängen mit `carried` an `nachtlampe` und wandern mit ihr.

- **Der Strahl sitzt 50 cm unter der Hand.** So wird das Bett daneben nicht zu hell. Die Schatten der Fußgitter fallen damit nach oben zur Wand, man sieht sie aber nur schwach.
- **Abstand zum nächsten Bett mindestens 45 cm.** Näher am Fußgitter überstrahlt das weiße Eisen, egal wie schwach die Lampe ist. Deshalb steht die Trägerin einen Schritt vor den Betten.
- **Ohne Trägerin** wartet beides knapp über der Flamme auf dem Schreibtisch. Rückt man die Lampe an den Rand, übernimmt die gebackene `lampe-weg`, und der Tisch liegt im Dunkeln.
- **Die dunkle Ecke** links bleibt außerhalb der 2,2 m. Ein Test misst den Abstand.

## Fallen

- **`licht.json`, `base.json` und `dinge.json` zählen Zeichen für Zeichen zum gebackenen Licht.** Auch wer dort nur eine Schaltung ändert oder umformatiert, muss neu backen.
- **Der Streifen durch den Vorhangspalt** ist 9 cm breit und trifft Bett 6 neben dem Sitzplatz. Wer den Sitzplatz, das Bett oder `spaltsonne` verschiebt, muss alle drei anpassen, `krankenfluegelDinge.test.ts` rechnet nach.
- **Gemaltes wirft keinen Schatten.** Hinter den zugezogenen Vorhängen hängt darum eine dunkle Bahn (`lining` in `assets-src/krankenfluegel-vorhaenge/drawn.ts`).
- **Die Rückwand hat zwei Häute.** Mit einer fiel Sonne unter den Fensterbänken hindurch und machte helle Flecken unter den Betten.
- **`tuerschein`** steht zur Kamera hin vor der Tür. Die Seite des Türrahmens, die man sieht, bekommt sonst nur violettes Schattenlicht und wirkt rötlich, obwohl sie derselbe Stein ist wie an den Fensterbögen.
- **`spaltschein`** steht vor den Betten und nicht am Spalt. Er gibt Schreibtisch und Plakette Zeichnung, sonst sieht man sie nur von hinten beleuchtet.
- **Weiße Emaille** gibt es nicht als Material. Topf und Schalen sind Kalk auf `stein` und wirken ganz nah wie Steingut.

## Kameras

Die Standardkamera folgt Vita nur zu 65 %. Folgte sie ganz, sähe man links neben der Wand den Himmel, sobald Vita in der Ecke steht. `krankenfluegel.test.ts` rechnet beide Seiten nach, auch für 21:9.

| Ansicht | Wann |
|---|---|
| `r02-lauschen` | nahe Ansicht beim Zuhören, alle sechs Betten im Bild |
| `r02-blatt` | am [Brett](vertrag/brett.md) `r02-lauschen`: Vitas Heft schräg im Vordergrund, darüber alle Betten. Das Heft schwebt vor dem Raum und ist nur am offenen Brett zu sehen (`mat.when`). Wer Ansicht, `position` oder `tilt` ändert, prüft mit `src/world/kapitel2Lauschblatt.test.ts`: Betten frei, Schrift mindestens 22 Bildpunkte hoch |
| `ecke` | erstes Bild der Szene `r02-tinktur`, aus der dunklen Ecke |
| `schreibtisch` | nahe Ansicht an Schreibtisch und Lampe |
| `plakette` | nahe Ansicht der Plakette an Bett 6. Ihr Laufziel liegt abseits der anderen, sonst führe die Kamera bei jedem Klick an Bett 6 dorthin |
| `bett-redire` | Gespräche an Bett 6. Die Szene `r08-geloest` rückt von dort in 8 s 25 cm näher |

Wird Vita beim Lauschen verscheucht (`r02-verscheucht`), wechselt sie den Platz unter Schwarz (`k2.r02.schwarz` in `effekte.json`).
