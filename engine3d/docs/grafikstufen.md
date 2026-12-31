# Grafikstufen

Welche Stufen es gibt, was jede rechnet, womit das Spiel startet und was es sich merkt. Wie das Bild entsteht, steht in der [Bildkette](bildkette.md).

## Stufen

| | Niedrig | Mittel | Hoch | Ultra |
|---|---|---|---|---|
| Startstufe | ohne WebGPU | eingebaute und unbekannte Grafik | eigene Grafikkarte | nie |
| Ausgabe mit WebGPU, sonst 1080p | 1080p | 1080p | 1440p | 1440p |
| Innenauflösung (`upscale`) | 0,57 | 0,57 | 0,57 | 1,0 |
| Bildgrenze | 60 | 60 | 60 | 30 |
| Oberflächen (`surface`) | hoch | mittel | hoch | hoch |
| Verdeckung (`indirect`) | aus | mittel | hoch | ultra |
| Lichtbahnen (`godrays`) | aus | mittel | hoch | ultra |
| Spiegelung, Spiegelboden (`ssr`, `floor`) | aus | mittel | hoch | hoch |
| Leuchten (`bloom`) | hoch | mittel | hoch | hoch |
| Schatten (`shadows`) | niedrig | hoch | hoch | hoch |
| Kontaktschatten, Glas, Samt, Hitze, Bewegung, Tiefenschärfe | aus | an | an | an |
| Figuren (`models`) | hoch | hoch | hoch | ultra |

Eine Güte heißt wie die Stufe, zu der sie gehört. Ihre Zahlen stehen in `src/render/quality.ts`, die Stufen in `PRESETS` (`src/app/graphics.ts`). **Die Innenauflösung einer Stufe steht an zwei Stellen:** `PRESETS` (`upscale`) und `QUALITY` (`renderScale`).

## Startstufe

Ohne gespeicherte Wahl und ohne `quality=` richtet sich die Stufe nach der Grafik (FA-E-97). `gpuKind` (`src/render/gpuKind.ts`) unterscheidet `eigen`, `eingebaut` und `unbekannt`, `startPreset` macht daraus die Stufe.

1. **Ersatz- oder Softwaregrafik:** unbekannt.
2. **Der Hersteller genügt** bei NVIDIA (eigen), Apple, Qualcomm und Arm (eingebaut).
3. **AMD und Intel** bauen beides, dort entscheidet der Name. WebGPU nennt ihn nur mit einem Entwicklerschalter, sonst fragt `webglName` einen kurzen WebGL-Kontext, der gleich wieder freigegeben wird.
4. **Unbekannt** ist alles andere: ein fremder Hersteller, kein Name, oder WebGL läuft auf der Karte eines anderen Herstellers (Laptop mit zwei Karten).

**Der Name bleibt auf dem Rechner:** Er wird weder gespeichert noch gesendet noch protokolliert. Weiter geht nur die Art. Fehlt ein Gerät, kommt sein Name zuerst in `gpuKind.test.ts`, dann das Muster in `BY_NAME`.

**Nur wenn nötig:** `gpu` in `RendererInfo` bestimmt die Art erst beim ersten Lesen. Steht eine Stufe im Speicher oder in der Adresse, entsteht kein WebGL-Kontext.

Der [Figurenraum](figurenraum.md) startet mit WebGPU immer in Hoch, damit Figuren auf jedem Rechner gleich aussehen.

## Speicher

Unter `kabinett3d.grafik` steht nur, was jemand gewählt hat: die Voreinstellung mit Namen und jede Abweichung davon. So erreicht eine neue Vorgabe auch, wer schon einmal im Menü war. Wer nie etwas gewählt hat, bekommt bei jedem Start die Startstufe.

- **Ausgabe und Bildgrenze** zählen erst als gewählt, wenn sie jemand anklickt. Sonst folgen sie der Stufe.
- **Geschrieben wird Fassung 4.** Ältere liest `graphicsStore.ts` und übersetzt sie (FA-E-99): `mittel` hieß früher, was jetzt `niedrig` heißt, und Effekte waren nur an oder aus (`true` wird die Güte der Stufe).
- **Ein altes `mittel` ohne gewählte Ausgabe** zeichnete mit WebGPU 1440p. Dort gilt 1440p als gewählt, denn Niedrig zeichnet jetzt 1080p.
- **Fassung 1 und 2 enthielten alles:** 1080p, in Hoch 0,67 und die Bildgrenze der Stufe gelten dort nicht als gewählt.

## Werkzeuge

`launch()` (`tools/lib/browser.mjs`) legt Hoch in den leeren Speicher. So hängen Bilder und Messungen nicht am Rechner. `quality=` geht vor. Mit `{ preset: null }` bleibt der Speicher leer, mit `{ developer: false }` fehlen die Entwicklerschalter wie bei Spielern. Ohne WebGPU bleibt es bei Niedrig. `npm run e2e:startstufe` prüft die Startstufe im Browser.

## Einstellungen

`ctx.settings.graphics` hält sie, `change({ … })` ändert sie und speichert unter `kabinett3d.grafik`. Was in der Adresse steht (`quality=`, `gfx=`), geht vor und wird nicht gespeichert. Werte und Regeln stehen in `src/app/graphics.ts`.

