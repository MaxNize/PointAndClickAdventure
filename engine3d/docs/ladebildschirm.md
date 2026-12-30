# Ladebildschirm „Die Kante“

Solange das Hauptspiel oder Kapitel 1 lädt, füllt ein Raum das Bild. Seine Kante zwischen Wand und Boden liegt auf 74,5 % der Bildhöhe und ist zugleich die Ladelinie: Aus ihr geht das Licht auf. Dieselbe Linie trägt danach das [Hauptmenü](hauptmenue.md) und in der [Eröffnung](eroeffnung.md) das Gefährt. Die Demo behält ihr Kabinett.

| Datei in `src/hauptspiel/` | Inhalt |
|---|---|
| `title/Title.tsx` | Laden und Menü in einem. `titleFor(occasion)` macht daraus den Titel eines Spiels. Das durchgehende Spiel gibt einen Anlass je Kapitel, es gilt der des Stands (`src/gesamt/loading.ts`) |
| `title/ways.ts` | wann der Raum geht und der Horizont aufgeht |
| `loading/EdgeScreen.tsx`, `edge.css` | der Raum: dunkles Bild, helles Bild, Vordergrund, Staub, Blenden |
| `loading/Name.tsx`, `loading.css` | Name auf der Linie oder Karte des Kapitels, Störung, Hinweis |
| `loading/pace.ts` | alle Zeiten, ohne Uhr rechenbar |
| `loading/start.ts`, `../kapitel1/loading.ts` bis `../kapitel3/loading.ts` | welche Räume zu welchem Spiel gehören |

## Ablauf

1. Sofort: Dunkel, Linie und Name. Beide warten auf kein Bild.
2. Der erste Raum erscheint, sobald seine Bilder entziffert sind, und wird in 5 s von selbst zu 62 % hell. Den Rest bringt der Ladestand.
3. Die Linie wächst. Wo sie hinreicht, leuchtet der Buchstabe des Namens auf.
4. Dauert es länger als 15 s, zieht sich das Licht auf die Linie zurück, und der nächste Raum geht auf, dann alle 13 s einer. Ab 88 % kommt keiner mehr. Seine Bilder werden erst 7 s vorher geholt.
5. Fertig: Der Raum steht 1,2 s ganz im Licht, dann zieht es sich in 1,7 s auf die Linie zurück. Während der Raum ausblendet, geht dahinter der Horizont auf, und die weiße Schrift kühlt mit dem ersten Licht zu Gold ab (`cools` in `menu/horizon/light.ts`). Dann wird sie zum Scherenschnitt, so weit das Gold seiner Flanken schon da ist (`fades`). Jeder Abschnitt beginnt erst, wenn der davor zu sehen war: Steht das Bild kurz, verschiebt sich alles, und nichts fällt aus.

**Kapitel 1** zeigt statt des Namens „ALBEDO / Stille Gesichter“, in der Form der Karte „NIGREDO / Der erste Schnitt“ am Ende des Abschieds. **„Bewegung verringern“** lässt Fahrt, Staub und Atem der Linie weg, das Licht geht weiter ruhig auf und unter.

**Leinwand der Welt:** Solange der Titel ganz deckt, lässt der Browser sie weg. Beim ersten Einbinden steht das Bild rund eine Sekunde. `data-open` legt diesen Halt gleich hinter das Laden, solange der Raum ruhig im Licht steht. Wer den Titel umbaut, behält beides bei: einen deckenden Grund und einen Augenblick ohne Bewegung.

**Regel: nur `transform` und `opacity` bewegen,** und das in langen Übergängen aus CSS statt in Schritten aus JavaScript. Das Laden der Welt belegt den Hauptfaden immer wieder, solche Übergänge laufen trotzdem weiter.

## Mit einem Spielstand

