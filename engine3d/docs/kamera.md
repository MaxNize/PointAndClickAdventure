# Kamera

**Folgekamera** (`src/features/director/follow.ts`): Standardansicht des Raums (`cameras.standard` in `base.json`). Sie folgt Lios Körper, nicht dem Ort im Kern, der 18 cm voraus ist. In Ruhe steht sie genau auf der Standardansicht, ohne Atmen. Hat ein Raum einen Anbau (`annex`, das Gemälde der Galerie), gilt dort dessen eigene Ansicht und Drehgrenze. Zwischen beiden schneidet sie, denn dazwischen liegt eine Wand. Darüber liegt im Spiel die Fahrt durch das Gemälde (unten). Mit `near` fährt sie zeitweise dicht an etwas heran, siehe [Nahe Ansicht](nahe-ansicht.md).

**Drehen und Zoomen:** ziehen mit linker oder mittlerer Taste, Rad, Q und E, Plus und Minus. Grenzen in `LIMITS`: ±18° seitlich, −4° bis +14°, Abstand × 0,5 bis × 1,08. Nach 3 s ohne Maus und Tasten kehrt die Kamera zurück, beim Klick auf eine Tür sofort.

**Schmale Fenster** (`lifted` in `viewCamera.ts`): Unter 16:9 bleibt der waagerechte Bildwinkel, das Bild zeigt mehr Höhe. Weil der Boden kurz unter dem Bild endet, hebt sich der Blick der Standardansicht, bis der untere Rand liegt wie bei 16:9, der Gewinn geht an die Decke. Das gilt für Folgekamera, `einfahrt`, die Enden der Türfahrt und jede Einstellung einer Szene, die an der `einfahrt` beginnt. Gespräche und der Vergleich mit der Zeichnung bleiben, wie sie sind. Ab 16:9 ändert sich nichts.

**Ausblenden:** Was in der GLB `extras.fade` trägt, wird gerastert, sobald es zwischen Kamera und Lio steht. Jeder Haufen, der für sich steht, hat seinen eigenen Kasten, auch wenn der Bau die Meshes zusammengefasst hat (`fade.ts`).

