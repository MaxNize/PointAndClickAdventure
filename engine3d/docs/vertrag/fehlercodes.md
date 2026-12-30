# Fehlercodes

Jede Regel meldet sich mit einem Code `<bereich>.<grund>`. Der Code bleibt gleich, auch wenn sich der Text der Meldung ändert. Such hier nach dem Code, dann weißt du, was zu tun ist.

So sieht eine Meldung aus: Datei, Stelle, Grund, Code.

```
world3d/keller/base.json › hotspots.hotspot-fass: Hotspot aus room.json ist nicht zugeordnet, erwartet { "node": "hotspot:hotspot-fass" } (room3d.hotspot-missing)
```

- **Fehler** machen `npm run check` rot. **Offen** heißt: Hier fehlt noch etwas, das später kommt. Das ist eine Warnung, mit `CHECK_STRICT=1` ein Fehler. **Hinweis** macht nie rot.
- Die Codes zu Licht und Farbwelten stehen in [fehlercodes-licht.md](fehlercodes-licht.md).
- Codes, die beim Bauen, beim Backen oder erst im Browser erscheinen, und die zum Auflösen stehen in [fehlercodes-betrieb.md](fehlercodes-betrieb.md).
- Ein Test vergleicht alle drei Listen mit dem Quelltext, in beide Richtungen. Zu jedem Code unter „Prüfung“ gibt es einen Test, der ihn auslöst.
- Die Codes `content.*`, `room.*`, `dialog.*`, `item.*`, `recipe.*` und `walkthrough.*` gehören zum Spielkern. Sie stehen in [dessen Liste](../../../docs/architektur/asset-vertrag/fehlercodes.md).
- Von den Figurenregeln haben nur die für gelieferte Figuren Codes. Die übrigen melden Text ([figur.md](figur.md)), ihre Codes kommen noch.

## Prüfung: Spiel