| Wert | Bedeutung |
|---|---|
| `preset` | `niedrig`, `mittel`, `hoch`, `ultra`. Mittel hat jeden Effekt von Hoch, sparsamer gerechnet, und zeichnet 1080p. Eine Einzeländerung macht `eigene` daraus |
| `output` | größte Ausgabe: `720p`, `900p`, `1080p` (Vorgabe in Niedrig, Mittel und bei WebGL2), `1440p` (Vorgabe ab Hoch). Mehr Bildpunkte, als das Fenster hat, gibt es nicht. `nativ` rechnet genau diese, ohne Obergrenze |
| `upscale` | Innenauflösung je Achse: `performance` 0,5, `balanced` 0,57 (Vorgabe in Niedrig, Mittel und Hoch), `quality` 0,67, `ultraQuality` 0,75, `native` 1,0 (Vorgabe in Ultra). Handwahl schaltet `adaptive` aus |
| `fps` | Grenze: 30, 60 oder `unbegrenzt`. Gezeichnet wird jedes n-te Bild des Schirms, das der Grenze am nächsten kommt, damit alle Abstände gleich sind: 60 ergibt bei 120 Hz 60, bei 144 Hz 72, bei 75 Hz 75. `unbegrenzt` zeichnet jedes Bild des Schirms, mehr gibt der Browser nicht her. Der Kern bekommt immer die volle Zeit |
| `indirect`, `godrays`, `ssr`, `floor`, `bloom` | Verdeckung (GTAO), Lichtbahnen, Spiegelung, [spiegelnder Boden](bildkette.md#spiegelnder-boden) und Leuchten, je mit Güte: `aus`, `mittel`, `hoch`, die ersten beiden auch `ultra`. In der Adresse heißt `0` aus und `1` die Güte der Stufe. Was eine Güte rechnet, steht in den Tabellen in `src/render/quality.ts`. Ein Wechsel ändert nur Werte, allein die Verdeckung baut dabei ein Programm neu |
| `shadows` | `niedrig`, `hoch`. `niedrig` halbiert die Kantenlänge der Schattenkarten |
| `dof` | Tiefenschärfe in Nahaufnahmen |
| `surface` | Muster der Oberflächen: `hoch` wie gemalt, `mittel` liest sie eine [Verkleinerungsstufe](bildkette.md#anisotrope-filterung) früher, ganz nahe Flächen bleiben scharf (`coarseness` in `filter.ts`) |
| `anisotropy` | anisotrope Filterung der Oberflächen: 1 (aus), 2, 4, 8 (Vorgabe in jeder Voreinstellung). Kosten der Stufen: noch nicht ohne Fremdlast gemessen |
| `models` | [Fassung der Figuren](vertrag/figur.md#normale-und-feine-fassung): `hoch` lädt die normale, `ultra` die feine (Vorgabe in Ultra). Gilt ab dem nächsten Start, im laufenden Spiel wird keine Figur getauscht. Welche Datei lädt, entscheidet `src/app/modelFiles.ts` |
| `motion` | [Bewegungsunschärfe](bildkette.md#bewegungsunschärfe) für Gegenstände und Figuren, an ab Mittel |
| `adaptive` | Innenauflösung nach Last wechseln, noch ohne Wirkung. Nur in Niedrig an: Ab Mittel kämen unter Last die Schlieren zurück |
| `glass`, `sheen` | Glas bricht das Bild dahinter, Samt schimmert, siehe [Glas und Samt](licht-und-bild.md#glas-und-samt) |
| `heat` | Hitzeflimmern, siehe [Effekte](effekte.md#hitzeflimmern) |
| `contact` | Kontaktschatten des Hauptlichts, siehe [Kontaktschatten](bildkette.md#kontaktschatten) |

## Grafikmenü

`src/ui/grafik`, im Titel und im Spiel (Knopf oder Taste G). `rows.ts` ist die Tabelle dazu: **Ein neuer Schalter braucht dort eine Zeile.** Was noch keine Wirkung hat (`adaptive`), steht nicht darin, und „Figurenmodelle“ fehlt, solange keine feine Figur gebaut ist (`isShown`). Neben Auflösung und FSR stehen die wirklich gerechneten Bildpunkte, sie folgen auch der Fenstergröße.

- **Aufbau:** Voreinstellung oben, darunter zwei Spalten: links Bild und Licht, rechts Material und Effekte sowie Anzeige. Alle Stufen und Güten heißen in dieser Reihenfolge Aus, Niedrig, Mittel, Hoch, Ultra, Maximum (`GRADES`), sonst gibt es nur Aus und An. Erklärungen unter den Namen gibt es nicht. In Fenstern unter etwa 900 Punkten Breite stehen die Gruppen untereinander, dann rollt das Blatt. In 1080 Punkten ist noch Platz für eine Zeile links.
- **Voreinstellung:** `fps` und `output` gehören nicht zum Vergleich mit der Voreinstellung, nur die Effekte und `upscale` machen „Eigene“ daraus. Hoch erreichte in 1440p mit 0,57 bei ruhigem Rechner in der Werkstatt 66, in der Rotunde 72 und im Maschinenraum 71 FPS. Wer die Ausgabe nie gewählt hat, bekommt beim Wechsel die der neuen Stufe.
- **Umbau:** `game.rebuild` sagt, ob die Kette gerade umgebaut wird. Dann steht unten „Das Licht wird umgebaut“. Läuft eine Zwischensequenz, wartet der Umbau, bis das Menü zu und sie vorbei ist.
- **Ohne WebGPU** heißt „FSR 3.1 Upscaling“ dort „Hochskalierung“, mit denselben Faktoren.
- **Figuren** (dunkel, farbig) und Performance-Overlay liegen in `ctx.settings` und unter `kabinett3d.anzeige` (`displayStore.ts`), nicht bei der Bildkette. Beide Fassungen der Figuren sind schon beim Laden übersetzt.