**Türfahrt** (`src/world/transit.ts`, Weg in `transitPath.ts`, Rechnung der Abschnitte in `rideLegs.ts`, Suche in `rideRoute.ts` und `rideSearch.ts`, Lios Weg in `rideWalk.ts`, Abstände in `rideGaps.ts`): 6,35 s lang, davon fährt die Kamera 5,5 s. Endet sie an einer `einfahrt`, dauert sie bis zu 2,5 s länger. Bei „Bewegung verringern“ entfällt sie, stattdessen kommt der [Wechsel ohne Tür](#wechsel-ohne-tür).

1. Eine gedrehte Kamera kehrt in 0,7 s auf die Standardansicht zurück (`homeward`), dann erst fährt sie los.
2. **Anfahrt** im Bogen auf die Türachse. Der Blick dreht dabei, bis er geradeaus durch die Tür geht.
3. **Gerade Strecke** auf der Achse, 1,62 m hoch, waagerechter Blick, festes Tempo: von 1,2 m vor dem ersten bis 1 m hinter dem zweiten *gebauten* Rahmen. Hängt etwas im Weg, an dem man anpackt (`grip` in `world3d`, z. B. die Vorhangkordel hinter der Bühnentür), oder steht jemand nahe der Achse, ist sie auf dieser Seite der Tür kürzer.
4. **Ausfahrt** im Bogen zur Standardansicht des neuen Raums. Hat er in `cameras.json` eine Ansicht `einfahrt`, endet die Fahrt dort, und die Regie fährt von da weiter (Galerie, alle Innenräume des Hauptspiels). Müsste der Blick auf dem Weg dorthin schneller als 45°/s drehen, fährt die Kamera hinter der Tür denselben Weg langsamer (`rideCalm.ts`), und Lio tritt erst an seinen Platz, wenn sie vorbei ist. Müsste sie fast umkehren und bräuchte dafür noch länger, zöge sekundenlang nur Wand vorbei: Dann rollt sie schon ab der Tür aus, wendet den Blick ruhig um 14° dem Raum zu und schneidet auf die `einfahrt` (Korridor ins Zimmer). Bis dahin sieht man nur, was der Tür gegenüber liegt: Dort muss etwas sein, im Zimmer ist es Reginas Wäsche (`waeschestange`). Ein Klick nimmt die zusätzliche Zeit wieder weg. Wartet dort eine Szene, die mit `schnitt` beginnt, und müsste der Blick schneller als 20°/s drehen, rollt die Kamera geradeaus aus, steht kurz und schneidet nach 1,4 s auf die `einfahrt` (`rideCut.ts`, Korridor). Steht jemand im Weg, bremst sie schon in der Tür und bleibt 1,6 m vor ihm stehen. Die Figur geht dann erst nach dem Schnitt an ihren Platz, wenn sie sonst dicht an der Kamera vorbeiliefe.

- An- und Ausfahrt sind ruckarme Kurven (Polynome fünften Grades), an den Übergängen stimmen Ort, Tempo und Beschleunigung. `calmest` sucht unter den Bögen den ruhigsten, der Abstand zu Figuren, Flügel, Saalwänden und Griffen hält. Stellt eine Szene im neuen Raum ihre Figuren um, sucht `reroute.ts` den Weg in den ersten 0,3 s neu. Lädt der Raum noch, zählen sie ab dem Bild, in dem er dazukommt. Wer am Anfang zu sehen war, zählt immer, auch ein Doppelgänger, den die Fahrt gerade ausblendet. Werte oben in `transitPath.ts`.
- **Die Suche hält kein Bild auf:** Je Bild sieht sie höchstens rund 6.000 Punkte an und rechnet höchstens rund 4 ms (`reroute.ts`), dann geht es im nächsten weiter. Bis die Kamera nach 0,75 s losfährt, gilt `pendingPlan`: Sie steht noch, und Lio geht erst zur Tür, das Bild ist also dasselbe wie mit dem fertigen Weg. Fährt sie los, bevor die Suche fertig ist (ein sehr langes Bild, ein Klick zum Beschleunigen), rechnet dieses Bild den Rest. `rideSearch.test.ts` begrenzt die Punkte je Fahrt für jede Tür beider Spiele, unabhängig vom Rechner. Wer eine Tür, einen Stil oder eine Aufteilung ergänzt, merkt es dort.
- **Abstand:** mindestens 0,9 m zu jeder stehenden Figur, und keine füllt ein Viertel des Bildes (`CLEARANCE` in `rideGaps.ts`, `rideFigures.test.ts` prüft jede Tür beider Spiele, mit und ohne wartende Szene). Zur eigenen Figur genügen 0,75 m, wenn sie an der Seite wartet, denn neben mancher Tür steht gleich eine Säule.
- Lio geht um jeden herum, der im neuen Raum zwischen Tür und Platz steht (`onward` in `rideWalk.ts`), mit mindestens 0,75 m Abstand. Steht niemand im Weg, geht er gerade.
- Lio geht voraus. Steht sein Platz gleich hinter der Tür auf der Achse, geht er erst 0,8 m zur Seite, lässt die Kamera vorbei und tritt dann an seinen Platz. Bliebe der Kamera so zu wenig Platz, wartet er auf der anderen Seite. Liegt sein Platz weiter weg, geht er ihr voraus und wird mit ihr langsamer.
- In den Sälen fährt die Kamera durch die offene Seite. Der Blick ist dort so früh gedreht, dass deren Wand nicht mehr im Bild ist.
- Eine Figur, die in beiden Räumen steht, ist nur in dem Raum zu sehen, in dem die Kamera gerade ist.
- Tests für jede Tür in beide Richtungen: `doorRide.test.ts` misst Kamera und vordere Schnittebene gegen die gebauten GLB (Rahmen, Flügel in seiner Stellung, beide Hüllen, 15 cm, 16:9, 21:9 und 4:3), dazu die Mitte. `transitPath.test.ts` prüft Figuren, Möbel und Tempo des Blicks, `transit.test.ts` den Abstand zu den Figuren in der echten Fahrt, auch bei spät geladenem Raum, `ride.test.ts` den Anfang aus gedrehter Ansicht.

## Wechsel ohne Tür

Nennt `passages` in `world3d` den Zielraum, fährt keine Kamera (`src/world/passage.ts`): Sie steht im alten Raum still, wechselt bei Schwarz oder mit einem Schnitt und beginnt auf der Standardansicht des neuen, mit `einfahrt` dort. `travel.ts` wählt zwischen Tür und Durchgang. Nennt die Tür im alten Raum `"how": "schnitt"`, kommt auch an ihr dieser Schnitt, und nur `tuer-zu` erklingt. Auch [nach einer Abblende](raeume.md#an-der-tür) schneidet sie.

- Die Blende schreibt `view.exposure`, die Regie rührt es in dieser Zeit nicht an. Das erste Bild des neuen Raums ist ganz schwarz.
- Das Ereignis `transit` trägt dann `passage`. Bildstimmung, Lichtbahnen, Kontaktschatten und das Licht auf Figuren und Türen springen mit dem Bild, statt wie an der Tür überzublenden (`leap.ts`, `rideLight.ts`).
- Haben beide Räume dieselbe Ansicht, bemerkt die Bildkette den Schnitt nicht von selbst. Wer so schneidet, setzt `camera.userData.cut`. Schaltet eine Sequenz Raumteile mit `show` ohne `fadeMs` um, geschieht das von selbst, wenn sie zusammen mindestens ein Achtel des Bildes füllen ([warum](kantenglaettung.md)).
- Ist der neue Raum noch nicht vorgewärmt, steht so lange der alte im Bild, vor einer Blende wie vor einem Schnitt. Die Blende beginnt erst, wenn sie ganz durchlaufen kann: `transit` meldet bis dahin `wait`, dann `start`. Der Klang des alten Raums läuft in dieser Zeit weiter.
- **„Bewegung verringern“:** So geht es dann auch durch jede Tür, mit einer Blende von 0,8 s (`INSTEAD` in `travel.ts`). Der Flügel bewegt sich nicht, [zu hören ist die Tür](partikel-physik-klang.md#klang-world3draumsoundsjson) trotzdem. Die `einfahrt` entfällt, die Blende endet auf der Standardansicht. Wartet im neuen Raum eine Szene, endet sie auf deren erstem Bild (`arrival` in `scenes/player.ts`), danach gibt es keinen Schnitt mehr.

## Gespräche

`dialog.ts` schneidet auf den Sprecher, bei der Auswahl auf Lio (Rang 10), und gleitet danach 2,4 s nach, bei „Bewegung verringern“ steht das Bild sofort. Am Ende schneidet sie zurück auf die Folgekamera. **Wer antwortet, sieht sein Gegenüber:** Fehlt es in der Ansicht `player`, dreht `withPartner` (`dialogShots.ts`) die Kamera an ihrem Ort zu dem, der zuletzt sprach, sonst zu dem, der angesprochen ist. Reicht das nicht, wird das Bild bis 42° weiter. Ihr Platz bleibt, Wände und Möbel sind also schon geprüft. Es gilt nur für Figuren mit eigener Ansicht im selben Gespräch. Stehen beide zu weit auseinander, bleibt die Ansicht, wie sie ist: Dann hilft eine eigene Kamera oder eine Szene. `dialogShots.test.ts` nennt diese Gespräche. Die Ansichten stehen in `world3d/<raum>/cameras.json`, je Dialog und Sprecher eine, raumlokale Meter:

```json
"gespraech-kolben-foyer-kolben": { "position": [7.36, 1.5, 4.81], "target": [7.6, 1.27, 2.76], "fov": 30 }
```

- Name: `gespraech-<dialog>-<sprecher>`, Lio heißt `player` und braucht immer eine Ansicht, weil ihn die Auswahl zeigt.
- Eine einzelne Antwort darf eine eigene Ansicht haben: `gespraech-<dialog>-knoten-<knoten>`. Sie gilt für alle Sätze des Knotens, die Auswahl zeigt wieder Lio. Beispiel: Vitas Kolben, der in ihrer gewöhnlichen Ansicht unten aus dem Bild ragt.
- `target` liegt knapp unter dem Gesicht, etwa 20 cm zum Zuhörer hin. Dort liegt die Schärfe, `focus` (m) verschiebt sie. Unscharf wird es ab Stufe Mittel.
- Die Kamera steht 0,7 bis 1 m hinter und gut 1 m neben dem Zuhörer, immer auf der Seite der Standardkamera.
- Steht jemand mehr als 30 cm neben seinem Platz (nach dem Theaterstück), läuft eine Zwischensequenz oder fehlt die Ansicht, bleibt die Folgekamera.
- `dialog.test.ts` findet neue Dialoge selbst und meldet fehlende Ansichten, Wände, Möbel, verdeckte Gesichter und Achsensprünge.

## Überspringen

Niemand soll eine Sequenz aus Versehen überspringen. Deshalb gilt überall dasselbe Gedrückthalten: in jeder Zwischensequenz, in der Eröffnung und in der Auffaltung. Bei „Bewegung verringern“ ist es genauso.

| Eingabe | Wirkung |
|---|---|
| Leertaste, Eingabe, linke Maustaste oder Finger 1 s halten | Der Ring unten rechts füllt sich. Voll überspringt er, genau einmal |
| vorher loslassen | Der Ring läuft zurück, sonst nichts |
| kürzer als 0,35 s drücken, Rechtsklick, ohne Szene | Der laufende Satz endet, die Sequenz geht mit dem nächsten Schritt weiter |
| dasselbe, während eine [Szene](vertrag/szene.md) aus `szenen.json` läuft | Nur die Sprechblase verschwindet. Die Sequenz behält ihr Tempo, der nächste Satz kommt zu seiner Zeit |
| dasselbe ohne Satz oder auf einen schon ausgeblendeten | 2 s steht „Halten zum Überspringen“ |

- `src/input/hold.ts` rechnet Zeiten, Ring und Hinweis, `bindHold.ts` hört Maus und Tasten, `holdRing.ts` zeichnet. `sequence.ts` verbindet es mit dem Kern: `skip` mit `line: true` für den Satz, `skip` für die ganze Sequenz. Einen zweiten Weg gibt es nicht.
- In einer Szene laufen Kamera, Figuren und Klang nach festen Zeiten. Endete der Satz dort früher, wäre die Sequenz zu Ende, bevor alle am Ziel sind. Deshalb erfährt der Kern vom kurzen Druck nichts, `dismissed.ts` merkt sich nur, welche Blase weg ist. `sequence.test.ts` vergleicht jede Szene des Hauptspiels mit und ohne Klicks, Bild für Bild. Kameras der Regie ohne `szenen.json` (Theaterstück, Finale) richten sich nach Sätzen und Flaggen und kommen mit.
- Ein Druck gehört dem, was beim Drücken lief, auch dem Satz. Endet es oder beginnt das nächste, zählt er nicht weiter, und bis zum Loslassen kommt nichts davon im Spiel an.
- Verliert das Fenster den Fokus, gilt losgelassen. Tastenwiederholung zählt nicht, ein neuer Druck löst den alten ab. Wer beim Halten den Blick dreht, überspringt nichts.
- `M`, `F1` bis `F12` und Tasten mit `Strg`, `Alt` oder `Meta` gehen immer durch, auch in Eröffnung und Auffaltung.
- Knöpfe, Antworten und offene Fenster behalten ihre Klicks und Tasten. Wartet ein Gespräch in der Sequenz auf eine Antwort, lässt sich nichts überspringen.
- In Eröffnung und Auffaltung (`whole`) zählt jede Taste, auch `Esc`. `M` und Tastenkürzel gehen durch.
- Unverändert: Ein Klick beendet den Satz in einem Gespräch und beschleunigt die Fahrt durch eine Tür.

## Eigene Eröffnung

Jedes Spiel darf seine eigene Eröffnung haben. `opening` in seinem Eigencode ([Welches Spiel](inhalt-und-raeume.md#welches-spiel)) ist eine Funktion `(ctx, desk, home) => Opening`, `startGame.ts` bleibt dabei unverändert:

- Sie hängt sich beim Bauen mit `titleGate.openWith` an den Titel. Das Kapitel beginnt, wenn dieses Versprechen erfüllt ist. Einen eigenen Titel mit eigenem Ladebalken liefert `Title`.
- Die Kamera führt sie über das Pult: `desk.claim(name, 30).cut(() => …)` mit Ort, Bildwinkel, Schärfe (`focus`, `blur`), Belichtung (`exposure`) und Balken (`letterbox`). `home()` ist das Bild, mit dem das Spiel danach weitergeht.
- Solange sie läuft, nimmt das Spiel keine Klicks und Tasten an, und Knöpfe, Inventar und Sprechblase sind ausgeblendet (`openingGuard.ts`). Auch der Klick und die Taste, die sie überspringen, kommen nicht mehr im Spiel an. Dafür ruft sie [`bindHold`](#überspringen) mit `whole: true`. Zitat und Untertitel zeigt sie als eigenes Element am `document.body` mit `z-index` 21 bis 39, zwischen Oberfläche und Titel. Text im Film braucht `aria-live="polite"`, sonst liest ihn kein Bildschirmleser vor. Verdeckt sie die Oberfläche selbst wie die Auffaltung, lässt `keepsUi` sie stehen.
- `update(dt)` läuft vor dem Pult, `draw()` danach mit der fertigen Kamera.
- Bis zu ihrem Ende wärmt die Engine keine weiteren Räume auf, sonst stockte die Fahrt. Wer das nicht braucht, setzt `moving: false` (Auffaltung). Gemessen an der Demo mit zehn Sekunden Eröffnung nach langem Warten auf dem Titel: 1 statt 20 neue Programme. Die Räume folgen danach, auch nach einem Fehler.
- Am Ende gibt die Engine alle Plätze am Pult frei, die die Eröffnung vergessen hat, mit einem Schnitt auf die Folgekamera. Ein `release(sec)`, das schon läuft, fährt zu Ende. Einen neuen Platz bekommt sie danach nicht mehr.
- Wirft `update`, `draw` oder die Funktion in `cut` und `move`, meldet die Engine `title.opening-failed`, ruft nichts davon mehr auf, gibt die Plätze frei, ruft `dispose()`, und das Spiel beginnt. `dispose()` muss deshalb auch mitten in der Fahrt alles abräumen: eigene Elemente, Zuhörer und versteckte Figuren. Vor dem Eintreten schwingen stattdessen die Türen des Titels auf.
- Ohne Titel (`ui=0`, `room`, `title=0`) entfällt die Eröffnung.

Beispiele: die [Eröffnung des Hauptspiels](eroeffnung.md) und die Auffaltung der Demo.

## Auffaltung (Start der Demo)

`src/features/director/unfold/` ist die Eröffnung der Demo und ersetzt mit `titleGate.openWith` den Übergang des Titels, 10,4 s lang: Die Originalzeichnung der Rotunde füllt das Bild, der Boden klappt nach vorn, die Wand biegt sich zum Rund, 16 Kuppelblätter wachsen und schließen sich, der Brunnen klappt auf. Dann läuft vom Brunnen eine Welle durch den Raum, hinter der das Papier zur echten Rotunde wird. Danach beginnt `intro`. Lio und Kolben klappen als Papierfiguren auf und werden erst echt, wenn hinter ihnen alles steht (`ALIVE`). Bis dahin sind die echten Figuren unsichtbar.

- `timeline.ts`: Zeiten und Kamera. `paper.ts`: Netz des Papiermodells, jeder Punkt mit seinem Ort im Blatt und im Raum. `drawing.ts`: Bilder aus `demo/rooms/foyer/room.svg`. `people.ts`: Papierfiguren aus `content3d/characters/<figur>/character.svg`, Ansicht nach `facing`. Lio und Vita liegen beide bereit, `theatre.cast` zeigt die gewählte. `theatre.ts`: Zeichnen. `index.ts`: Titel, Überspringen, Kamerapult.
- Das Papier liegt auf einem eigenen Canvas (WebGL2) über dem Spiel. Im Renderer der Räume entsteht dafür kein Programm neu, die Farben sind genau die des SVG, danach ist alles wieder frei. Beide zeichnen im selben Bild mit derselben Kamera.
- Vorbereitet wird beim Laden, samt einem ersten Bild, das niemand sieht. Nach dem Klick auf „Eintreten“ beginnt die Auffaltung ohne Wartezeit. Gebraucht wird nur die fertig geladene Rotunde als aktiver Raum.
- [Gedrückthalten](#überspringen) überspringt (0,35 s Blende). Bei „Bewegung verringern“ steht die Zeichnung 0,9 s und blendet dann über.
- Ohne Titel (`title=0`, `ui=0`, `room=…`) läuft nichts davon. Am Ende meldet `introDone`.
- Ändern sich Radius oder Kuppel der Rotunde, `RADIUS`, `SPRING` und `RISE` in `paper.ts` nachziehen.

## Reparatur der Siegelpresse

`repair.ts` beginnt mit der Flagge `werkstatt.presse-repariert`: Zahnrad (Schnitt, es rastet unter Lios Hand in 0,4 s ein, Bewegung `presse-einrasten`), Abtrieb, Kegelräder, Spindel, Stempel beim dritten Schlag (4,85 s), dann das weite Bild mit Lio und den Funken am Boden. Sobald Lio spricht oder alles gesagt ist, fährt die Kamera zu ihm zurück, wer weiterklickt, kommt also früher an. Bei „Bewegung verringern“ steht ein festes Bild zwischen zwei Schnitten.

- Zeiten und Orte in `TAKES`. Ändert sich `presse` in `world3d/werkstatt/presse.json` (Drehzahl, Anlauf) oder der Platz der Presse, nachziehen, `repair.test.ts` wird sonst rot.
- `track.ts`: Fahrt über Stützpunkte mit festen Zeiten (`lookOf`), auch für weitere Szenen.
- Passt die Sprechblase nicht mehr über den Kopf, weil die Kamera nah steht, wird sie breiter statt höher (`widthFor` in `ui/bubbleRoom.ts`), aber nur so weit, wie es Zeilen spart, und nur, wenn sie damit nicht mehr von den Köpfen verdeckt, auch von denen daneben. Passt sie nicht zwischen Inventar und Knöpfe und verdeckte darunter einen Kopf, bricht sie zuerst schmaler um (`widthBeside` in `ui/project.ts`). Besser ist eine Ansicht mit Luft über dem Kopf: Bei 1080 Zeilen braucht ein langer Satz rund 220.
- Wer spricht, während sein Kopf hinter der Kamera ist, bekommt die Sprechblase unten in der Mitte (`ui/bindSpeech3D.ts`). In der nahen Ansicht eines Zeitspiels gilt das für jeden Kopf außerhalb des Bildes, die Blase steht dann über der Leiste. Rezeptbuch, Inventar und Knöpfe bleiben frei: Die Blase steht daneben. Ist sie dafür zu breit, steht sie darunter (`roofFor` in `ui/project.ts`). Kommt mitten im Satz ein Knopf dazu, gleitet sie hinüber. Ein neues Bedienelement am oberen Rand gehört in `BUTTONS` (`ui/bubbleRoom.ts`), danach richten sich auch die [Texte der Geräusche](vertrag/geraeuschtext.md).

## Galerie

`gallery.ts`: Die Türfahrt endet an `einfahrt` (`world3d/galerie/cameras.json`), links neben der Mitte. Von dort gleitet die Kamera in 2,3 s auf die Standardansicht. Das geschieht bei jedem Eintritt, außer bei „Bewegung verringern“. Beginnt Kolbens Zeile mit „Das große Gemälde“, geht sie 2,5 m auf der Mittelachse heran und zurück (`APPROACH`, 4,6 s). Lios Sätze am zweiten Wanderer (`SUN_LINES`) zeigen die Sonne über seine und des Wanderers Schulter, mit einem Schnitt hin und zurück (`SUN`), solange er spricht. Jeder Befehl des Spielers bricht ab.

`bust.ts`: Beginnt Lios Satz mit „Professor Polygon, Erfinder“, fährt die Kamera in 2,2 s an die Büste und während des ersten Satzes in 15° um sie herum (`ARC`). Das hohle Gesicht scheint sich dabei mitzudrehen, erst der zweite Satz sagt, warum. Danach geht es zurück zur Folgekamera, jeder Befehl des Spielers bricht ab (0,6 s). Bei „Bewegung verringern“ steht ein festes Bild zwischen zwei Schnitten. Die Szene nutzt keine Unschärfe: Die Nase liegt hinter der Platte, sie würde zuerst unscharf. Der Bogen bleibt innerhalb von 20°, dort ist die Täuschung geprüft. Wird die Büste versetzt, zieht die Kamera mit, `bust.test.ts` prüft den Weg.

`needle.ts`: Die Nadel in Vitrine 2 (`pivot:nadel`) zeigt zur nächsten Ecke auf Lios Weg und zittert um ±3°, wenn er steht.

## Durch das Gemälde

`painting.ts` fährt mit, wenn Lio über die Schwelle geht: hinter ihm her durch den Rahmen, an ihm vorbei und herum, bis er vor dem leuchtenden Saal steht (7,9 s). Hinaus genauso. Den Weg rechnet `paintingPath.ts`.

- **Auslöser** ist Lios Ziel, nicht das Verb: die Sequenzen `ins-bild` und `aus-dem-bild`, sonst jeder Weg, der auf der anderen Seite endet, sobald er nah genug an der Öffnung ist (`START`). Drinnen auf Kolben klicken führt also auch hinaus.
- **Weg:** zwei ruckarme Bögen (`rideLegs.ts`), die sich in der Öffnung mit gleichem Tempo treffen. Gesucht wird der ruhigste, der Abstand zu Lio hält. Die Drehung liegt um den Augenblick, in dem die Kamera an ihm vorbeikommt, und geht auf seiner Seite herum. Kreuzt er den Weg der Kamera, dauert es bis zu 10,3 s.
- **Grenzen** (`painting.test.ts`, Kamera und Schnittebene gegen die gebauten Netze, 16:9, 21:9, 4:3): Drehung 74 °/s, Lio wandert höchstens 56 °/s durchs Bild und ist immer darin, 25 cm zu allem Gebauten, 60 cm zu Lio.
- **Überspringen:** [Gedrückthalten](#überspringen) überspringt die Sequenz, die Kamera schneidet. Wer frei läuft, sieht die Fahrt zu Ende, denn zurück ginge es durch die Wand. Kehrt Lio unterwegs um, folgt gleich die Fahrt zurück.
- Am Ende beider Sequenzen steht ein `wait`, damit der nächste Satz erst fällt, wenn die Kamera steht. Ändert sich die Dauer, zieht er nach, der Test meldet es.
- **Bewegung verringern:** ein Schnitt beim Durchschreiten, ohne das Warten am Ende.
- **Schatten:** Die gemalte Landschaft nimmt keinen Schatten an. `paintShadow.ts` legt Lio einen flachen, dunklen Streifen an die Füße, weg von der gemalten Sonne. Er ist nie unsichtbar geschaltet, damit im Spiel kein Programm entsteht, außerhalb liegt er unter dem Boden.
- **Vergleich mit der Zeichnung (V):** Aus dem Gemälde schneidet die Kamera auf die Standardansicht und zurück. In der Zeichnung steht Lio dann klein auf dem gemalten Weg (`paintedSpot` in `features/compare/plan.ts`).

## Hochfahren des Maschinenraums

`startup.ts` beginnt, wenn Lio bei richtiger Hebelstellung zum Hauptschalter greift. Jeder Satz des Countdowns ist ein Schnitt: über Kolbens Schulter, Zahnräder, Kessel, Schacht (`COUNTDOWN`). Beim „Eins …“ steht der Schacht schon vorn im Bild, denn der Kern öffnet ihn im selben Schritt, in dem er die Maschine anwirft. Danach (`RUNNING`, Zeit ab der Flagge `maschinenraum.laeuft`) kommen Zahnräder, Feuer, Dampf mit Warnlampe und das Siegel. Ist alles gesagt, fährt die Kamera zu Lio zurück.

- Die Sätze werden gezählt, nicht gelesen. Ein neuer Satz im Countdown braucht ein Bild in `COUNTDOWN`.
- Läuft die Maschine zum zweiten Mal an, gilt dieselbe Folge, sie endet nur früher.
- Bei „Bewegung verringern“ bleibt die Standardansicht stehen, sie zeigt Kessel, Zahnräder und Schacht zugleich.
- `startup.test.ts` prüft Reihenfolge, freie Sicht und dass die Klappe offen ist, bevor geschnitten wird.

## Greifen und Einstecken

Der Kern nimmt einen Gegenstand sofort, Lios Hand ist erst 0,3 s später dort. `grab.ts` lässt ihn so lange liegen, gibt ihn dann in die Hand (`anchor:griff-r`) und lässt ihn schrumpfen, während sie ihn einsteckt. Die Zeiten gehören zum Clip `reach`. Was als Teil eines Raums verschwindet (Siegel im Schacht), geht nicht diesen Weg.

## Eigene Kamerafahrten (Auffaltung, Reparatur, Hochfahren, Theaterstück, Finale)

Eine Szene bekommt das Pult `desk` aus `index.ts` und nimmt sich dort einen Platz. Die der Demo liegen unter `src/features/director/`. Ein Spiel hängt eigene über `scenes` in seinem Eigencode ein ([Welches Spiel](inhalt-und-raeume.md#welches-spiel)): eine Liste von Funktionen `(ctx, desk) => SceneCamera`, sie laufen nach denen der Engine. Beispiel: die [Fahrt an den Prüfungstisch](handbuch/12-rezept.md#an-den-prüfungstisch) beim ersten Herstellen.

```ts
const claim = desk.claim("theaterstueck", 20);        // Rang: Dialog 10, Szenen 20, Zeitspiel 25, Auffaltung 30, Vergleich (V) 40
claim.cut({ position, target, fov: 32 });             // Schnitt
claim.move({ to: () => ansicht(kolben), sec: 4, via: [punkt], ease: glide }); // Fahrt, `to` darf sich bewegen
if (claim.arrived) claim.release(1.2);                // zurück zur Folgekamera, release(0) schneidet
```

- Orte sind Weltpunkte (`stage.active.frame.toWorld`). Ein Bild trägt zusätzlich `focus` (scharfer Punkt), `blur`, `exposure`, `letterbox`. `blur` 0 zeichnet keine Tiefenschärfe und kostet nichts, über 1 wird nur noch der Unschärfekreis größer.
- Der höchste Rang führt. Ein Platz ohne Bild führt nicht, man kann ihn also früh nehmen.
- Jeder Raumwechsel räumt am Anfang und am Ende alle Plätze ab. Danach ist ein alter Platz wirkungslos, und jede Szene bekommt `reset()`. Einen neuen Platz nimmt sie erst im nächsten `update`. Wer selbst auf `transit` hört, käme zu früh dran und verlöre ihn gleich wieder.
- Räume kommen und gehen, während das Spiel läuft. Was eine Szene an Netzen oder Knoten eines Raums baut, entsteht in `room(room)`, und das `dispose` des Ergebnisses nimmt es zurück, bevor der Raum geht. Spielt sie nur in einem Raum, genügt `inRoom("<raum>", (room) => …)` aus `scene.ts`. Alles andere fragt je Bild `stage.active`. Die Eröffnung gehört dem Startraum und wird mit ihm abgeräumt.
- `desk.claim(name, rang, { still: true })`: Solange dieser Platz führt, schwankt die Kamera nicht. Das braucht ein Bild, auf das etwas Gezeichnetes genau passen muss (Auffaltung, Vergleich). Mit `covers` sagt er, ob sein Bild die Folgekamera ganz verdeckt. Das braucht nur, wer mit `under()` über das alte Bild wächst.
- Das Pult sperrt keine Eingaben. Wer das braucht, nimmt `host.hold(…)` und gibt es am Ende frei.
- Zeit einer Szene ist `host.clock` (ms), die Zeit, die der Spielkern wirklich bekommen hat. Sie steht im Menü und beim Raumwechsel. Lange Bilder bekommt der Kern in Stücken von höchstens 50 ms, je Bild höchstens 10 s. Nach einer längeren Pause (Tab im Hintergrund) verfällt der Rest.
- Erreichte Marken einer Szene stehen in `stage.marks` und gelten für `signals` und `actors` als Flags `szene.<id>.<marke>`, nie im Spielstand ([Marken](vertrag/szene.md#marken)). Setzen dürfen sie nur der Abspieler und die [Zeitspiele](vertrag/zeitspiel.md#klang) (`src/features/timing/`). Jeder Wechsel stellt alle Figuren neu hin. Wer selbst eine ausblendet, setzt deshalb zuerst die Marken.
- Ob eine Fahrt frei ist, prüft ein Test: `inWall` aus `follow.ts` für Wände, `insideBox` mit `PLAN` für Möbel, siehe `director.test.ts`.
- `camera.userData.shot` nennt den Platz, der führt, sonst die nahe Ansicht. Beginnt eine Türfahrt aus einer Einstellung, schneidet sie zuerst auf die Standardansicht.

### Szenen aus `szenen.json`

`scenes/player.ts` spielt sie ab, Format: [Zwischensequenz](vertrag/szene.md). Er hat einen Platz „szene“ (Rang 20) und die Zeit `host.clock`.

| Datei in `scenes/` | Aufgabe |
|---|---|
| `turns.ts` | welche Szene im Bild ist und welche im Kern schon läuft und wartet |
| `anchors.ts` | wann Auslöser und Marken erreicht waren |
| `sceneRide.ts` | Kamera, Belichtung und Balken am Pult |
| `stills.ts` | wann bei „Bewegung verringern“ das alte Bild stehen bleibt, weil das nächste fast dasselbe zeigt |
| `track.ts`, `glide.ts`, `back.ts`, `curve.ts` | Rechnung in Metern des Raums, die Prüfung benutzt dieselbe |
| `plays/index.ts` | legt die Bausteine an und räumt sie ab. Figuren einer wartenden Szene stellt er schon während des Raumwechsels hin |
| `plays/{text,door,figure,own}.ts` | je ein Baustein. `walk.ts` rechnet den Weg einer Figur, auch für die Prüfung. Eigene Bausteine baut `own.ts` mit ihrem Raum auf, sichtbar, damit das Aufwärmen ihre Programme mitnimmt |

| Ende der Szene | Abgeräumt | Kamera |
|---|---|---|
| abgelaufen | im nächsten Bild | wartet 0,25 s auf eine nächste Szene, dann Rückfahrt |
| übersprungen | im nächsten Bild | Schnitt auf die normale Ansicht oder auf die nächste Szene, auch wenn sie mit `gleiten` anschließt. Im selben Bild steht der Raum am Ziel, außer die Szene hatte nur `"standard"` und nichts schneidet ([Regel](vertrag/szene.md#überspringen), `catchUp.ts`) |
| Raumwechsel ohne Tür | bei `threshold`, bis dahin steht das letzte Bild | führt `passage.ts` |
| Raumwechsel durch eine Tür | bei `start` | führt `transit.ts` |
| Spielende mit `back: "stay"` | nie | springt auf den Endstand und bleibt |
| Fehler, auch in ihrem Bild | sofort, Meldung in der Konsole | Schnitt, das Spiel läuft weiter |

- `claim.under()` ist das Bild, das zuletzt gezeichnet war, als der Platz genommen wurde. Eine Szene wächst darüber. Es bewegt sich weiter: die Folgekamera, eine Rückfahrt, das Nachgleiten einer Gesprächsansicht.
- `claim.goal()` ist das Bild, zu dem `release` zurückfährt. In einem offenen Gespräch ist das dessen Ansicht, nicht die Folgekamera.
- Hat ein Gespräch eine Szene, führt nur sie. Seine Ansichten `gespraech-*` gelten dann nicht, auch nicht nach einem Fehler in der Szene. Gespräche ohne Szene schneiden wie bisher.
- `claim.release(sec, bild)`: `bild` läuft unter der Rückfahrt aus. Ohne Angabe bleibt das letzte Bild stehen, aus einer Bewegung heraus ruckt das.
- `scenes/testScenes.ts` spielt eine Szene samt Raumwechsel ohne Browser (`player.test.ts`).

### Szenen aus Code, die einer Zwischensequenz folgen

`scene.ts` nimmt den Platz, solange die Sequenz läuft, und arbeitet eine Liste von Einstellungen ab. Eine Einstellung kommt dran, wenn seit der vorigen `after` Sekunden vergangen sind und `when` gilt. Am Ende fährt die Kamera zurück, beim Überspringen schneidet sie.

- `theatre.ts`, Sequenz `theaterstueck`: ins Parkett (3,6 s), 26 s langsam auf Kolben zu, beim Applaus Gegenschuss von der Rampe auf Lio und die klatschenden Stühle, zu Kolbens Antwort Schnitt nach hinten.
- `finale.ts`, Sequenz `finale`: dicht vor dem Tor, das aufgeht, langsam auf die Nacht zu. Kolbens Ankündigung von der Nacht aus: beide und der Putto. Mit Funkenpulver Schnitt hinter die beiden und mit den Raketen in die Kuppel, ohne langsam an die Wunderkerze. In den 3 s Pause zu Kolben vor dem offenen Tor, Verbeugung dort, vor Lios Jubel zurück auf das Schlussbild (`FINALE.end`). Es bleibt hinter dem Endbildschirm stehen (`stay`), auch nach dem Überspringen.
- Dazu bewegen sich in der Rotunde zwei Teile ohne Kamera: `bird.ts` führt im großen Finale den Uhrwerkvogel (`pivot:flug`, Clip in `world3d/foyer/vogel.json`) durch das Tor auf einen Kreis unter dem Kronleuchter, `lens.ts` hebt die Lupe des Puttos (`pivot:lupe`), solange Lio vor dem Brunnen steht.
- `scenes.test.ts` spielt jede Szene mit der echten Laufzeit durch: Wände, Möbel, Lio, 150° je Sekunde, Zahl der Schnitte, Überspringen. Eine neue Szene trägt man dort in `SCENES` ein.