Schritte `inhalt` und `room3d`, Regeln in [README.md](README.md#ein-ordner-je-spiel). Der Schritt `inhalt` meldet dazu die Codes des Spielkerns. Vor Meldungen zu einem anderen Spiel als der Demo steht sein Name, die Pfade dahinter beginnen in dessen Ordner.

| Code | Bedeutung |
|---|---|
| `game.room-duplicate` | Dieselbe Raum-ID gibt es in zwei Spielen |
| `game.figure-stale` | Eine Figur im Spiel weicht von ihrer Quelle ab. Nachziehen mit `npm run spiel:figuren -- <spiel>` |
| `game.figure-unknown` | Zu der Figur gibt es keine oder keine vollständige Quelle zum Kopieren |
| `game.derived` | In die Demo kopiert man keine Figuren, ihr Inhalt entsteht mit `npm run content3d` |
| `game.unknown`, `game.chain-broken` | Das Spiel gibt es nicht, die Meldung nennt alle. Oder `chapters` eines durchgehenden Spiels passt nicht zu den Schichten seines letzten Kapitels ([Kapitelwechsel](kapitelwechsel.md)) |
| `game.draft` | Das Spiel ist vorläufig (`draft` in `games.mjs`) und wird nicht gebaut, nur im Entwicklungs-Server gespielt |
| `pages.base-invalid` | `BASE_PATH` ist kein Pfad einer Webadresse. In Git Bash ohne Schrägstrich am Anfang schreiben |
| `pages.files-missing`, `pages.content-invalid`, `pages.game-unsupported`, `pages.license-missing` | Die Auslieferung (`npm run auslieferung`) bricht ab: Modell oder Licht fehlt oder ist nur ein Verweis von Git LFS, der Inhalt hat Fehler, das Spiel hat eine Figurenwahl, oder eine Bibliothek bringt ihren Lizenztext nicht mit |
| `game.folder-missing` | Das Spiel hat noch keinen Ordner für seinen Inhalt |
| `game.layer-loop`, `game.layer-depth`, `layer.invalid`, `layer.file-duplicate`, `layer.part-unknown`, `layer.signal-unknown`, `layer.shape-fixed`, `layer.verbs-differ`, `game.base-light`, `room3d.extra-only`, `room3d.extra-part`, `room3d.extra-node` | Regeln der [Schicht](schicht.md) verletzt: Spiele liegen im Kreis übereinander (`layer-loop`) oder mehr als vier (`layer-depth`), `schicht.json` oder Startraum falsch, im Anfang fehlt das Flag einer Schicht darunter (`layer.invalid`), Datei oder Name doppelt, ein geerbtes Raumteil (`part-unknown`) oder Signal (`signal-unknown`) gibt es nicht, Form eines Raums oder Hotspots geändert, andere Verben, Datei zum gebackenen Licht. Oder eine [Beigabe](schicht.md#beigaben) steht außerhalb einer Schicht, hängt nicht ganz an Raumteilen der Schicht (`extra-part`) oder ändert etwas, das nicht zu ihr gehört (`extra-node`) |

## Prüfung: Asset

Schritt `assets`, Regeln in [asset.md](asset.md).

| Code | Bedeutung |
|---|---|
| `asset.build-failed` | Der Quelltext baut nicht. Der Grund steht darunter |
| `asset.unreadable` | Die Datei ist keine lesbare GLB |
| `asset.node-name` | Knotenname mit unbekanntem Präfix oder falschen Zeichen |
| `asset.node-duplicate` | Zwei Knoten heißen gleich |
| `asset.hotspot-empty` | Klickkörper ohne Form |
| `asset.hotspot-heavy` | Klickkörper mit mehr als 200 Dreiecken |
| `asset.texture` | Bildtextur in der GLB |
| `asset.camera` | Kamera in der GLB |
| `asset.light` | Lampe in der GLB |
| `asset.material-unknown` | Material steht nicht in der [Liste](material.md#alle-materialien) |
| `asset.facets` | Ein Netz aus `glas-splitter` hat weniger als 4 oder mehr als 16 ebene Flächen, ist nicht konvex, offen, in der Diagonale 0,6 m oder länger oder steht als Instanz da ([Regeln](material.md#splitter)). Auch das Spiel bricht beim Laden damit ab |
| `asset.attributes` | Punkte, Normalen, UV oder Vertexfarbe fehlen oder haben die falsche Form |
| `asset.mesh-broken` | Netz ist kaputt: keine Dreiecke, Dreiecke ohne Fläche, ungültige Zahlen |
| `asset.weights` | Gewichte am Skelett fehlen, sind mehr als vier je Punkt oder ergeben nicht 1 |
| `asset.clip-target` | Clip bewegt einen Knoten mit Präfix |
| `asset.clip-broken` | Clip ohne Spur oder mit ungültigen Zahlen |
| `asset.empty` | Nichts zu sehen |
| `asset.size` | Maße außerhalb der Toleranz |
| `asset.heavy` | Mehr Dreiecke, als das Budget nennt (Hinweis) |

## Prüfung: Raum

Schritt `room3d`, Regeln in [raum.md](raum.md).

| Code | Bedeutung |
|---|---|
| `room3d.path-invalid` | Datei liegt nicht genau in `world3d/<raum>/` |
| `room3d.json-invalid` | Kein gültiges JSON |
| `room3d.invalid` | Feld fehlt, ist unbekannt oder hat einen falschen Wert |
| `room3d.base-missing` | `base.json` fehlt oder ist ungültig |
| `room3d.id-mismatch` | `id` ist nicht der Ordnername |
| `room3d.room-unknown` | Den Raum gibt es im Spielkern nicht |
| `room3d.duplicate-key` | Derselbe Schlüssel steht zweimal |
| `room3d.hotspot-missing` | Hotspot aus `room.json` ist nicht zugeordnet |
| `room3d.hotspot-unknown` | Hotspot gibt es in `room.json` oder `base.json` nicht, auch unter `grey` |
| `room3d.grey-missing` | Hotspot hat weder einen [Graukasten](raum.md#graukästen) noch ein gebautes Modell |
| `room3d.part-missing` | Raumteile sind noch nicht zugeordnet (offen) |
| `room3d.part-unknown` | Raumteil gibt es in `room.json` nicht, auch unter `grey` |
| `room3d.pair-not-opposite`, `room3d.pair-empty` | Die zwei Teile eines Paars sind nicht genau gegenteilig sichtbar, oder beide tun nichts |
| `room3d.asset-missing` | Assets sind noch nicht gebaut (offen) |
| `room3d.report-invalid` | Bericht eines Assets ist kaputt oder nennt gemalte Fassungen nicht unter `palettes`. Neu bauen mit `npm run assets` |
| `room3d.node-missing` | Knoten gibt es in keinem Asset des Raums. Offen, solange Assets fehlen |
| `room3d.node-ambiguous` | Knoten gibt es in mehreren Assets des Raums. Auch Graukästen desselben Hotspots gehören in ein Asset |
| `room3d.ref-missing` | Verweis ins Leere. Bei Licht, Effekt, Klang und Kamera offen |
| `walk.node-missing`, `walk.kneel-missing`, `walk.path-empty` | Einem Bein im Modell fehlt ein Knoten, `kneel` fehlt am Laufwerk, oder der Weg hat keine Länge, siehe [laufwerk.md](laufwerk.md#regeln) |
| `room3d.drive-type` | Antrieb `motion` und `pose` verwechselt, oder ein Antrieb für `gauge`, das keinen braucht |
| `room3d.spin-timing` | Anlauf oder Auslauf widerspricht der `phase` |
| `room3d.gear-source`, `room3d.gear-cycle` | Zahnrad hängt an etwas, das sich nicht dreht, oder Zahnräder treiben sich im Kreis an |
| `room3d.gauge-unknown` | `read` nennt eine Waage, die es nicht gibt, oder eine unbekannte Art |
| `room3d.gauge-stops` | Ein `gauge` hat weniger als zwei Stufen, oder ihre Werte wachsen nicht |
| `room3d.flag-never` | Eine Bedingung oder eine Regel für alle Räume fragt ein Flag, das im Inhalt nichts setzt: Tippfehler, oder die Szene dazu fehlt noch (offen) |
| `room3d.clip-missing` | Den Clip hat das Asset oder die Figur nicht |
| `room3d.clip-mode` | Derselbe Clip läuft an zwei Stellen verschieden |
| `room3d.actor-unknown` | Figur steht nicht in `room.json` |
| `room3d.timing-unknown` | [Zeitspiel](zeitspiel.md) unter `timings` gibt es im Inhalt nicht |
| `room3d.timing-node` | Im Browser: Zum [Zeitspiel](zeitspiel.md) fehlt im geladenen Raum ein Netz, meist das Material unter `paddleMaterial`. Es erscheint die schlichte Ansicht |
| `room3d.timing-rounds` | Zahl der Runden, der Blasen je Runde, der Flammenstufen, eine Zutat oder die Art passt nicht zum [Zeitspiel](zeitspiel.md) |
| `room3d.timing-jerky` | Die Fahrt eines [Zeitspiels](zeitspiel.md) an seine nahe Ansicht ist in `sec` Sekunden nicht ruhig. Die Meldung nennt die kürzeste ruhige Dauer |
| `room3d.timing-act` | Ein Fehler (`act`) aus dem [Zeitspiel](zeitspiel.md) fehlt unter `acts` |
| `room3d.caption-missing` | Im Raum stehen Geräusche als Text, dieses hat einen Ort, aber keinen [Text](geraeuschtext.md) |
| `room3d.caption-place` | [Text](geraeuschtext.md) an einem Klang ohne Ort, etwa Hall, Musik oder Raumton |
| `room3d.rest-missing`, `room3d.rest-fit`, `room3d.rest-leave`, `room3d.rest-twice` | Den Ruheplatz gibt es nicht, seine Maße passen nicht, aufstehen führt neben den Weg, oder zwei Figuren sitzen zugleich darauf, siehe [ruheplatz.md](ruheplatz.md#regeln) |
| `room3d.figure-missing` | Einer Figur im Raum fehlt `assets-src/<id>/index.ts` oder `world3d/figuren/<id>.json`, und sie hat keinen Graukasten. Der Raum würde im Spiel nie fertig. [So legst du beides an](../handbuch/11-geruest.md#figur-ohne-modell) |
| `item3d.asset-missing` | Einem Gegenstand im Raum fehlt `assets-src/<id>/index.ts`, dort steht ein grauer Körper (offen), siehe [gegenstand.md](gegenstand.md#regeln) |
| `room3d.door-missing` | Ausgang ohne Tür, obwohl der Raum dahinter eine hierher hat |
| `room3d.door-unknown` | Tür ohne Ausgang |
| `room3d.door-single` | Nur einer der beiden Räume nennt die Tür |
| `room3d.door-mismatch` | `leaf` oder `open` sind in beiden Räumen verschieden |
| `room3d.door-offset` | Die Tür steht aus beiden Räumen gesehen nicht an derselben Stelle |
| `room3d.passage-missing` | Raumwechsel ohne Tür und ohne Eintrag unter `passages` |
| `room3d.passage-unknown` | Eintrag unter `passages` nennt keinen anderen Raum |
| `room3d.open-wall` | Wand eines offenen Raums liegt nicht auf einer Kante des Umrisses |
| `room3d.floor-tiles` | `floor` ohne Wirkung: Die Hülle des Raums fehlt unter `assets` oder hat kein Material `fliese` |
| `room3d.wet-area` | `floor.wet.dry.area` ragt aus dem Umriss des Raums oder ist nicht konvex |
| `room3d.annex-area` | Fläche des Anbaus überlappt den Raum oder einen anderen Anbau |
| `room3d.annex-opening` | Öffnung liegt nicht auf Wand und Anbau, oder ihre Höhe passt nicht |
| `room3d.annex-camera` | Kamera des Anbaus fehlt oder steht außerhalb |
| `room3d.near-view` | `near` steht an einer Ansicht, die es nicht haben darf |
| `room3d.near-overlap` | Zwei nahe Ansichten können zugleich gelten |
| `room3d.near-jerky` | Die Fahrt zur nahen Ansicht, zurück oder direkt zu einer anderen nahen ist in 6 s nicht ruhig möglich. Die Meldung nennt die Dauer |
| `room3d.near-target` | Ein Ziel aus `near.at` ist verdeckt, zu klein, nicht ganz im Bild oder ohne `grey`-Kasten |
| `room3d.triangles` | Im Blickfeld liegen mehr Dreiecke als [erlaubt](leistung.md#dreiecke-im-blickfeld) |

## Prüfung: Figur

Schritt `figuren`, Regeln in [figur.md](figur.md#gelieferte-figuren). Diese Codes gelten für gelieferte Figuren, `figure.soul-…` für alle. Der Schritt vermisst jede Figur aus `world3d/figuren` und jede gelieferte aus einem Kapitel wie `kapitel1/`. Von Platzhaltern eines Kapitels liest er kein Modell, ihre Angaben prüft der Schritt `inhalt`.

| Code | Bedeutung |
|---|---|
| `figure.look-unknown` | Unbekannte Datei in `world3d/figurenlook/` |
| `figure.anchor-missing`, `figure.meshes` | Einer der vier Anker fehlt, oder es sind mehr als 20 Netze |
| `figure.cloth` | Bein, Arm oder Zopf liegt zu tief auf der falschen Seite des Stoffs. Warnung, wenn `anpassung.json` es hinnimmt |
| `figure.clip-missing`, `figure.clip-length`, `figure.clip-twice` | Der GLB fehlt `idle`, `walk`, `talk` oder ein Clip aus dem Steckbrief, er dauert anders als dort (Warnung), oder er steht in `animations.json` und zugleich unter `clips` in den Angaben (gilt für alle Figuren) |
| `figure.clip-times` | Die Zeiten einer Spur steigen nicht auf, etwa 4,535 s und danach 4,0 s (Warnung, gilt für alle Figuren) |
| `figure.import-stale` | `inhalt/` oder `reach` in den Angaben passt nicht zu Quelle und `anpassung.json`, oder die Zeile der feinen Fassung fehlt. Abweichungen in `anpassung.json` eintragen, dann `npm run figur -- assets-src/<id>` |
| `figure.cloth-accept`, `figure.cloth-rule` | `anpassung.json` nimmt beim Stoff mehr als 2,5 cm hin oder etwas, wofür die Regel schon so viel erlaubt, oder für eine Schwungkette fehlt die Regel in `tools/check/clothRules.json` |
| `figure.gait-accept` | `gait.accept` nimmt mehr als 5 cm Rutschen hin |
| `figure.prop-sink` | Ein Teil, meist eine Requisite, steckt über 1 cm im Boden (Warnung) |
| `figure.part-unknown` | `density.ts` der Figur kürzt ein Teil, das es nicht gibt (die Meldung nennt alle), oder für die lächelnden Augen fehlt das Teil mit den leuchtenden Scheiben |
| `figure.color-frayed` | Nach dem Kürzen steht auf mehr als 1 % der Fläche eines Teils eine falsche Farbe, etwa eine ausgefranste Pupille. In `density.ts` der Figur mehr Dreiecke geben |
| `figure.smile-light` | Lächelnde Augen: Das Teil mit den leuchtenden Augen hat keine Punkte, die ganz am Gelenk `eye_l` oder `eye_r` hängen |
| `figure.smile-tracks` | Lächelnde Augen: Nur eines der Gelenke `smile_l` und `smile_r` ist da, oder einem Clip fehlen Spuren dafür. Das Auge bliebe dort offen (gilt für alle Figuren) |
| `figure.soul-fixed` | Mit `souls` ist `soul` oder ein leuchtendes Netz eine Farbe der Palette. Sie kann nicht [wechseln](figur.md#leuchtfarbe-nach-spielstand) |
| `figure.soul-shadowed` | Ein Eintrag in `souls` hat dieselbe Bedingung wie einer davor und gilt nie |
| `figure.triangles` | Die Figur hat mehr Dreiecke, als ihre [Rolle](figur.md#dreiecke-und-rolle) erlaubt. Im neuen Stil bricht damit schon der Bau ab, gekürzt wird dort in `density.ts`, bei Vita in `detail.ts` |
| `figure.fine-mismatch` | Die [feine Fassung](figur.md#normale-und-feine-fassung) passt nicht zur normalen, oder zu ihr gibt es keine Figur. Bei einer Lieferung meldet es schon `npm run figur` |
| `figure.fine-missing` | Es gibt nur die normale Fassung. Nur zu wissen, steht bei den Werten und beim Import und macht nie rot oder gelb |

## Prüfung: Effekte

Schritt `room3d`, Regeln in [effekte.md](effekte.md).

| Code | Bedeutung |
|---|---|
| `effects.file-unknown` | Unbekannte Datei in `world3d/effekte/` |
| `room3d.effects-only` | Eintrag gehört nicht in `effekte.json`, oder `covers` oder `snow` steht in einer anderen Datei |
| `mood.unknown` | Stimmung gibt es nicht |
| `change.look-unknown` | Stoff der Verwandlung gibt es nicht |
| `change.node-missing` | Was sich verwandeln soll, gibt es nicht |
| `change.origin-missing` | Startpunkt der Verwandlung gibt es nicht |
| `liquid.node-missing` | Knoten der Flüssigkeit gibt es nicht |
| `liquid.second-missing` | Mischen ohne zweite Farbe |

## Prüfung: Szene

Schritt `room3d`, Regeln in [szene.md](szene.md).

| Code | Bedeutung |
|---|---|
| `room3d.board-look` | Ein Eintrag unter `boards` in `szenen.json` passt nicht zum Brett, zu den Ansichten des Raums oder zu den Knoten des Modells ([Brett](brett.md)) |
| `room3d.epilog-look` | Ein Eintrag unter `epilogs` in `szenen.json` passt nicht zum Epilog, zu seinen Umrissen oder zu den Ansichten des Raums ([Schattenbild](schattenbild.md)) |
| `room3d.scenes-only` | `scenes`, `gives`, `boards`, `epilogs` oder `timings` stehen außerhalb von `szenen.json`, oder dort steht etwas, das sie nicht enthalten darf |
| `scene.unknown` | Sequenz oder Gespräch dieses Namens gibt es nicht, oder `on` passt nicht |
| `scene.nested` | Eine Sequenz oder ein Gespräch mit Szene startet etwas, das selbst eine Szene hat |
| `scene.camera-missing` | Die Ansicht gibt es im Raum nicht |
| `scene.target-missing` | Tür oder Clip gibt es nicht. Bei `asset` in `gives` offen: Das Modell ist noch nicht gebaut |
| `scene.figure-missing` | Die Figur steht nicht im Raum |
| `scene.speaker-missing` | So viele Sätze sagt die Figur in keinem Zweig |
| `scene.never` | Nichts löst die Marke aus, etwa wegen eines Tippfehlers im Flag. Offen, wenn der Ablauf wegen `walkTo` oder Auswahl nicht feststeht. Ebenso die Bedingung einer Übergabe, wenn nichts im Inhalt ihr Flag setzt oder ihren Gegenstand vergibt |
| `scene.mark-missing` | Die Marke gibt es nicht, auch hinter einem Flag `szene.<id>.<marke>` |
| `scene.block-unknown`, `scene.curve-unknown`, `scene.curve-range` | Eigener Baustein ist für den Raum nicht angemeldet, kennt die Kurve nicht, oder ein Wert liegt außerhalb |
| `scene.block-failed` | Nur im Spiel, in der Konsole: Ein eigener Baustein wirft. Beim Bau steht der Raum ohne ihn, in der Szene endet nur sie, das Spiel läuft weiter. Räumt er mit dem Raum nicht auf, gehen die übrigen trotzdem |
| `scene.jerky` | Die Kamera ist zu schnell oder zu ruckartig. Die Meldung nennt Sekunde, Wert und Grenze |
| `scene.end-jump` | Eine Figur endet mehr als 10 cm neben ihrem Platz im Spielkern, oder eine Tür steht am Ende noch offen und spränge zu |
| `scene.too-long` | Etwas ist erst nach dem Ende der Szene fertig |
| `scene.give-twice` | Der Gegenstand einer Übergabe steht auch unter `assets` |
| `scene.give-far` | Geber und Nehmer stehen bei der Übergabe über 0,85 m auseinander, ihre Hände griffen daneben |

## Kommt noch

Diese Codes gibt es noch nicht. Der Test meldet, wenn einer im Quelltext auftaucht: Dann zieht er in seinen Abschnitt um.

| Codes | Regel |
|---|---|
| `room3d.path-blocked`, `room3d.target-hidden` | [Raum](raum.md#kommt-noch) |
| `prop3d.asset-missing`, `prop3d.not-a-prop`, `prop3d.interactive` | [Requisite](requisite.md) |
| `camera.dialog-missing`, `camera.blocked`, `camera.axis` | [Kamera](kamera.md#kommt-noch) |
| `light.off-target` | [Licht](licht.md#kommt-noch) |
