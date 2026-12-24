# Bildkette

`src/render/pipeline.ts` zeichnet jedes Bild: Hauptpass (Farbe, Normale, Bewegung, siehe [hauptpass.md](hauptpass.md)), dahinter die Kette aus `src/render/chain.ts`.

Verdeckung → Kontaktschatten → Spiegelung → Lichtbahnen → Tiefenschärfe (alles in Innenauflösung) → Kantenglättung auf Ausgabegröße → Bewegungsunschärfe → Leuchten → Vignette → Effekte → Bildstimmung → Saum und Nahansicht.

## Einstellungen

`ctx.settings.graphics` hält sie, `change({ … })` ändert sie und speichert unter `kabinett3d.grafik`. Was in der Adresse steht (`quality=`, `gfx=`), geht vor und wird nicht gespeichert. Werte und Regeln stehen in `src/app/graphics.ts`.

| Wert | Bedeutung |
|---|---|
| `preset` | `mittel`, `hoch`, `ultra`. Eine Einzeländerung macht `eigene` daraus |
| `output` | größte Ausgabe: `720p`, `900p`, `1080p` (Vorgabe bei WebGL2), `1440p` (Vorgabe). Mehr Bildpunkte, als das Fenster hat, gibt es nicht. `nativ` rechnet genau diese, ohne Obergrenze |
| `upscale` | Innenauflösung je Achse: `performance` 0,5, `balanced` 0,57 (Vorgabe in Mittel und Hoch), `quality` 0,67, `ultraQuality` 0,75, `native` 1,0 (Vorgabe in Ultra). Handwahl schaltet `adaptive` aus |
| `fps` | Grenze: 30, 60 oder `unbegrenzt`. Gezeichnet wird jedes n-te Bild des Schirms, das der Grenze am nächsten kommt, damit alle Abstände gleich sind: 60 ergibt bei 120 Hz 60, bei 144 Hz 72, bei 75 Hz 75. `unbegrenzt` zeichnet jedes Bild des Schirms, mehr gibt der Browser nicht her. Der Kern bekommt immer die volle Zeit |
| `indirect` | `gtao`, `aus`, später `ssgi` |
| `shadows` | `mittel` halbiert die Kantenlänge der Schattenkarten |
| `godrays`, `bloom`, `dof`, `ssr` | Teile der Kette |
| `floor` | [Spiegelnder Boden](#spiegelnder-boden), wo ein Raum ihn hat. An in Hoch und Ultra |
| `anisotropy` | anisotrope Filterung der Oberflächen: 1 (aus), 2, 4, 8 (Vorgabe in jeder Voreinstellung). Kosten der Stufen: noch nicht ohne Fremdlast gemessen |
| `motion` | [Bewegungsunschärfe](#bewegungsunschärfe) für Gegenstände und Figuren, an in Hoch und Ultra |
| `adaptive` | Innenauflösung nach Last wechseln, noch ohne Wirkung. Nur in Mittel an: In Hoch und Ultra kämen unter Last die Schlieren zurück |
| `glass`, `sheen` | Glas bricht das Bild dahinter, Samt schimmert, siehe [Glas und Samt](licht-und-bild.md#glas-und-samt) |
| `heat` | Hitzeflimmern, siehe [Effekte](effekte.md#hitzeflimmern) |
| `contact` | Kontaktschatten des Hauptlichts, siehe [Kontaktschatten](#kontaktschatten) |

### Grafikmenü

`src/ui/grafik`, im Titel und im Spiel (Knopf oder Taste G). `rows.ts` ist die Tabelle dazu: **Ein neuer Schalter braucht dort eine Zeile.** Was noch keine Wirkung hat (`ssgi`, `adaptive`), steht nicht darin. Neben Auflösung und FSR stehen die wirklich gerechneten Bildpunkte, sie folgen auch der Fenstergröße.

- **Aufbau:** Voreinstellung oben, darunter zwei Spalten: links Bild und Licht, rechts Material und Effekte sowie Anzeige. Der Hinweis (`hint`) steht unter dem Namen. In Fenstern unter etwa 900 Punkten Breite stehen die Gruppen untereinander, dann rollt das Blatt. In 1080 Punkten ist noch Platz für zwei Zeilen, eine links und eine rechts.
- **Voreinstellung:** `fps` und `output` gehören nicht zum Vergleich mit der Voreinstellung, nur die Effekte und `upscale` machen „Eigene“ daraus. Ohne eigene Wahl gilt Hoch in 1440p mit 0,57 (Werkstatt 66, Rotunde 72, Maschinenraum 71 FPS bei ruhigem Rechner), bei WebGL2 Mittel in 1080p. Das steht an einer Stelle: `fallback` in `startGame.ts`, die Werte in `PRESETS` (`graphics.ts`).
- **Speicher:** Er hält nur fest, was jemand gewählt hat, also die Voreinstellung mit Namen und jede Abweichung davon. So erreicht eine neue Vorgabe auch, wer schon einmal im Menü war. Speicher der Fassungen 1 und 2 enthielten alles: 1080p und in Hoch 0,67 gelten dort nicht als gewählt.
- **Umbau:** `game.rebuild` sagt, ob die Kette gerade umgebaut wird. Dann steht unten „Das Licht wird umgebaut“. Läuft eine Zwischensequenz, wartet der Umbau, bis das Menü zu und sie vorbei ist.
- **Ohne WebGPU** heißt FSR dort „Hochskalierung“, mit denselben Faktoren.
- **Figuren** (dunkel, farbig) und Leistungsanzeige liegen in `ctx.settings` und unter `kabinett3d.anzeige` (`displayStore.ts`), nicht bei der Bildkette. Beide Fassungen der Figuren sind schon beim Laden übersetzt.

### Leistungsanzeige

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
| Mittel ↔ Hoch | der Hauptpass bekommt andere Ziele, alle Materialien werden im Hintergrund übersetzt (einmal je Sitzung, Sekunden) |

- **Nichts wird schwarz:** Die neue Kette zeichnet zwei Probebilder ins Leere, während die alte weiterläuft. Scheitert eins, bleibt die alte und die Konsole nennt `gfx.switch-failed`. Bei WebGL2 fallen dabei nur Ausnahmen auf, Shaderfehler stehen einzeln in der Konsole.
- **Warten:** Solange `calm()` nein sagt (Fahrt, Zwischensequenz), wartet der Umbau.
- **Alter Hauptpass:** Er wird erst freigegeben, wenn nirgends mehr ein `compileAsync` läuft (`holdTargets.ts`). three liest die Formate eines Ziels erst, wenn ein Programm an der Reihe ist. Ohne das Warten scheitern alle übrigen mit „Async render pipeline creation failed“, etwa wenn man Mittel wählt und gleich zurück auf Hoch geht. Wer einen weiteren Pass im Hintergrund übersetzt, nimmt ihn ebenso in Obhut. `npm run e2e:oberflaeche -- --only grafik-wechsel` stellt es nach.
- **Stabil über jeden Umbau:** `controls`, `sceneDepth`, die Bildstimmung und alles aus `addOverlay`.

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

`src/render/antialias.ts`. Im Spiel läuft bei jeder Hochskalierung `fsr` (`@pmndrs/upscaler`), auch nativ. Weil der Filter bleibt, baut ein Wechsel der Hochskalierung die Kette nicht um. Einen eigenen Schalter im Menü gibt es nicht.

| `upscale` | Name im Menü | Faktor | Vorgabe in |
|---|---|---|---|
| `native` | Native | 1,0 | Ultra |
| `ultraQuality` | Ultra Quality | 0,75 | |
| `quality` | Quality | 0,67 | |
| `balanced` | Balanced | 0,57 | Mittel und **Hoch**, Vorgabe des Spiels: lässt in 1440p Zeit für Licht und Effekte |
| `performance` | Performance | 0,5 | |

- **Ohne WebGPU tritt `traa` an seine Stelle** (`usableFilter`), TRAA von three: `fsr` rechnet in Compute, das gibt es in WebGL2 nicht. TRAA kann nicht hochskalieren, deshalb rechnet WebGL2 immer nativ, egal was `upscale` sagt. Wer die Innenauflösung braucht, fragt `usableScale`. Im Menü entfällt dort die Auswahl, schneller wird es über eine kleinere Ausgabe.
- **Warum nicht darunter:** Mit 0,75 und 0,57 ist TRAA so weich oder weicher als der frühere Ersatz und nicht ruhiger. SMAA mit FSR 1 hat in Bewegung keine Schlieren, aber treppige Kanten und gestrichelte Dielenfugen.
- **Hinter gehenden Figuren hilft eine Maske** (`src/render/uncovered.ts`). `fsr` wirft den Verlauf an frei gewordenen Stellen nicht ganz weg: Liegt kein Messpunkt nah genug, bleiben bis zu 75 % vom alten Bild stehen, hinter dunklen Figuren sind das Striche. Die Maske vergleicht die Tiefe mit der des vorigen Bildes und verdrängt den Verlauf dort über den Eingang `reactive`. Sie gilt nur, wo sich die nähere Fläche gegen den Hintergrund bewegt hat, ruhige Kanten bleiben geglättet. Ganz glatt sind frei gewordene Stellen im ersten Bild nicht. `npm run e2e:oberflaeche -- --only striche` prüft es.
- **TRAA gegen `fsr`, beide nativ:** Es flimmert bei langsamer Fahrt mehr, auch ohne `useSubpixelCorrection`.
- **Vergleichen:** `kanten=traa` und `kanten=fsr` erzwingen in der Adresse einen Filter, `kanten=aus` zeigt das Bild ohne Filter und ohne Versatz. Mit `traa` rechnet der Hauptpass immer nativ.
- **`fsr` rechnet mit eigenen Werten** (`FSR` in `antialias.ts`), denn mit denen des Pakets zieht er stark nach. `exposure: 0.03` rettet kleine Glanzlichter (Stern am Tor der Rotunde): Das Paket staucht helle Werte vor dem Mitteln, mit 1 verschwinden sie samt Leuchten. Die Helligkeit des Bildes ändert sich dadurch nicht.
- **Im Stand sammelt `fsr` anders als das Paket** (`src/render/fsrProgram.ts`). Ist der Verlauf des Pakets voll, zählt jedes Bild gleich viel, egal wie weit sein Messpunkt vom Bildpunkt entfernt liegt. Dadurch blieb das Bild so weich wie die Innenauflösung, und dünne Striche (Schrift auf Schildern) fehlten mal hier, mal dort, weil 8 Bilder Verlauf kürzer sind als eine Runde der Versätze (25 bei 0,57). Das Programm wird deshalb vor dem Übersetzen geändert: Ohne Bewegung zählt der Abstand des Messpunkts, der Verlauf ist 32 Bilder lang, und er wird nicht mehr auf die Farben der Nachbarn begrenzt. In Bewegung und an frei gewordenen Stellen gilt weiter das Paket. **Wer das Paket erneuert**, bekommt vom Test `fsrProgram.test.ts` gesagt, ob die Stellen noch passen. Passen sie nicht, läuft das unveränderte Programm, und die Konsole meldet `gfx.filter-changed`.
- **Wechselt nur die Farbe, gilt der kurze Verlauf.** Ein langer Verlauf ohne Begrenzung hängt nach, wenn Licht schaltet, die Warnlampe kreist oder etwas sich verwandelt: Die Fläche steht, also greift keine Bewegung, und `detectShadingChanges` sieht nur kräftige Wechsel der Helligkeit. Deshalb läuft der kurze Verlauf des Pakets in den freien Kanälen von `locks` mit (die braucht sonst nur `lockThinFeatures`, das muss aus bleiben). Weicht er im Mittel der Umgebung vom langen ab (`DRIFT_*`) oder das neue Bild von ihm (`NOW_*`), übernimmt er, und das Sammeln beginnt mit vier Bildern neu. Beim Ändern der Werte beides ansehen: die Schrift auf dem Schild der Werkstatt (der erlaubte Unterschied rechnet mit dem Kontrast samt der Mitte, und der kurze Verlauf hält dünne Striche fest, `STROKE`, sonst sind sie zerhackt) und die Wände beim Feuerwerk (liest der Vergleich die Mitte nicht mit, entsteht ein Webmuster), dazu den Boden vor dem Kessel, wenn die Maschine ausgeht (einzelne alte Punkte blieben als helle Krümel stehen, deshalb hält sich ein alter Punkt an Nachbarn, die gerade neu begonnen haben). Kleine Farbwechsel auf stark gezeichneten Flächen brauchen weiter etwas länger als beim Paket. `npm run e2e:nachziehen` prüft Licht, `npm run e2e:wandel` die Verwandlung.
- **Die Muster rechnen ihre Feinheit für die Ausgabe** (`fineness` in `src/materials/filter.ts`), sonst blenden sie für die Innenauflösung zu früh aus, und kein Verlauf holt sie zurück. Das ist, was FSR sonst über die Verschiebung der MIP-Stufe verlangt. Ohne Verlauf (`kanten=aus`) steht der Wert auf 1.
- **Warten, bis er steht:** `fsr` übersetzt nebenher und reicht bis dahin das ungeglättete Bild durch. `pipeline.smoothed` meldet, dass alle Programme stehen und der Verlauf gefüllt ist. Laden und Umbau warten darauf. Scheitert das Übersetzen, meldet die Konsole `gfx.filter-failed`, und `traa` übernimmt, von da an nativ.
- **Schnitte:** `src/render/cut.ts` vergleicht vor jedem Bild die Kamera mit dem vorigen. Springt sie, vergisst `fsr` seinen Verlauf. Das gilt für jede Szene, die Regie meldet nichts. Kleine Sprünge gleicht der Verlauf selbst aus. `traa` kann nicht vergessen.
- **Funken, Dampf und Glut brauchen keine Maske:** Sie liegen im eigenen Durchgang über dem geglätteten Bild (`features/effects/overlay.ts`), kein Filter sieht sie. Das Paket hätte dafür `reactiveOpaqueColor` (Bild ohne Durchsichtiges), der Eingang `reactive` ist mit der Maske für frei gewordene Stellen belegt. Wer Teilchen in den Hauptpass legt, braucht eins davon. Der Staub dort lässt die Bewegung hinter ihm stehen: Der Hauptpass mischt sie wie die Farbe (`setBlendMode` in `pipeline.ts`), und der Staub addiert null. **Ohne die Mischung überschreibt alles Durchsichtige die Bewegung**, dann stehen auf gehenden Figuren einzelne Punkte.
- **Hitzeflimmern liegt im Hauptpass** und schreibt seine eigene Bewegung: um wie viel sich das verschobene Bild seit dem vorigen weiterbewegt hat, addiert zur Bewegung der Fläche dahinter. So findet `fsr` den Verlauf am richtigen Ort. Ohne sie hielte er das Bild für ruhend und mittelte das Flimmern über 32 Bilder weg.
- **Der Bewegungsknoten von three ist für alle Ketten derselbe.** Jeder Filter trägt seine Projektion ohne Versatz je Bild neu ein. Nur einmal beim Aufbau genügt nicht: Beim Wechsel der Stufe löscht der alte Filter sie wieder.

## Rauschen gegen Farbstufen

`applyOutput` in `src/render/renderer.ts` schaltet `renderer.dithering` ein. three legt damit als allerletzten Schritt, nach Überlagerungen, Farbabbildung und sRGB, ±0,5 Stufe Rauschen über das Bild. Der Schirm bekommt nur 8 Bit je Kanal, ohne Rauschen sieht man in dunklen, glatten Verläufen Ränder.

- **Es flimmert und wandert nicht:** Das Muster hängt nur am Bildpunkt und liegt hinter der Kantenglättung, kein Verlauf sieht es. Bild gegen Bild ist die Unruhe im Stand und in langsamer Fahrt dieselbe wie ohne.
- **Vergleichen:** `raster=aus` in der Adresse, oder `node tools/shots/stufen.mjs`: beide Stände aus derselben Seite, daneben mit zwölffachem Kontrast. `--fahrt` misst die Unruhe.
- **Wer zwischen den Durchgängen ein 8-Bit-Ziel einbaut**, holt die Stufen zurück. Das Rauschen am Ende kann sie nicht mehr verbergen.

## Tiefenschärfe

`src/render/dof.ts` hängt ab Hoch immer in der Kette. Bei `controls.blur` unter 0,01 zeichnet sie nichts und reicht ihr Eingangsbild durch, ohne neues Programm. Schwächeres `blur` macht zugleich den scharfen Bereich tiefer, deshalb springt beim Ein- und Ausblenden nichts. Die ersten zwei Bilder jeder Kette laufen mit `blur` 1, damit die Programme beim Laden entstehen und nicht beim ersten Gespräch.

## Bewegungsunschärfe

`src/render/motionBlur.ts` verwischt, was sich selbst schnell bewegt: Arme, Haar, Besen, gehende Beine. Fahrt und Drehung der Kamera verwischen nichts.

- **Ohne Kamera:** `velocity` enthält beide Bewegungen. Aus der Tiefe folgt der Ort im Raum, aus den Matrizen des vorigen Bildes, wo er damals im Bild gelegen hätte. Dieser Teil wird abgezogen (`backProjection`). `MotionBlur` von three kann das nicht: Es verwischt entlang der ganzen Bewegung, ohne Tiefe und nicht über die Kante hinaus.
- **Hinter FSR, vor dem Leuchten:** FSR setzt scharfe Messpunkte zusammen. Ein verwischtes Bild verschmierte es über den Verlauf ein zweites Mal. Tiefenschärfe und Lichtbahnen liegen davor und werden mit verwischt. Das Leuchten liest das scharfe Bild. Funken und Dampf liegen darüber und haben keine Bewegungsvektoren.
- **Nach dem Hitzeflimmern:** Es verschiebt das Bild schon im Hauptpass, damit FSR es mitglättet, die Unschärfe kommt am Ende. Seine Bewegung steht zwar in `velocity`, bleibt aber unter der Grenze: Über dem laufenden Kessel verwischt kein Punkt.
- **Ränder:** Zwei Durchgänge von rund 85 × 48 Punkten suchen je Kachel die größte Bewegung, auch in den acht Nachbarn. So reicht die Unschärfe über die Kante hinaus, höchstens eine Kachel weit. Je Griff entscheidet die Tiefe, ob die Fläche dort diese Stelle überstrichen hat. Stehendes davor bleibt scharf.
- **Verschluss:** `SHUTTER` ist 1/60 s, bei jeder Bildrate. `viewControls.ts` setzt je Bild `controls.shutter`. Unter rund 120 Bildpunkten je Sekunde (in 1440p) bleibt alles scharf, ab rund 360 gilt der volle Weg. Die Zahnräder der Räume drehen sich mit 50 bis 90 und bleiben deshalb scharf.
- **Kein Rauschen:** Die Griffe liegen gleichmäßig, im Standbild steht kein Muster.
- **Kosten:** Das Verwischen steckt im letzten Durchgang der Kette, ohne eigenen in Ausgabegröße. Wo nichts schnell ist, liest er nur die Kachel. Bei „Bewegung verringern“ und stehender Zeit entfallen auch die beiden kleinen Durchgänge.
- **Prüfung:** `npm run e2e:bewegung`, mit `-- --webgl` in WebGL2.

## Lichtbahnen

`src/render/shafts.ts` geht je Bildpunkt durch die Schattenkarte des Hauptlichts und sammelt Licht im Dunst. `src/app/lightShafts.ts` setzt die Quelle je Raum: `mainLight(raum)` und den Kasten um den Grundriss. Außerhalb des Kastens gibt es keinen Dunst, deshalb braucht es kein unsichtbares Dach vor der Bühne und keine Scheibe, die Tiefe schreibt. Die Schattenkarte gehört der Lampe, sie wird nicht noch einmal gezeichnet.

Räume ohne Hauptlicht zeichnen keinen der drei Durchgänge. Sobald ein Raum in `src/features/light/rooms.ts` steht, hat er Bahnen, Sonne und Kegel gehen beide. Stärke und Farbe: `picture.godrays`, `picture.haze`.

**Fenster:** Steht der Raum in `WINDOWS` (`lightShafts.ts`), sammelt der Dunst nur in einem dünnen Blatt mitten in der Bahn, geteilt durch die Sprossen. Über die ganze Dicke gerechnet kreuzt jeder Blick mehrere Scheiben, dann bleibt ein gleichmäßiger Schleier ohne Kante, egal wie stark. `strength` und `color` gelten dort statt der Werte aus `picture`. Die Farbe muss gelber und heller sein als die Wand dahinter.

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

Wo ein Raum `floor` nennt ([Raum](vertrag/raum.md#polierter-boden)), zeichnet `src/render/floorMirror.ts` ihn ein zweites Mal, von unter dem Boden aus, mit allen Figuren. Strahlen durch das Bild (SSR) finden nur, was im Bild steht: Aus Standhöhe sind das Beine, bei flacher Kamera reißt die Spiegelung in Fetzen.

- **Keine neuen Programme:** Gespiegelt wird die Kamera, nicht der Raum. Dreht man zusätzlich ihre x-Achse um, ist es wieder eine reine Drehung (`floorEye.ts`), und das Bild steht nur seitenverkehrt. Mit gleichen Zielen, gleichem `mrt()` und gleicher Ruftiefe findet three die Programme des Hauptpasses wieder.
- **Nahebene auf dem Boden:** Die Projektion ist schräg, sonst verdeckte alles unter dem Boden das Spiegelbild. Wer aus dieser Tiefe einen Abstand rechnet, nimmt den Kehrwert der Projektion (`getViewPosition`), nicht `cameraNear` und `cameraFar`.
- **Nach dem Hauptpass:** Dann stehen Matrizen, Knochen und Schattenkarten schon, die Karten werden geliehen (`borrowShadows`). Davor gezeichnet, liefe alles doppelt.
- **Bewegung für den Kantenfilter:** Was sich spiegelt, wandert bei einer Fahrt anders als die Fliesen. `floorMotion.ts` gibt `fsr` deshalb die Bewegung des Spiegelbilds, wo es heller ist als der Boden, sonst die der Fugen. Verdeckung und Bewegungsunschärfe lesen weiter die Bewegung des Hauptpasses.
- **`keepMotion`** stellt danach die Matrizen in `velocity` zurück. Die Bewegungsunschärfe liest sie und verwischte sonst ruhende Wände.
- **Flammen und Funken** stehen in einem eigenen Bild daneben, mit den Programmen der Effekte. Es wird nur gezeichnet, solange welche brennen.
- **Weggelassen** (`src/app/floorMirror.ts`): Durchsichtiges und Kleinteile unter 7 cm Halbmesser. Ist der Boden nicht im Bild oder nennt der Raum kein `reflect`, zeichnet nichts.
- **Wie stark** eine Stelle spiegelt, folgt aus dem Glanz in A der Normale und dem Blickwinkel (`floorShare`). `floorMap` (`src/render/floorMap.ts`) ist die Stelle für eine Karte, etwa frisch gewischt und schon trocken: Eine andere Textur und ein anderer Ausschnitt brauchen kein neues Programm. Sie wirkt nur auf das Spiegelbild. Den Glanz der Lampen stellt `polish` für den ganzen Boden, denn das Material darf keinen weiteren Griff in eine Textur bekommen.
- **Schalter aus** (und in Mittel): Der Boden ist auch nicht poliert, das Bild ist das alte.

## Anisotrope Filterung

Auf flach gesehenen Böden und Wänden deckt ein Bildpunkt einen langen, schmalen Streifen ab. `src/materials/filter.ts` richtet sich nach der kurzen Seite, höchstens bis zum Verhältnis aus `anisotropy`. Von vorn ändert sich nichts.

- **Nicht über `texture.anisotropy`:** Die Muster liegen in 3D-Texturen, dort übergeht die Grafikeinheit den Wert (gemessen auf der Radeon 860M, bei 2D wirkt er).
- **Ein Griff je Textur genügt:** Die lange Seite mittelt die Kantenglättung, weil sie das Bild jedes Mal ein wenig versetzt. Zwei Griffe flimmerten gemessen gleich viel. Jeder zusätzliche Griff in beide Texturen kostete nativ grob 1 ms (ohne Verkleinerungsstufen, unter Fremdlast gemessen).
- **Verkleinerungsstufen** rechnet `noiseLevels.ts` selbst und lädt sie in `createRenderer` hoch, three 0.188 füllt sie bei 3D-Texturen nicht. Wer einen eigenen Renderer anlegt, ruft `prepareNoise(renderer)` auf, sonst sind ferne Flächen farblos.
- **Zweiter Griff nur, wo man ihn sieht:** `grainWhere(kacheln je Meter, gewicht)` und `fiberWhere` lesen in einer Verzweigung (`lookupWhere`). Ist das Gewicht 0, entfällt der Griff, das Korn gilt dann als eben. Ableitungen stehen davor, WGSL verbietet sie darin.
- **In Rezepten:** `sharp(größe)` für alles aus `detail` und `relief`, `grainy(größe)` für Korn auf großen Flächen, das bis zur Grenze eines Bildpunkts zu sehen sein soll, `visible(größe)` für gerechnete Muster wie Sinus und Raster, `visibleAlong` und `perAxis` für Fugen.

## Regeln

- **Der `mrt()`-Knoten des Hauptpasses bleibt derselbe.** three hängt die Programme aller Materialien an seine Nummer. Ein neuer Knoten mit gleichem Inhalt baut alles neu.
- **Summen über Lampen gehören vor den ersten Zweig.** Wer Licht in ein `If` legt, legt `directDiffuse` und `directSpecular` vorher an, und zwar in `start`, bevor das von three läuft. Sonst setzt three sie in jedem Zweig neu auf 0, und nur die letzte Lampe bleibt. In einem Durchgang mit einem einzigen Ziel fällt der Fehler nicht auf.
- **Neue Materialien laufen durch `withBakedLight`.** Wer das Licht einer Lampe umfärbt, setzt `lampAnswer` statt `setupLightingModel`, sonst rechnet die Farbe samt Schatten außerhalb des Zweigs. Klarlack überspringt nichts, er hat eine eigene Normale.
- **Der Knoten `velocity` bleibt der von three.** Die Kantenglättung setzt an ihm die Projektion ohne Versatz, und er merkt sich die Matrizen des vorigen Bildes. `velocity.ts` ersetzt nur seine Rechnung.
- **Tiefe nur über `pipeline.sceneDepth` lesen, nie über `scenePass.getTextureNode("depth")`.** Der Knoten des Passes zieht den Hauptpass mit. Benutzt ihn ein Durchgang vor der Bildkette, wird die Szene ohne den Versatz für die Kantenglättung gezeichnet, und alle Kanten werden treppig.
- **Ein Durchgang, der nicht in jedem Raum läuft, baut sein Material nur einmal.** three ruft `setup()` jedes Mal auf, wenn ein Leser des Bildes neu entsteht, auch noch im Bild nach dem Aufwärmen. Ein neues Material wirft dann das fertige Programm weg, obwohl der Shader Zeichen für Zeichen derselbe ist, und der Neubau fällt in die nächste Fahrt. Mehr Aufwärmbilder verschieben das nur. Muster: `ShaftsNode.setup`, `buildOnce` in `chain.ts`.
- **Neuer Effekt:** in `chain.ts` einhängen, in `chainKey` aufnehmen, Werte über `tuners` setzen.
