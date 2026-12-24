# Fehlercodes

Jede Regel meldet sich mit einem Code `<bereich>.<grund>`. Der Code bleibt gleich, auch wenn sich der Text der Meldung ändert. Such hier nach dem Code, dann weißt du, was zu tun ist.

So sieht eine Meldung aus: Datei, Stelle, Grund, Code.

```
world3d/keller/base.json › hotspots.hotspot-fass: Hotspot aus room.json ist nicht zugeordnet, erwartet { "node": "hotspot:hotspot-fass" } (room3d.hotspot-missing)
```

- **Fehler** machen `npm run check` rot. **Offen** heißt: Hier fehlt noch etwas, das später kommt. Das ist eine Warnung, mit `CHECK_STRICT=1` ein Fehler. **Hinweis** macht nie rot.
- Ein Test vergleicht diese Liste mit dem Quelltext, in beide Richtungen. Zu jedem Code unter „Prüfung“ gibt es einen Test, der ihn auslöst.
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
| `game.unknown` | Das Spiel gibt es nicht. Die Meldung nennt alle |
| `game.folder-missing` | Das Spiel hat noch keinen Ordner für seinen Inhalt |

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
| `room3d.pair-not-opposite` | Die zwei Teile eines Paars sind nicht genau gegenteilig sichtbar |
| `room3d.pair-empty` | Beide Teile eines Paars tun nichts |
| `room3d.asset-missing` | Assets sind noch nicht gebaut (offen) |
| `room3d.report-invalid` | Bericht eines Assets ist kaputt. Neu bauen mit `npm run assets` |
| `room3d.node-missing` | Knoten gibt es in keinem Asset des Raums. Offen, solange Assets fehlen |
| `room3d.node-ambiguous` | Knoten gibt es in mehreren Assets des Raums. Auch Graukästen desselben Hotspots gehören in ein Asset |
| `room3d.ref-missing` | Verweis ins Leere. Bei Licht, Effekt, Klang und Kamera offen |
| `room3d.drive-type` | Antrieb `motion` und `pose` verwechselt |
| `room3d.spin-timing` | Anlauf oder Auslauf widerspricht der `phase` |
| `room3d.gear-source` | Zahnrad hängt an etwas, das sich nicht dreht |
| `room3d.gear-cycle` | Zahnräder treiben sich im Kreis an |
| `room3d.clip-missing` | Den Clip hat das Asset oder die Figur nicht |
| `room3d.clip-mode` | Derselbe Clip läuft an zwei Stellen verschieden |
| `room3d.actor-unknown` | Figur steht nicht in `room.json` |
| `room3d.door-missing` | Ausgang ohne Tür, obwohl der Raum dahinter eine hierher hat |
| `room3d.door-unknown` | Tür ohne Ausgang |
| `room3d.door-single` | Nur einer der beiden Räume nennt die Tür |
| `room3d.door-mismatch` | `leaf` oder `open` sind in beiden Räumen verschieden |
| `room3d.door-offset` | Die Tür steht aus beiden Räumen gesehen nicht an derselben Stelle |
| `room3d.passage-missing` | Raumwechsel ohne Tür und ohne Eintrag unter `passages` |
| `room3d.passage-unknown` | Eintrag unter `passages` nennt keinen anderen Raum |
| `room3d.open-wall` | Wand eines offenen Raums liegt nicht auf einer Kante des Umrisses |
| `room3d.annex-area` | Fläche des Anbaus überlappt den Raum oder einen anderen Anbau |
| `room3d.annex-opening` | Öffnung liegt nicht auf Wand und Anbau, oder ihre Höhe passt nicht |
| `room3d.annex-camera` | Kamera des Anbaus fehlt oder steht außerhalb |

## Prüfung: Figur

