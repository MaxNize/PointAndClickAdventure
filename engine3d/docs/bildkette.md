# Bildkette

`src/render/pipeline.ts` zeichnet jedes Bild: Hauptpass (Farbe, Normale, Bewegung, siehe [hauptpass.md](hauptpass.md)), dahinter die Kette aus `src/render/chain.ts`.

Verdeckung → Kontaktschatten → Spiegelung → Lichtbahnen → Tiefenschärfe (alles in Innenauflösung) → Kantenglättung auf Ausgabegröße → Bewegungsunschärfe → Leuchten → Vignette → Effekte → Bildstimmung → Saum und Nahansicht.

## Einstellungen

`ctx.settings.graphics` hält sie, `change({ … })` ändert sie und speichert unter `kabinett3d.grafik`. Was in der Adresse steht (`quality=`, `gfx=`), geht vor und wird nicht gespeichert. Werte und Regeln stehen in `src/app/graphics.ts`.

| Wert | Bedeutung |
|---|---|
| `preset` | `niedrig`, `mittel`, `hoch`, `ultra`. Mittel hat jeden Effekt von Hoch, sparsamer gerechnet, und zeichnet 1080p. Eine Einzeländerung macht `eigene` daraus |
| `output` | größte Ausgabe: `720p`, `900p`, `1080p` (Vorgabe bei WebGL2), `1440p` (Vorgabe, in Mittel 1080p). Mehr Bildpunkte, als das Fenster hat, gibt es nicht. `nativ` rechnet genau diese, ohne Obergrenze |
| `upscale` | Innenauflösung je Achse: `performance` 0,5, `balanced` 0,57 (Vorgabe in Niedrig, Mittel und Hoch), `quality` 0,67, `ultraQuality` 0,75, `native` 1,0 (Vorgabe in Ultra). Handwahl schaltet `adaptive` aus |
| `fps` | Grenze: 30, 60 oder `unbegrenzt`. Gezeichnet wird jedes n-te Bild des Schirms, das der Grenze am nächsten kommt, damit alle Abstände gleich sind: 60 ergibt bei 120 Hz 60, bei 144 Hz 72, bei 75 Hz 75. `unbegrenzt` zeichnet jedes Bild des Schirms, mehr gibt der Browser nicht her. Der Kern bekommt immer die volle Zeit |
| `indirect`, `godrays`, `ssr`, `floor`, `bloom` | Verdeckung (GTAO), Lichtbahnen, Spiegelung, [spiegelnder Boden](#spiegelnder-boden) und Leuchten, je mit Güte: `aus`, `mittel`, `hoch`, die ersten beiden auch `ultra`. In der Adresse heißt `0` aus und `1` die Güte der Stufe. Was eine Güte rechnet, steht in den Tabellen in `src/render/quality.ts`. Ein Wechsel ändert nur Werte, allein die Verdeckung baut dabei ein Programm neu |
| `shadows` | `niedrig`, `hoch`. `niedrig` halbiert die Kantenlänge der Schattenkarten |
| `dof` | Tiefenschärfe in Nahaufnahmen |
| `surface` | Muster der Oberflächen: `hoch` wie gemalt, `mittel` liest sie eine [Verkleinerungsstufe](#anisotrope-filterung) früher, ganz nahe Flächen bleiben scharf (`coarseness` in `filter.ts`) |
| `anisotropy` | anisotrope Filterung der Oberflächen: 1 (aus), 2, 4, 8 (Vorgabe in jeder Voreinstellung). Kosten der Stufen: noch nicht ohne Fremdlast gemessen |
| `models` | [Fassung der Figuren](vertrag/figur.md#normale-und-feine-fassung): `hoch` lädt die normale, `ultra` die feine (Vorgabe in Ultra). Gilt ab dem nächsten Start, im laufenden Spiel wird keine Figur getauscht. Welche Datei lädt, entscheidet `src/app/modelFiles.ts` |
| `motion` | [Bewegungsunschärfe](#bewegungsunschärfe) für Gegenstände und Figuren, an ab Mittel |
| `adaptive` | Innenauflösung nach Last wechseln, noch ohne Wirkung. Nur in Niedrig an: Ab Mittel kämen unter Last die Schlieren zurück |
| `glass`, `sheen` | Glas bricht das Bild dahinter, Samt schimmert, siehe [Glas und Samt](licht-und-bild.md#glas-und-samt) |
| `heat` | Hitzeflimmern, siehe [Effekte](effekte.md#hitzeflimmern) |
| `contact` | Kontaktschatten des Hauptlichts, siehe [Kontaktschatten](#kontaktschatten) |

### Grafikmenü

`src/ui/grafik`, im Titel und im Spiel (Knopf oder Taste G). `rows.ts` ist die Tabelle dazu: **Ein neuer Schalter braucht dort eine Zeile.** Was noch keine Wirkung hat (`adaptive`), steht nicht darin, und „Figurenmodelle“ fehlt, solange keine feine Figur gebaut ist (`isShown`). Neben Auflösung und FSR stehen die wirklich gerechneten Bildpunkte, sie folgen auch der Fenstergröße.

- **Aufbau:** Voreinstellung oben, darunter zwei Spalten: links Bild und Licht, rechts Material und Effekte sowie Anzeige. Alle Stufen und Güten heißen in dieser Reihenfolge Aus, Niedrig, Mittel, Hoch, Ultra, Maximum (`GRADES`), sonst gibt es nur Aus und An. Erklärungen unter den Namen gibt es nicht. In Fenstern unter etwa 900 Punkten Breite stehen die Gruppen untereinander, dann rollt das Blatt. In 1080 Punkten ist noch Platz für eine Zeile links.
- **Voreinstellung:** `fps` und `output` gehören nicht zum Vergleich mit der Voreinstellung, nur die Effekte und `upscale` machen „Eigene“ daraus. Ohne eigene Wahl gilt Hoch in 1440p mit 0,57 (Werkstatt 66, Rotunde 72, Maschinenraum 71 FPS bei ruhigem Rechner), bei WebGL2 Niedrig in 1080p. Das steht an einer Stelle: `startPreset`, die Werte in `PRESETS` (beide in `graphics.ts`). Wer die Ausgabe nie gewählt hat, bekommt beim Wechsel die der neuen Stufe.
- **Speicher:** Er hält nur fest, was jemand gewählt hat, also die Voreinstellung mit Namen und jede Abweichung davon. So erreicht eine neue Vorgabe auch, wer schon einmal im Menü war. Geschrieben wird Fassung 4. Ältere liest `graphicsStore.ts` und übersetzt sie: `mittel` hieß früher, was jetzt `niedrig` heißt, und Effekte waren nur an oder aus (`true` wird die Güte der Stufe). Fassung 1 und 2 enthielten alles: 1080p, in Hoch 0,67 und die Bildgrenze der Stufe gelten dort nicht als gewählt.
- **Umbau:** `game.rebuild` sagt, ob die Kette gerade umgebaut wird. Dann steht unten „Das Licht wird umgebaut“. Läuft eine Zwischensequenz, wartet der Umbau, bis das Menü zu und sie vorbei ist.
- **Ohne WebGPU** heißt „FSR 3.1 Upscaling“ dort „Hochskalierung“, mit denselben Faktoren.
- **Figuren** (dunkel, farbig) und Performance-Overlay liegen in `ctx.settings` und unter `kabinett3d.anzeige` (`displayStore.ts`), nicht bei der Bildkette. Beide Fassungen der Figuren sind schon beim Laden übersetzt.

### Performance-Overlay

Taste L, Grafikmenü oder `leistung=1`. Zahlen als Mittel über eine halbe Sekunde, der Graph zeigt die letzten 240 Bilder. Messung: `src/render/frameMeter.ts` und `gpuTime.ts`, Anzeige: `src/ui/leistung`.

| Zahl | Bedeutung |
|---|---|
| Frametime | Abstand zweier gezeichneter Bilder, auch das Warten auf den Schirm |
| CPU | Rechenzeit von JavaScript für das Bild, samt `render()`. Ohne React, Klang und die Arbeit des Browsers danach |
| GPU | Zeit, in der mindestens ein Pass lief, samt Compute von `fsr`. Pausen zählen nicht. Eine Grafik mit wenig Arbeit senkt ihren Takt, dann steigt die Zahl, ohne dass das Bild teurer wurde |
| 1% Low | Bildrate im langsamsten Hundertstel der letzten 600 Bilder: 1000 durch das Mittel ihrer Frametimes, in FPS |

- **Ausgeschaltet kostet sie nichts:** Es gibt keine Messung, keine Zeitstempel und keinen Griff in den Renderer.
- **Nicht jedes Bild hat eine GPU-Zeit:** Gemessen wird erst wieder, wenn das vorige Ergebnis da ist.
- **Ohne Zeitstempel** (`timestamp-query`, bei WebGL2 `EXT_disjoint_timer_query_webgl2`) steht „–“ mit dem Grund. Chrome und Edge runden Zeitstempel auf rund 0,1 ms, im Mittel gleicht sich das aus.

## Größe der Ausgabe

`src/app/canvasSize.ts` misst die Zeichenfläche in echten Bildpunkten (`devicePixelContentBoxSize`), also samt Skalierung von Windows. Bei `nativ` ist die Ausgabe genau so groß, der Browser rechnet nichts um.

- **Beim Ziehen am Fensterrand** bleibt das letzte Bild stehen, beschnitten statt verzerrt. Umgebaut wird 150 ms nach der letzten Änderung.
- **`renderer.setSize` nur in `frame()`, unmittelbar vor dem Zeichnen:** Eine neue Größe leert die Zeichenfläche. Außerhalb blitzt es schwarz, sobald die Bildrate begrenzt ist. Das gilt auch für den Wechsel von `output`.
- **Prüfung:** `npm run e2e:oberflaeche -- --only nativ` vergleicht Hauptpass, Anzeige und Fenster bei 125 % und ungeraden Fenstern und zählt liegen gebliebene Texturen.

## Seitenverhältnis und Ränder

Das Spiel füllt jedes Fenster von 4:3 bis 21:9 (`NARROWEST`, `WIDEST` in `src/app/playArea.ts`, die Obergrenze ist 2,4, weil übliche 21:9-Schirme bis 2,39 haben). Außerhalb steht es mittig zwischen Rändern aus Holz, ein Klick darauf tut nichts.

- **Eine Quelle für alle Maße:** `playArea.now` in TypeScript, `--u`, `--vw` und `--vh` in CSS (je ein Hundertstel der Fläche). `innerWidth`, `innerHeight`, `100vw` und `100vh` sind überall sonst verboten, das prüft `playArea.test.ts`.
- **Zwei Bezüge:** `clientX`, `toScreen` und `pickAt` zählen ab dem Fenster, `left`, `top` und `translate` der Oberfläche ab der Fläche. `playArea.toLocal` rechnet um.
- `body` ist die Fläche, durch `contain: layout` gilt darin auch `position: fixed`. Dialoge mit `showModal` liegen trotzdem im Fenster, ihre Lage steht in `theme.css`.
- **Prüfung:** `npm run e2e:oberflaeche -- --only flaeche`.

## Umschalten im Betrieb

`pipeline.apply(quality)` stellt um, das Versprechen meldet `true`, sobald es gilt.

| Änderung | Folge |
|---|---|
| Innenauflösung, Zahl der Proben, anisotrope Filterung | nur Werte, ab dem nächsten Bild |
| Verdeckung, Kontaktschatten, Lichtbahnen, Leuchten, Tiefenschärfe, Spiegelung, spiegelnder Boden, Bewegungsunschärfe | neue Kette hinter demselben Hauptpass, kein Material wird übersetzt |
| Niedrig ↔ jede andere Stufe | der Hauptpass bekommt andere Ziele, alle Materialien werden im Hintergrund übersetzt (einmal je Sitzung, Sekunden) |

- **Nichts wird schwarz:** Die neue Kette zeichnet zwei Probebilder ins Leere, während die alte weiterläuft. Scheitert eins, bleibt die alte und die Konsole nennt `gfx.switch-failed`. Bei WebGL2 fallen dabei nur Ausnahmen auf, Shaderfehler stehen einzeln in der Konsole.
- **Warten:** Solange `calm()` nein sagt (Fahrt, Zwischensequenz), wartet der Umbau.
- **Alter Hauptpass:** Er wird erst freigegeben, wenn nirgends mehr ein `compileAsync` läuft (`holdTargets.ts`). three liest die Formate eines Ziels erst, wenn ein Programm an der Reihe ist. Ohne das Warten scheitern alle übrigen mit „Async render pipeline creation failed“, etwa wenn man Mittel wählt und gleich zurück auf Hoch geht. Wer einen weiteren Pass im Hintergrund übersetzt, nimmt ihn ebenso in Obhut. `npm run e2e:oberflaeche -- --only grafik-wechsel` stellt es nach.
- **Stabil über jeden Umbau:** `controls`, `sceneDepth`, die Bildstimmung, alles aus `addOverlay` und was `sources.ts` sich merkt.
- **Blendendes Licht:** `pipeline.followLight(on)` sagt der Kantenglättung je Bild, ob in einem sichtbaren Raum gerade eine Lampe oder ein Leuchten auf- oder abblendet (`src/features/light/blending.ts`, `drives.fading`). Solange und acht Bilder danach hält sie im Stand nur acht Bilder Verlauf statt 32: Das Bild wird etwas weicher, dafür zieht nichts nach. Steht die Zeit mitten in einer Blende, wird es wieder scharf: Das Signal gilt immer nur für ein Bild. Eine wandernde Sonne zählt mit, Flackern, Puls und Farbwelten nicht. Jeder Schnitt beendet den Nachlauf, nach dem Überspringen steht das Licht da schon am Ziel. Rechnung: [Kantenglättung](kantenglaettung.md).

## Bildstimmung

`src/render/grade.ts` färbt das Bild in der Ausgabe der Kette, ohne eigenen Durchgang und vor Farbabbildung und Rauschen. `pipeline.setGrading(…)` setzt nur Zahlen, ein Wechsel baut kein Programm und steht nicht in `chainKey`. Gesetzt wird sie von `src/features/mood`, siehe [Effekte](effekte.md#bildstimmung).

- **Je Raum:** `features/mood` setzt auch `bloomStrength`, `vignette`, `aoStrength` und die Belichtung aus `look.picture`. Wer diese Regler von Hand setzt, wird im nächsten Bild überschrieben.
- **Neutral ist bildgleich:** Dann überspringt eine Verzweigung die ganze Rechnung, denn schon `pow(x, 1)` rundet.
- **`addOverlay(node, { graded })`:** Mit `graded` (Vorgabe) gehört die Überlagerung zur Szene und bekommt die Stimmung, z. B. Funken. Ohne liegt sie darüber, wie Saum und Nahansicht.

## Überlagerungen

Effekte und Saum liegen über dem geglätteten Bild und verdecken sich selbst an `sceneDepth`. Sie zeichnen deshalb erst nach dem Hauptpass, über `addOverlay(node, { draw })`. Vor `pipeline.render()` ist die Tiefe falsch:

- **Bewegte Kamera:** Sie gehört zum vorigen Bild. Das Lichtnetz lag bei Fahrten auf dem Beckenrand.
- **Ruhige Kamera:** Das Aufwärmen (`src/world/warmPass.ts`) zeichnet zwischen zwei Bildern Teile anderer Räume in dasselbe Ziel. Im nächsten Bild verdeckte nichts mehr, Wasserringe lagen auf Kolbens Rock. Das trifft vor allem die erste Minute nach dem Titel.

`npm run e2e:oberflaeche -- --only verdeckung` stellt beides nach. Gezählt werden nur Punkte, die die Figur auch allein gezeichnet deckt (`e2e/figureMask.ts`): Durch schmale Lücken, etwa zwischen Arm und Rock, sieht man das Wasser zu Recht, die Kantenglättung schmiert sie kurz nach einem Sprung der Kamera aber zu.

## Kantenglättung

Filter, Innenauflösung, Umrisse bewegter Figuren, gepunktete Kanten im Stand und der Schutz vor Schlieren: [kantenglaettung.md](kantenglaettung.md).

## Rauschen gegen Farbstufen

`applyOutput` in `src/render/renderer.ts` schaltet `renderer.dithering` ein. three legt damit als allerletzten Schritt, nach Überlagerungen, Farbabbildung und sRGB, ±0,5 Stufe Rauschen über das Bild. Der Schirm bekommt nur 8 Bit je Kanal, ohne Rauschen sieht man in dunklen, glatten Verläufen Ränder.

- **Es flimmert und wandert nicht:** Das Muster hängt nur am Bildpunkt und liegt hinter der Kantenglättung, kein Verlauf sieht es. Bild gegen Bild ist die Unruhe im Stand und in langsamer Fahrt dieselbe wie ohne.
- **Vergleichen:** `raster=aus` in der Adresse, oder `node tools/shots/stufen.mjs`: beide Stände aus derselben Seite, daneben mit zwölffachem Kontrast. `--fahrt` misst die Unruhe.
- **Wer zwischen den Durchgängen ein 8-Bit-Ziel einbaut**, holt die Stufen zurück. Das Rauschen am Ende kann sie nicht mehr verbergen.

## Tiefenschärfe

`src/render/dof.ts` hängt ab Mittel immer in der Kette. Bei `controls.blur` unter 0,01 zeichnet sie nichts und reicht ihr Eingangsbild durch, ohne neues Programm. Schwächeres `blur` macht zugleich den scharfen Bereich tiefer, deshalb springt beim Ein- und Ausblenden nichts. Die ersten zwei Bilder jeder Kette laufen mit `blur` 1, damit die Programme beim Laden entstehen und nicht beim ersten Gespräch.

## Bewegungsunschärfe

`src/render/motionBlur.ts` verwischt, was sich selbst und auch im Bild schnell bewegt: Arme, Haar, Besen, gehende Beine. Fahrt und Drehung der Kamera verwischen nichts. Geht die Kamera mit einer Figur mit, bleiben Gesicht und Körper scharf.

- **Ohne Kamera:** `velocity` enthält beide Bewegungen. Aus der Tiefe folgt der Ort im Raum, aus den Matrizen des vorigen Bildes, wo er damals im Bild gelegen hätte. Dieser Teil wird abgezogen (`backProjection`). `MotionBlur` von three kann das nicht: Es verwischt entlang der ganzen Bewegung, ohne Tiefe und nicht über die Kante hinaus.
- **Kamera geht mit:** Verwischt wird in der Richtung, in der sich der Punkt im Bild bewegt, höchstens so weit wie der kürzere der beiden Wege, der eigene oder der im Bild (`blurWay`). Steht die Kamera, sind beide gleich, dann ist es der ganze eigene Weg. Kommt sie dem Punkt entgegen, bleibt es bei seinem eigenen.
- **Nicken beim Gehen:** Auch neben einer mitgehenden Kamera hebt und senkt sich der Kopf mit jedem Schritt. Fängt die Kamera mindestens drei Viertel des eigenen Wegs auf, verwischt der Rest gar nicht. Fängt sie weniger auf, setzt die Unschärfe weich ein (`FOLLOWED`). Sonst wäre das Gesicht im Takt der Schritte scharf und weich.
- **Ohne Umschlag:** Weg und Richtung ändern sich stetig, während die Kamera eine Fahrt aufnimmt oder anhält. Den kürzeren Weg samt seiner Richtung zu nehmen, wäre einfacher, die Richtung kippte aber, wo beide gleich lang sind.
- **Hinter FSR, vor dem Leuchten:** FSR setzt scharfe Messpunkte zusammen. Ein verwischtes Bild verschmierte es über den Verlauf ein zweites Mal. Tiefenschärfe und Lichtbahnen liegen davor und werden mit verwischt. Das Leuchten liest das scharfe Bild. Funken und Dampf liegen darüber und haben keine Bewegungsvektoren.
- **Nach dem Hitzeflimmern:** Es verschiebt das Bild schon im Hauptpass, damit FSR es mitglättet, die Unschärfe kommt am Ende. Seine Bewegung steht zwar in `velocity`, bleibt aber unter der Grenze: Über dem laufenden Kessel verwischt kein Punkt.
- **Ränder:** Zwei Durchgänge von rund 85 × 48 Punkten suchen je Kachel die größte Bewegung, auch in den acht Nachbarn. So reicht die Unschärfe über die Kante hinaus, höchstens eine Kachel weit. Je Griff entscheidet die Tiefe, ob die Fläche dort diese Stelle überstrichen hat. Stehendes davor bleibt scharf.
- **Ohne Stufen am Rand:** Tiefe und Bewegung liegen in Innenauflösung und samt dem Versatz der Kantenglättung vor, das Bild dahinter nicht. Der Versatz wird herausgerechnet, und jeder Griff liest sie quer zur Bewegung um einen anderen Bruchteil eines Punktes daneben. Das Muster ist fest, es flimmert nicht.
- **Verschluss:** `SHUTTER` ist 1/60 s, bei jeder Bildrate. `viewControls.ts` setzt je Bild `controls.shutter`. Im Bild eines Schnitts bleibt er zu: Was dort woanders steht, ist gesprungen und hat sich nicht bewegt. Unter rund 120 Bildpunkten je Sekunde (in 1440p) bleibt alles scharf, ab rund 360 gilt der volle Weg. Die Zahnräder der Räume drehen sich mit 50 bis 90 und bleiben deshalb scharf.
- **Kein Rauschen:** Die Griffe liegen gleichmäßig, im Standbild steht kein Muster.
- **Kosten:** Das Verwischen steckt im letzten Durchgang der Kette, ohne eigenen in Ausgabegröße. Wo nichts schnell ist, liest er nur die Kachel. Bei „Bewegung verringern“ und stehender Zeit entfallen auch die beiden kleinen Durchgänge.
- **Prüfung:** `npm run e2e:bewegung` vergleicht dasselbe Bild mit offenem und geschlossenem Verschluss: Zahnräder und eine Figur vor stehender Kamera verwischen, bei Standbild, reiner Kamerafahrt und mitgehender Kamera ändert sich kein Punkt. Mit `-- --webgl` in WebGL2.

## Lichtbahnen

Licht im Dunst eines Raums, gerechnet aus der Schattenkarte des Hauptlichts, auch farbig durch buntes Glas: [Lichtbahnen](lichtbahnen.md).

## Kontaktschatten

`src/render/contact.ts` schickt von jedem Bildpunkt einen 18 cm kurzen Strahl zum Hauptlicht durch die Tiefe des Bildes. Trifft er etwas, wird es dort dunkler: unter Füßen, Stuhlbeinen, Rahmen und Nieten, wo die Schattenkarte wegen ihres Abstands nichts mehr zeigt. `SSSNode` aus three nimmt dafür nur eine Richtung für den ganzen Raum. Bei einem Kegel fiele der Schatten am Rand des Raums falsch, deshalb ein eigener Durchgang.

- **Nur im Hauptlicht:** Gerechnet wird in Kegel und Kasten des Raums, auf zugewandten Flächen und außerhalb des Schlagschattens (Karte geliehen wie bei den Lichtbahnen). Im gebackenen Halbdunkel ändert sich nichts. Steht eine Figur dort, hat sie auch keinen Kontaktschatten.
- **Nie dunkler als ohne Hauptlicht:** `share` schätzt aus der Helligkeit des Bildes, welchen Anteil das Hauptlicht hat.
- **Welche Lampe:** `src/app/contactLight.ts` nimmt Ort und Kegel aus `mainLight(raum)` und die Stärke von deren Platz in `stage.lights`, beides in jedem Bild neu. Ist der Platz dunkel, läuft der Durchgang nicht. An der Tür blendet er um.
- **Rand der Schattenkarte:** vier Griffe statt einem. Der Hauptpass zeichnet ihn weich, ein harter Rand hier ließe helle Punkte im Schatten stehen.
- **Regler:** `controls.contactStrength`, `REACH` (Länge) und `THICK` (so dick gilt jeder Gegenstand). Mit größerem `THICK` bekommen Figuren einen Schmutzrand auf der Wand dahinter.

## Spiegelungen im Bild

`src/render/mirror.ts` nutzt `SSRNode` aus three in halber Innenauflösung. Ein Treffer ersetzt anteilig, was schon im Bild ist, denn das enthält die ruhende Aufnahme des Raums. Ohne Treffer und am Bildrand bleibt sie stehen.

- **Welche Fläche spiegelt**, steht in A der Normale: 0 nicht, bis 0,49 Glasur und Öl, ab 0,5 Metall, jeweils mal Glanz. Ein eigenes Ziel gibt es nicht. `src/materials/mirror.ts` hat die Tabelle je Material (`dielen`, `fliese`, `messing`, `gold`, `kupfer`), der Glanz folgt der Rauheit des Rezepts. **Ein weiteres Material braucht dort eine Zeile.**
- **A der Normale nicht filtern:** Zwischen Metall und Nichts läge sonst Glasur.
- **Durchsichtiges** schreibt keine Normale. Durch Wasser und Glas sieht man deshalb die Spiegelung der Fläche dahinter.
- Beide Schalter bauen nur die Kette um. `npm run e2e:oberflaeche -- --only bildraum,bildraum-buehne` vergleicht das Bild mit und ohne und zählt neue Programme.

## Spiegelnder Boden

Wo ein Raum `floor` nennt ([Raum](vertrag/raum.md#polierter-boden)), zeichnet `src/render/floorMirror.ts` ihn ein zweites Mal, von unter dem Boden aus, mit allen Figuren. Strahlen durch das Bild (SSR) finden nur, was im Bild steht (`mirrorStep.ts` hängt beides in die Kette): Aus Standhöhe sind das Beine, bei flacher Kamera reißt die Spiegelung in Fetzen.

- **Keine neuen Programme:** Gespiegelt wird die Kamera, nicht der Raum. Dreht man zusätzlich ihre x-Achse um, ist es wieder eine reine Drehung (`floorEye.ts`), und das Bild steht nur seitenverkehrt. Mit gleichen Zielen, gleichem `mrt()` und gleicher Ruftiefe findet three die Programme des Hauptpasses wieder.
- **Nahebene auf dem Boden:** Die Projektion ist schräg, sonst verdeckte alles unter dem Boden das Spiegelbild. Wer aus dieser Tiefe einen Abstand rechnet, nimmt den Kehrwert der Projektion (`getViewPosition`), nicht `cameraNear` und `cameraFar`.
- **Nach dem Hauptpass:** Dann stehen Matrizen, Knochen und Schattenkarten schon, die Karten werden geliehen (`borrowShadows`). Davor gezeichnet, liefe alles doppelt.
- **Bewegung für den Kantenfilter:** Was sich spiegelt, wandert bei einer Fahrt anders als die Fliesen. `floorMotion.ts` gibt `fsr` deshalb die Bewegung des Spiegelbilds, wo es heller ist als der Boden, sonst die der Fugen. Verdeckung und Bewegungsunschärfe lesen weiter die Bewegung des Hauptpasses.
- **Schmale Lichtstriche am bewegten Umriss:** Eine sonnige Kante, schmaler als ein Bildpunkt des Spiegelbilds, steht je nach Versatz nur in etwa jedem dritten Bild darin. Im Stand mittelt der Kantenfilter sie zu einem matten Strich. Wo eine Figur sie gerade freigibt, hat er keinen Verlauf und zeigte sie einzeln, als Blitzer. `floorMotion.ts` merkt sich deshalb in z, wo sich im Spiegelbild eben etwas gegen seine Umgebung bewegt hat, und lässt das über 60 Bilder ausklingen. Nur dort begrenzt `floorSeen.ts` schmale Striche auf ihre Nachbarn (`thinLimit`). Große helle Flächen, Lichtsäume und die Augen im Inneren eines Kopfs bleiben. Bewegt sich nichts oder fährt die Kamera, kommt nichts dazu: In einer Fahrt bewegt sich jede Kante gegen ihre Umgebung, und der Boden verlöre überall seine feinen Lichter. **Mitteln im Stand:** Dieselben schmalen Kanten flackerten mit großem Hochrechnen auch weit weg von jeder Figur, weil der Kantenfilter ihr Kommen und Gehen für einen Wechsel des Lichts hielt. Solange die Kamera steht oder nur noch ausrollt, mittelt `floorCalm.ts` das Spiegelbild deshalb selbst über 16 Bilder und zieht den Versatz ab. `floorSeen.ts` liest dann dieses Bild. Wo sich im Spiegelbild etwas bewegt, gilt das neue Bild allein, sonst zöge eine Figur nach. Fährt die Kamera, bleibt es beim gezeichneten Bild: Dort wandern die Kanten ohnehin, und einzelne flimmern noch.
- **`keepMotion`** stellt danach die Matrizen in `velocity` zurück. Die Bewegungsunschärfe liest sie und verwischte sonst ruhende Wände.
- **Flammen und Funken** stehen in einem eigenen Bild daneben, mit den Programmen der Effekte. Es wird nur gezeichnet, solange welche brennen.
- **Nur auf der Fläche des Raums:** Auf einer Türfahrt liegt der Boden des Nachbarn auf gleicher Höhe daneben. `floorArea.ts` hält den Abstand zum Umriss als kleine Textur bereit. Je Bild gibt es nur einen Boden und eine Höhe.
- **Verzug der Spiegelung je Figur:** Nennt eine Figur `mirrorDelay` ([Figur](vertrag/figur.md#angaben-world3dfigurenidjson)), steht sie im Spiegelbild in einer eigenen Haltung (`src/world/lagPose.ts`). Der Kopf zeigt, was er vor so vielen Sekunden tat, Hals, Brust und Lende einen Teil davon (`SHARE`). Ort, Becken, Beine und Hände samt Werkzeug sind immer die von jetzt, die Ellbogen gleichen aus: So reißt am Boden nichts auf, und in Ruhe deckt sich beides. `FloorSource.pose` tauscht dafür zwischen den beiden Augen nur die Textur mit den Gelenken, auch die des vorigen Bildes, sonst stimmte die Bewegung für den Kantenfilter nicht. Dasselbe Netz, dasselbe Programm, kein Aufruf mehr. Zwei Texturen je Skelett, bei 96 Gelenken je 6,3 KB.
- **Weggelassen:** Durchsichtiges (`renderer.transparent`) und Kleinteile unter 7 cm Halbmesser, bei Lichtern an Figuren wie ihren Augen unter 4 cm (`src/app/floorMirror.ts`). In der Güte Mittel dazu Netze, die im Spiegelbild kleiner als 6 Bildpunkte wären (`floorSmall.ts`, `FLOOR.mittel.least`). Zurück kommen sie erst beim 1,3-Fachen, sonst sprängen sie. Figuren, Leuchtendes und Bewegtes bleiben. Ist der Boden nicht im Bild oder nennt der Raum kein `reflect`, zeichnet nichts.
- **Nur der Ausschnitt, den der Boden zeigt:** `partOf` legt ein Rechteck um den Umriss, mit 64 Bildpunkten Rand für Weichzeichner und schiefe Fliesen. Wer dort weiter weg liest, vergrößert `MARGIN`. Die Unschärfe (`BLUR`) zählt in Bildpunkten der Güte Hoch, `fine` rechnet sie auf ein kleineres Bild um, sonst liefen Lichter in Mittel zu blassen Flecken aus.
- **Strahlen (SSR) rechnen auch auf dem Boden:** Ihr Ergebnis gilt dort nicht, aber ihr Weichzeichner trägt es auf Flächen daneben. Spart man sie, ändern sich Schwellen und Sockelkanten.
- **Freigabe:** Die Ziele teilen sich in three die Angaben mit dem Hauptpass und warten deshalb wie er auf `holdTargets.ts`.
- **Wie stark** eine Stelle spiegelt, folgt aus dem Glanz in A der Normale und dem Blickwinkel (`floorShare`). Den Glanz der Lampen stellt `polish` für den ganzen Boden, denn das Material darf keinen weiteren Griff in eine Textur bekommen.
- **Nass und trocken:** `FloorSource.map` nennt die Nässekarte des Raums (`src/render/floorMap.ts`). Wert 1 ist nass und genau das Bild ohne Karte. Bei 0 bleibt vom Glanz nur `matt`, das Spiegelbild ist dann blass und unscharf, und die Fliese darunter etwas heller. Der zweite Kanal nennt Abdrücke: Dort liegt ein Hauch aus dem mittleren Licht des Spiegelbilds (`floorLight`), flach gesehen dichter, sonst ginge eine Spur im dunklen Spiegelbild unter. Karte, Ausschnitt und `matt` sind Werte und brauchen kein neues Programm. Gerechnet wird die Karte auf der CPU (`src/features/wet/paint.ts`): 2 cm je Bildpunkt, höchstens 512 je Seite, kein Muster unter 6 cm, denn sie hat keine Verkleinerungsstufen. Schließt sich der Film oder trocknet der Boden, rechnet jeder Schritt nur die wandernde Front (`front.ts`). Der Lampenglanz bleibt auch auf Trockenem, solange noch etwas nass ist. Trocknet der ganze Boden, senkt `src/features/wet/room.ts` dazu `userData.polish` der Hülle und hebt `matt` im selben Maß, das Produkt bleibt gleich. Seine Karte gibt ein Paket mit `ctx.floors.set(raum, karte)` ab und nimmt sie vor dem Freigeben mit `undefined` zurück. **Linear filtern** muss schon der Platzhalter: three schreibt die Art zu filtern fest ins Programm.
- **Schalter aus** (und in Niedrig): Das Spiegelbild fehlt, die Politur (`polish`) bleibt. Matt gerechnet liefe der Glanz der Sonne auf den Fliesen so breit, dass der Fleck am Boden weiß überstrahlt.

## Anisotrope Filterung

Auf flach gesehenen Böden und Wänden deckt ein Bildpunkt einen langen, schmalen Streifen ab. `src/materials/filter.ts` richtet sich nach der kurzen Seite, höchstens bis zum Verhältnis aus `anisotropy`. Von vorn ändert sich nichts.

- **Nicht über `texture.anisotropy`:** Die Muster liegen in 3D-Texturen, dort übergeht die Grafikeinheit den Wert (gemessen auf der Radeon 860M, bei 2D wirkt er).
- **Ein Griff je Textur genügt:** Die lange Seite mittelt die Kantenglättung, weil sie das Bild jedes Mal ein wenig versetzt. Zwei Griffe flimmerten gemessen gleich viel. Jeder zusätzliche Griff in beide Texturen kostete nativ grob 1 ms (ohne Verkleinerungsstufen, unter Fremdlast gemessen).
- **Verkleinerungsstufen** rechnet `noiseLevels.ts` selbst und lädt sie in `createRenderer` hoch, three 0.188 füllt sie bei 3D-Texturen nicht. Wer einen eigenen Renderer anlegt, ruft `prepareNoise(renderer)` auf, sonst sind ferne Flächen farblos. Wie das Rauschen im Speicher liegt, steht bei den [Materialien](assets-materialien.md#rauschen-im-speicher).
- **Zweiter Griff nur, wo man ihn sieht:** `grainWhere(kacheln je Meter, gewicht)` und `fiberWhere` lesen in einer Verzweigung (`lookupWhere`). Ist das Gewicht 0, entfällt der Griff, das Korn gilt dann als eben. Ableitungen stehen davor, WGSL verbietet sie darin.
- **In Rezepten:** `sharp(größe)` für alles aus `detail` und `relief`, `grainy(größe)` für Korn auf großen Flächen, das bis zur Grenze eines Bildpunkts zu sehen sein soll, `visible(größe)` für gerechnete Muster wie Sinus und Raster, `visibleAlong` und `perAxis` für Fugen.

## Regeln

- **Der `mrt()`-Knoten des Hauptpasses bleibt derselbe.** three hängt die Programme aller Materialien an seine Nummer. Ein neuer Knoten mit gleichem Inhalt baut alles neu.
- **Summen über Lampen gehören vor den ersten Zweig.** Wer Licht in ein `If` legt, legt `directDiffuse` und `directSpecular` vorher an, und zwar in `start`, bevor das von three läuft. Sonst setzt three sie in jedem Zweig neu auf 0, und nur die letzte Lampe bleibt. In einem Durchgang mit einem einzigen Ziel fällt der Fehler nicht auf.
- **Neue Materialien laufen durch `withBakedLight`.** Wer das Licht einer Lampe umfärbt, setzt `lampAnswer` statt `setupLightingModel`, sonst rechnet die Farbe samt Schatten außerhalb des Zweigs. Klarlack überspringt nichts, er hat eine eigene Normale.
- **Der Knoten `velocity` bleibt der von three.** Die Kantenglättung setzt an ihm die Projektion ohne Versatz, und er merkt sich die Matrizen des vorigen Bildes. `velocity.ts` ersetzt nur seine Rechnung.
- **Tiefe nur über `pipeline.sceneDepth` lesen, nie über `scenePass.getTextureNode("depth")`.** Der Knoten des Passes zieht den Hauptpass mit. Benutzt ihn ein Durchgang vor der Bildkette, wird die Szene ohne den Versatz für die Kantenglättung gezeichnet, und alle Kanten werden treppig.
- **Ein Durchgang, der nicht in jedem Raum läuft, baut sein Material nur einmal.** three ruft `setup()` jedes Mal auf, wenn ein Leser des Bildes neu entsteht, auch noch im Bild nach dem Aufwärmen. Ein neues Material wirft dann das fertige Programm weg, obwohl der Shader Zeichen für Zeichen derselbe ist, und der Neubau fällt in die nächste Fahrt. Mehr Aufwärmbilder verschieben das nur. Muster: `ShaftsNode.setup`, `buildOnce` in `chain.ts`.
- **Neuer Effekt:** in `chain.ts` einhängen, in `chainKey` aufnehmen, Werte über `tuners` setzen. Hat er mehrere Teile, bekommt er eine eigene Datei wie `mirrorStep.ts`. Was das Spiel je Bild ansagt (Licht, Boden), gehört in `sources.ts`.