Was der Titel dann zeigt, steht in [Spielstand](vertrag/spielstand.md#was-der-titel-bekommt). Für den Ladebildschirm heißt das:

- **Fortsetzen:** „Fortsetzen“ steht schon über dem hellen Raum und gilt ab `ready`. Wer wartet, sieht den Horizont aufgehen. Nach dem Klick blendet das ganze Bild in 0,4 s ins Spiel aus, was immer gerade zu sehen ist.
- **Ein anderer Tab hat weitergespielt:** `resume()` lädt die Seite neu. Der Titel erkennt es an `beforeunload` und blendet nicht aus, sonst sähe man kurz den überholten Raum (`data-away`). Sein Licht geht aus, und der neue Ladebildschirm beginnt im Dunkeln.
- **Das Spiel öffnet sich nach dem Neuladen von selbst:** Das Menü erscheint dann gar nicht.

## Ansehen, ohne die Welt zu laden

`GAME=hauptspiel npm run dev`, dann `/entwurf/laden.html` mit: `dauer=12` (Sekunden), `stand=0.5` (Ladestand anhalten, 1 ist fertig), `anlass=kapitel1`, `stoerung=1`, `hinweis=1`, `spielstand=da` (oder `alt`, `kaputt`, `tab`).

## Bilder

Sie liegen als Modul in `loading/bilder/`, nur die Bilder des gebauten Spiels kommen in den Build. AVIF, 2560 × 1440, 10 Bit. `pictures.test.ts` begrenzt das erste Bild mit allen Ebenen auf 350 KB und alle zusammen auf 1,5 MB.

| Name | Spiel, Raum | `p` und Zielpunkt | Bildwinkel | Zustand (Flags) |
|---|---|---|---|---|
| `korridor` | Hauptspiel, `korridor` | 4.2, 0.7, 7.8 → 8.2, 0 | 38 | Abendrot: `korridor.betreten`. `-vorn` ist der Unterschied zur Aufnahme ohne die Säule |
| `zimmer` | Hauptspiel, `zimmer` | 5.4, 0.75, 4.9 → 3.2, 0.2 | 36 | `tag.abend`, dunkel mit `zimmer.lampe-aus` |
| `korridor-nacht` | Hauptspiel, `korridor` | 10.6, 0.32, 3.6 → 7.0, 0 | 34 | `korridor.abend`, `tag.abend` |
| `professorenzimmer` | Kapitel 1 | 6.6, 0.55, 6.6 → 4.0, 0.2 | 42 | `zeit.s1w1` |
| `lehrsaal` | Kapitel 1 | 7.6, 1.35, 6.6 → 4.3, 2.4 | 46 | `lehrsaal.laden-1` bis `-3`, `lehrsaal.dunkel`. `-vorn` ist das Planetenwerk |
| `lehrgang` | Kapitel 1 | 3.2, 0.7, 2.7 → 11.5, 1.7 | 44 | `zeit.s1w19`, `k1.r03.vorbei` |

- **Aufnehmen:** `npm run shot -- --scene game --size 2560x1440 --query "ui=0&title=0&room=korridor&flags=korridor.betreten&gfx=output:1440p,upscale:native" --view "4.2,0.7,7.8>8.2,1.68,0@38"`, vorher `GAME` setzen. Die Höhe des Zielpunkts so wählen, dass die Kante auf 74,5 % liegt. Figuren dürfen nicht im Bild sein.
- **Dunkle Fassung:** eine zweite Aufnahme derselben Kamera (`zimmer`) oder die helle, abgedunkelt. Nie eine andere Tageszeit: Auf halbem Weg ständen sonst Mond und Abendrot zugleich im Fenster.
- **Umwandeln:** `ffmpeg -i roh.png -vf "scale=2560:1440:out_color_matrix=bt709:out_range=pc,format=yuv420p10le" -c:v libaom-av1 -still-picture 1 -crf 30 -color_primaries bt709 -color_trc iec61966-2-1 -colorspace bt709 -color_range pc ziel.avif`. Zum Abdunkeln davor `colorchannelmixer=rr=.34:gg=.32:bb=.52:rb=.03:gb=.02`, beim Korridor `rr=.17:rb=.05:gg=.30:gb=.03:bb=.5:br=.03`, dann ist das Rot der Sonne fast weg.
- **Nichts verraten:** jedes neue Bild in 1:1 ansehen, vor allem die Fenster. Kein Blick nach draußen und nichts, was man erst im Spiel entdeckt. Lesbare Rezepte und Aushänge unscharf machen, so wie Tafel (`lehrsaal`) und Aushang (`lehrgang`).