Schritt `figuren`, Regeln in [figur.md](figur.md#gelieferte-figuren). Diese Codes gelten für gelieferte Figuren.

| Code | Bedeutung |
|---|---|
| `figure.look-unknown` | Unbekannte Datei in `world3d/figurenlook/` |
| `figure.anchor-missing`, `figure.meshes` | Einer der vier Anker fehlt, oder es sind mehr als 20 Netze |
| `figure.cloth` | Bein, Arm oder Zopf liegt zu tief auf der falschen Seite des Stoffs. Warnung, wenn `anpassung.json` es hinnimmt |
| `figure.clip-missing`, `figure.clip-length`, `figure.clip-twice` | Der GLB fehlt `idle`, `walk`, `talk` oder ein Clip aus dem Steckbrief, er dauert anders als dort (Warnung), oder er steht in `animations.json` und zugleich unter `clips` in den Angaben (gilt für alle Figuren) |
| `figure.cloth-accept`, `figure.cloth-rule` | `anpassung.json` nimmt beim Stoff mehr als 2,5 cm hin, oder für eine Schwungkette fehlt die Regel in `tools/check/clothRules.json` |
| `figure.prop-sink` | Ein Teil, meist eine Requisite, steckt über 1 cm im Boden (Warnung) |

## Prüfung: Licht

Schritte `room3d` und `licht`, Regeln in [licht.md](licht.md).

| Code | Bedeutung |
|---|---|
| `light.look-missing` | Der Raum hat eine `lights.json` oder Lampen, aber kein `look` |
| `light.position-missing` | Lampe ohne Ort |
| `light.dim-unknown` | `look.dim` nennt eine Lampe, die es nicht gibt |
| `light.with-unknown` | `with` nennt keine passende Lampe |
| `light.seat-unknown` | `seat` nennt keine passende Lampe |
| `light.slots-full` | Mehr Lampen in Echtzeit, als es Plätze gibt |
| `light.shadow-unseated` | Lampe mit `shadow`, die gar nicht in Echtzeit rechnet |
| `light.missing` | Gebackene Lichtdatei fehlt |
| `light.stale` | Gebackenes Licht passt nicht mehr zum Raum |
| `light.draft` | Gebackenes Licht ist nur ein Entwurf |
| `light.large` | Lichtdatei über 10 MB (Hinweis) |

## Prüfung: Effekte

Schritt `room3d`, Regeln in [effekte.md](effekte.md).

| Code | Bedeutung |
|---|---|
| `effects.file-unknown` | Unbekannte Datei in `world3d/effekte/` |
| `room3d.effects-only` | Eintrag gehört nicht in `effekte.json` |
| `mood.unknown` | Stimmung gibt es nicht |
| `change.look-unknown` | Stoff der Verwandlung gibt es nicht |
| `change.node-missing` | Was sich verwandeln soll, gibt es nicht |
| `change.origin-missing` | Startpunkt der Verwandlung gibt es nicht |
| `liquid.node-missing` | Knoten der Flüssigkeit gibt es nicht |
| `liquid.second-missing` | Mischen ohne zweite Farbe |

## Beim Bauen und Backen

| Codes | Bedeutung |
|---|---|
| `gear.spec`, `gear.bore`, `gear.hub`, `gear.helix`, `gear.face`, `gear.axes`, `gear.undercut`, `gear.pointed`, `gear.mismatch`, `gear.interference`, `gear.contact` | Diese Zahnräder kann es so nicht geben. Der Text nennt den Ausweg |
| `belt.overlap` | Zwei Riemenscheiben berühren sich |
| `figure.source-missing`, `figure.source-invalid`, `figure.source-changed` | Datei einer gelieferten Figur fehlt, liegt in der ZIP-Datei zweimal, passt nicht zum Schema oder nicht zur Summe in `HERKUNFT.md` |
| `figure.own-asset` | Unter dieser `id` gibt es schon ein eigenes Asset. `npm run figur` überschreibt es nicht |
| `figure.role-unknown`, `figure.part-twice`, `figure.skin-mismatch` | Material ohne Angaben oder Farbe, ein Material an zwei Netzen, oder Gelenke passen nicht |
| `figure.override-unused`, `figure.prop-lift` | `anpassung.json` nennt etwas, das es nicht gibt oder das nichts bewirkt, oder eine Requisite lässt sich nicht so weit anheben |
| `figure.gait-walk`, `figure.gait-sole`, `figure.gait-reach`, `figure.gait-slip` | `walk` ohne `extras.stride`, Fuß ohne Sohle oder zu weit weg, oder der Fuß rutscht, und keine Korrektur gelang (Warnung) |
| `figure.hand-busy` | In der Greifhand steckt eine Requisite (Warnung) |
| `bake.room-unknown`, `bake.asset-missing`, `bake.lamp-in-wall`, `bake.scene-empty`, `bake.albedo-missing` | Der Raum lässt sich so nicht backen: Raum, Asset oder Farbmessung fehlt, oder eine Lampe steckt in einer Wand |
| `bake.changed`, `bake.stuck` | Während des Backens hat sich etwas geändert, oder ein Schritt steht. Die alte Datei bleibt |

## Im Spiel

Diese Codes stehen in der Konsole des Browsers. Meist läuft das Spiel mit einem Ersatz weiter.

| Codes | Bedeutung |
|---|---|
| `asset.load-failed`, `asset.unknown` | Asset lädt nicht (der Graukasten bleibt stehen) oder hat keinen Graukasten |
| `stage.room-missing`, `stage.door-missing`, `stage.hotspot-missing`, `stage.rooms-overlap`, `transit.door-missing` | Raum, Tür oder Klickkörper fehlt, oder zwei Räume lägen übereinander |
| `figure.unknown`, `figure.dark-unknown`, `actors.player-unknown` | Figur ohne GLB, Angaben und grauen Körper, oder mit unbekanntem dunklem Material, oder nicht spielbar |
| `light.load-failed`, `light.file-broken`, `light.unbaked-room`, `bake.stale`, `bake.layer-unknown` | Lichtdatei fehlt, ist kaputt oder passt nicht zu einem Asset |
| `light.node-missing`, `light.room-missing`, `light.main-missing`, `light.sun-missing`, `light.slots-short` | Knoten einer Lampe, Figurenlicht oder Hauptlicht fehlt, oder Lampen fielen weg |
| `effects.unknown`, `effects.node-missing`, `flash.order` | Effekt oder sein Knoten fehlt, oder Blitze sind vertauscht |
| `liquid.mesh-unclear`, `liquid.not-round`, `liquid.not-glowing`, `change.stays` | Netz oder Material passt nicht zu Flüssigkeit oder Verwandlung |
| `sound.block-missing`, `sound.render-failed`, `physics.worker` | Klang oder Physik startet nicht |
| `items.empty`, `items.draw-failed` | Bild eines Gegenstands lässt sich nicht zeichnen |
| `gfx.filter-changed`, `gfx.filter-failed`, `gfx.switch-failed`, `shadow.cache-off`, `ui.warm-up-failed` | Teil der Grafik schaltet nicht um oder fällt aus |
| `app.root-missing`, `title.opening-failed`, `feature.invalid` | Teil der Seite startet nicht |

## Nur in der Demo

| Codes | Bedeutung |
|---|---|
| `grundriss.missing`, `grundriss.unknown`, `grundriss.sequence-mismatch` | Grundriss und Inhalt der Demo passen nicht zusammen |
| `overlay.alt-mismatch`, `overlay.file-exists`, `overlay.file-missing`, `overlay.hotspot-exists`, `overlay.not-a-list`, `overlay.path-missing` | Eine Abweichung vom Original der Demo passt nicht |
| `variant.alt-mismatch`, `variant.file-missing` | Eine Fassung mit anderer Spielfigur passt nicht |
| `vita.source-changed`, `vita.part-unknown`, `vita.part-twice`, `vita.skin-mismatch`, `vita.hidden-stale`, `vita.reduce-error`, `vita.stage-bone`, `vita.stage-reach` | Vita lässt sich nicht aus ihrer Quelle bauen |
| `unfold.part-missing`, `unfold.figure-missing`, `unfold.figure-empty`, `compare.room-missing`, `compare.failed`, `physics.spender-clips` | Auffaltung, Vergleich mit der Zeichnung oder Spender haben ihre Teile nicht |

## Kommt noch

Diese Codes gibt es noch nicht. Der Test meldet, wenn einer im Quelltext auftaucht: Dann zieht er in seinen Abschnitt oben um.

| Codes | Regel |
|---|---|
| `room3d.path-blocked`, `room3d.target-hidden` | [Raum](raum.md#kommt-noch) |
| `prop3d.asset-missing`, `prop3d.not-a-prop`, `prop3d.interactive` | [Requisite](requisite.md) |
| `item3d.asset-missing` | [Gegenstand](gegenstand.md#kommt-noch) |
| `camera.dialog-missing`, `camera.blocked`, `camera.axis` | [Kamera](kamera.md#kommt-noch) |
| `scene.unknown`, `scene.camera-missing`, `scene.mark-missing`, `scene.speaker-missing` | [Zwischensequenz](szene.md#kommt-noch) |
| `light.off-target` | [Licht](licht.md#kommt-noch) |
