# Licht am Abendplatz

Ergänzt [Licht und Bild](licht-und-bild.md) um den Raum `platz-abend` aus Kapitel 3. Modelle und gemeinsame Bausteine stehen unter [Der Platz am Abend](licht-platz.md#der-platz-am-abend).

**Bildidee:** dieselbe Blickrichtung und Kamerahöhe wie am [Platz in Kapitel 1](licht-platz.md), aber der Himmel ist frei. Die letzte Sonne steht genau hinter dem Rest des Steins. Alle Figuren sind dunkle Umrisse mit feinem Lichtrand, ihre Schatten laufen auf die Kamera zu.

## Lampen

Die Farbwelt der Lampen ist `vorlage`, ihre Farben sind blass. Rot und Kupfer kommen erst aus der Farbwelt des Kapitels.

| Lampe | Schicht | Aufgabe |
|---|---|---|
| `sonne` | `sonne` | Hauptlicht, 8,8° hoch, 1° neben der Bildachse |
| `himmelsrand`, `gegenhimmel` | `luft` | Helligkeit vom Horizont und Zeichnung im Vordergrund, nur gebacken. Beide haben die Rolle `himmel`, denn eine Schicht hat nur eine Rolle |
| `glut`, `glutgrund` | keine, `glut` | schwacher Schein in der Höhlung des Steins, ohne Rolle. `glutgrund` ist der Abglanz davor und nur gebacken |
| `sonne-a` | `a` | Zustand a, ohne Rolle: zweite Farbe auf dem Platz der Sonne (`with`). Sie legt nur Grün dazu, aus Kupfer wird Gold, die Schatten bleiben |
| `schein-a`, `luft-a` | keine, `a` | Zustand a, ohne Rolle. `schein-a` steht in der Höhlung des Steins, davor brennt sie weiße Flächen in den Fels |
| `rissschein` | keine | nur in der Erinnerung: schwacher Schein der großen Risse von hinten oben, ohne Schatten und ohne Rolle, nicht gebacken |
| `saum-sonne`, `saum-a`, `figurenschein` | keine | nur für Figuren |

- **`position` der Sonne ist nicht ihr Ort am Himmel.** Die Schattenkarte einer `sun` reicht 1 bis 19 m weit ab der Lampe. Stünde sie am Horizont, läge der ganze Raum dahinter und hätte keine Schatten. Wer ihre Höhe ändert, dreht sie um `target` und lässt den Abstand bei rund 14 m.
- **Die Glut im Stein** ist ein Rest: In der Totale liegt sie höchstens 25 von 255 Stufen über dem Fels, erst aus der Nähe sieht man das Netz auf der Rückwand. Ihre Stärke steht im Asset (`glow` in `platz-abend-stein/index.ts`), sie flackert nicht.
- **Der Schatten des Steins** fällt zwischen Gutta und Assentior nach vorn. Nur wer direkt am Stein steht, steht darin. Das prüft `platzAbend.test.ts`.
- **Glut und Schein sind hier orange** (`#ff9440` bis `#ffb450`), nicht gelb wie am [alten Platz](licht-platz.md): Neben dem roten Licht des Kapitels wird Gelb auf dem grauen Stein oliv.
- **Gebackenes Licht fängt nur der Boden.** Alles andere wird geschaltet (`part:heute-…`) oder ist gemalt. Es bekommt sein indirektes Licht aus den Messpunkten im Raum, ein starkes `glutgrund` färbt deshalb den ganzen Stein.
- **Nichts flackert und nichts pulsiert.**

## Zustände

Der Raum kennt genau drei Lichtzustände, geschaltet in `licht.json`, und dazu die Farbwelt des Morgens:

| Zustand | Bedingung | Licht |
|---|---|---|
| Anfang | weder a noch b | `glut`, `glutgrund` |
| a | `k3.platz.a` | `sonne-a`, `schein-a`, `luft-a`, `saum-a`, Stimmung `platz-a` |
| b | `k3.platz.b` | kein eigenes Licht, Stimmung `platz-b` |
| Morgen | `k3.platz.m`, immer nach b | dieselben Lampen in der Farbwelt `rubedo-morgen`, Himmel, Krater und Ring in eigener Fassung |

Krater und Ring sind gemalt und nehmen die Lampen nicht an. In Zustand a blendet deshalb mit `k3.platz.a2` je eine zweite Fassung (`part:krater-a`, `part:ring-a`) vor die erste, am Morgen steht eine dritte davor (`part:krater-m`, `part:ring-m`). Steht die vordere voll, wird keine dahinter gezeichnet (`covers` in `effekte.json`).

**Verwandlung:** Alles andere bekommt in Zustand a einen neuen Stoff (`changes` in `effekte.json`), vom Stein aus: `.a` Stein und Boden, `.a2` was auf dem Platz steht, `.a3` die Stadt.

- **Zwei Stoffe** in `world3d/effekte/verwandlungen.json` des Kapitels, beide dunkler und matter als `gold` der anderen Räume. `gold-abend` ist Metall. Der Boden bekommt `gold-abend-boden` mit wenig Metall: Unter der flachen Sonne spiegelt Metall nur deren Farbe, er sah damit aus wie heller Sand.
- **Figurenstoff verwandelt sich nicht.** Die Nahaufnahme hat deshalb eine zweite Fassung (`part:nah-3`), die mit `k3.platz.a5` in 6 s vor `part:nah-1` blendet.

**Morgen:** `rubedo-morgen` in `farbwelten.json` rechnet alle Lampen mit Rolle auf kühles Licht um, ohne neu zu backen. Farbwelten springen, deshalb fällt `k3.platz.m` nur unter Schwarz. `part:himmel-abend` geht dann aus, dahinter steht immer `part:himmel-morgen`.

Die Stimmungen ändern nur Belichtung und Kontrast. Tönen dürfen sie nicht ([Farbwelten](vertrag/farbwelten.md#im-raum)).

## Ankunft

Beim Betreten zeigt `s6w5-ankommen` 2,5 s lang den Platz, wie er früher war, aus derselben Kamera. Danach steht mit einem harten Schnitt der heutige da.

- **Geschaltet über `k3.platz.frueher`:** Der Raumteil `frueher` zeigt `platz-abend-frueher`, `heute` alles, was es früher nicht gab (Stein, Scherben, Ring, Brüstung, Weg, Kleines). Modelle dafür tragen ihren Inhalt in einem Knoten `part:heute-…`. Neue Dinge am Abendplatz gehören auch dorthin.
- **Der Schnitt ist hart:** Einträge bei `heute` haben kein `fadeMs`. Was sonst weich blendet, wie die Risse des Steins, liegt zusätzlich in einem Knoten `part:heute-…`.
- **Die Sonne ist so lange aus,** denn der Stein stand vor ihr, auch ihr Saum an den Figuren (`saum-sonne`). Dem Boden bleiben das gebackene Himmelslicht und `rissschein`.
- **Der Stein von früher zählt nicht zum gebackenen Licht:** Er ist gemalt und steht beim Betreten nicht da. Das prüft `platzAbendLicht.test.ts`. Die Spiegelung nimmt der Raum nach dem Schnitt von selbst neu auf.
- **Überspringen löscht das Flag auch.** Die Sequenz steht allein in `onEnter`: Ohne diesen einen Eintrag beginnt der Raum gleich heute.

## Szenen

Kamera und Wege der Sequenzen `s6w5-*` stehen in `szenen.json`, Sätze, Pausen und Flags im Inhalt.

- **Flags setzt nur der Ablauf,** nie eine Marke: `k3.platz.a` bis `.a5`, `.b`, `.c` bis `.c4`, `.d`, `.e`, `.f` und `.m`. So steht der Raum auch nach Laden und Überspringen richtig.
- **Kamera:** Je Einstellung höchstens eine Bewegung, gerade auf der Blickachse und höchstens 0,2 m/s, sonst Schnitte mit mindestens 1,5 s Abstand. Alle Kameras stehen vor den Figuren (z größer).
- **Nahaufnahme:** `platz-abend-nah` steht 20 m hoch hinter der Ansicht `schattenbild`, die Ansicht `nah` zeigt es vor freiem Himmel. Keine andere Kamera sieht es.
- **Kleines auf dem Pflaster:** `platz-abend-rest` mit den Raumteilen `rest-1` bis `rest-4`. Das Pflaster liegt dort 12 mm tiefer, deshalb `elevation`.
- **Feste Figuren:** `platz-abend-figur-1` und `-figur-2` sind aus den Lieferungen der Figuren gebaut und stehen auf deren Platz (`src/world/platzAbendFiguren.test.ts`). `k3.platz.a4` schaltet das erste, `.a5` das zweite. Beide Flags fallen genau auf einen Schnitt. Wer in `s6w5-a` Weg oder Blick einer Figur ändert, zieht `at` und `rotationY` in `base.json` nach. Eine Figur, die gerade nicht da ist, kann keinen Satz sagen (`effect.speaker-missing`): Ihr letzter Satz liegt vor dem Flag.
- **Auflösen:** `aufloesen-1` bis `aufloesen-7` in `effekte.json` ([Vertrag](vertrag/aufloesung.md)), je Flag ein Signal, einer davon in Stufen. `staub-fern` ist derselbe Staub wie `staub`, aber mit gröberen Rissen und Flocken für Ziele, die weit weg stehen: Aus 40 m sind die feinen kleiner als ein Bildpunkt. Ein kleiner `share` zeigt nichts, weil die Front erst den Vorlauf der Risse (`ahead`) hinter sich bringt. Kommt ein Ziel dazu, braucht der Raum neues Licht. Dass jedes fertig ist, bevor die Kamera wegschneidet, prüft `src/world/platzAbendAufloesen.test.ts`.
- **Pausen** stehen nur in Sequenzen, nie im Gespräch.

`src/world/platzAbendAblauf.test.ts` prüft, dass im Bild ist, wer spricht, dazu Abstand der Schnitte und Tempo der Fahrten. Dass jeder Weg genau einmal endet, prüft `src/world/kapitel3Schluss.test.ts`.

## Klang

`sounds.json`, nur vorhandene Bausteine, keine `musik-…`: der Nachtwind immer, `boden-stein` für Schritte und `glut-summt` für den Stein. In der Erinnerung summt er so laut wie in Kapitel 1, sein Rest halb so laut, ohne Ort und gleichmäßig. In Zustand a und b verstummt er. Der Wind setzt mit `k3.platz.a5` und `k3.platz.f` aus und kommt am Morgen leiser wieder. `staub-…` und `ruht-…` hängen an Marken in `szenen.json` und klingen deshalb nur in ihrer Sequenz, nie nach dem Laden. `s6w5-a-schluss` heißt wie seine Sequenz und bestimmt ihre Länge.

## Kameras

- **Augenhöhe 1,35 m:** Nur so stehen die Köpfe vor dem Himmel und nicht vor dem dunklen Boden.
- **Schattenbilder in 20 m Höhe:** Die Ansicht `schattenbild` blickt waagerecht in den Himmel. Stadt, Ring und Figuren liegen unter dem Bildrand. Der Ring darf dafür höchstens 9 m über den Boden reichen. Aus einer Szene schneidet die Kamera dorthin, sie fährt nicht.
- **Ferne:** Die Kamera sieht 60 m weit. Der Himmel muss aus jeder Ansicht davor liegen, also nicht hinter z −46.
- Die Ansicht `player` der beiden Wahlgespräche zeigt alle drei, denn bei der Auswahl gilt immer diese Ansicht.

## Beim Ändern

- Lampen, Standardkamera, Modelle: `npm run licht -- platz-abend`. Nur `cameras.json`, `role` und `look.picture` zählen nicht dazu.
- Nach jeder Änderung an Sonne, Stein, Figurenplätzen oder Kamera: `src/world/platzAbend.test.ts`, nach einer an Lampen, Schaltern oder Klang: `src/world/platzAbendLicht.test.ts`.
