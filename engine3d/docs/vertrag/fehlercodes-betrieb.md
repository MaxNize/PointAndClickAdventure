# Fehlercodes beim Bauen und im Spiel

Was beim Bauen, beim Backen oder erst im Browser auffällt, dazu die Prüfung zum Auflösen. Die übrigen Codes der Prüfung `npm run check` und wie man eine Meldung liest, stehen in [fehlercodes.md](fehlercodes.md).

## Beim Bauen und Backen

| Codes | Bedeutung |
|---|---|
| `gear.spec`, `gear.bore`, `gear.hub`, `gear.helix`, `gear.face`, `gear.axes`, `gear.undercut`, `gear.pointed`, `gear.mismatch`, `gear.interference`, `gear.contact` | Diese Zahnräder kann es so nicht geben. Der Text nennt den Ausweg |
| `belt.overlap` | Zwei Riemenscheiben berühren sich |
| `figure.source-missing`, `figure.source-invalid`, `figure.source-changed` | Datei einer gelieferten Figur fehlt (auch eine feine Fassung, die das Projekt schon hat), liegt in der ZIP-Datei zweimal, passt nicht zum Schema oder nicht zur Summe in `HERKUNFT.md`, oder die GLB verweist auf andere Dateien |
| `figure.own-asset` | Unter dieser `id` gibt es schon ein eigenes Asset, oder die feine Fassung dazu ist selbst gebaut. `npm run figur` überschreibt und entfernt es nicht |
| `figure.role-missing` | In `density.ts` einer Figur im neuen Stil fehlt die [Rolle](figur.md#dreiecke-und-rolle), oder es gibt sie nicht. Steht dort noch `limit`: [Umstieg](../figuren-neuer-stil.md#umstieg-von-der-alten-vorlage) |
| `figure.role-unknown`, `figure.part-twice`, `figure.skin-mismatch` | Material ohne Angaben oder Farbe, ein Material an zwei Netzen, oder Gelenke passen nicht |
| `figure.override-unused`, `figure.prop-lift` | `anpassung.json` oder die Liste der Clips mit lächelnden Augen (`smileClips`) nennt etwas, das es nicht gibt oder das nichts bewirkt, oder eine Requisite lässt sich nicht so weit anheben |
| `figure.gait-walk`, `figure.gait-sole`, `figure.gait-reach`, `figure.gait-slip` | `walk` ohne `extras.stride`, Fuß ohne Sohle oder zu weit weg, oder der Fuß rutscht, und keine Korrektur gelang (Warnung) |
| `figure.extend-lost` | Eigene Clips und Teile einer gelieferten Figur haben etwas aus der Lieferung entfernt, getauscht oder ihm denselben Namen gegeben |
| `figure.stage-bone`, `figure.stage-reach` | Eine selbst gebaute Bewegung nennt ein Gelenk, das es nicht gibt, oder eine Hand oder ein Fuß reicht nicht bis an ihren Ort |
| `figure.hand-busy` | In der Greifhand steckt eine Requisite (Warnung) |
| `bake.room-unknown`, `bake.asset-missing`, `bake.lamp-in-wall`, `bake.scene-empty`, `bake.albedo-missing` | Der Raum lässt sich so nicht backen: Raum, Asset oder Farbmessung fehlt, oder eine Lampe steckt in einer Wand |
| `bake.changed`, `bake.stuck` | Während des Backens hat sich etwas geändert, oder ein Schritt steht. Die alte Datei bleibt |
| `menu.no-canvas` | Der Browser gibt keine Zeichenfläche für die Lichtbahnen her. Das Hauptmenü steht dann ohne Lichtbahnen (Warnung) |
| `brand.letter-missing`, `brand.stale` | Schriftzug und Menüwörter (`tools/brand`): Den Buchstaben gibt es noch nicht, oder die erzeugten Dateien passen nicht mehr zu den Buchstaben |

## Prüfung: Auflösen

Alle Regeln mit Beispiel: [aufloesung.md](aufloesung.md).

| Code | Bedeutung |
|---|---|
| `dissolve.look-unknown` | Den Stoff aus `to` gibt es in `world3d/effekte/aufloesungen.json` nicht |
| `dissolve.target-missing` | Figur, Modell oder Knoten gibt es im Raum nicht |
| `dissolve.origin-missing` | Ein Knoten oder Gelenk aus `from` fehlt |
| `dissolve.leaves-missing` | Das Modell aus `leaves` fehlt im Raum oder steht weiter als 2 cm neben der Figur |
| `dissolve.twice` | Zwei Einträge lösen dasselbe auf, oder ein Ziel liegt im anderen |
| `dissolve.still-there` | Die Figur ist ganz weg, hat aber in `room.json` einen Platz, der dann noch gelten kann |
| `dissolve.conflict` | Das Ziel blendet schon aus (`fade`) oder steht in `covers` |
| `dissolve.inherited` | Eine Schicht löst ein Modell oder einen Knoten aus einem Raum des Spiels darunter auf oder nennt es unter `leaves`. Der gebackene Schatten passte nicht dazu |

## Gerüst

`npm run neu`, Anleitung im [Handbuch](../handbuch/11-geruest.md). Bei jedem dieser Codes ist nichts angelegt.

| Code | Bedeutung |
|---|---|
| `scaffold.usage` | Art oder ID fehlt, oder ein Schalter ist unbekannt oder passt nicht zur Art |
| `scaffold.kind-unknown` | Diese Art gibt es nicht, erlaubt sind `raum`, `figur` und `gegenstand` |
| `scaffold.id-invalid` | Die ID hat etwas anderes als Kleinbuchstaben, Ziffern und Bindestrich |
| `scaffold.exists` | Ordner oder Datei gibt es schon, auch in einem anderen Spiel. Das Gerüst überschreibt nichts |
| `scaffold.size-invalid` | `--groesse` fehlt, ist kein Maß oder liegt außerhalb der Grenzen |
| `scaffold.room-unknown` | Den Raum hinter `--tuer` oder `--raum` gibt es in diesem Spiel nicht |
| `scaffold.no-wall` | Im Nachbarraum ist keine Wand frei, hinter der der neue Raum Platz hat |
| `scaffold.no-place` | Im Raum ist kein Platz für Figur oder Gegenstand frei |
| `scaffold.template-missing` | Die unbekannte Person fehlt, aus ihr entsteht jede neue Figur |

## Eigene Lieferung im Figurenraum

Der Figurenraum zeigt zu jedem Code einen Satz für Creative (`src/figurenraum/lieferungTexte.ts`), auch zu denen mit `figure.`.

| Codes | Bedeutung |
|---|---|
| `delivery.name-mismatch` | Ordner oder ZIP-Datei heißt anders als die Figur im Steckbrief (Warnung) |
| `delivery.unreadable`, `delivery.rule` | Das Modell lässt sich nicht lesen, oder es verletzt eine Figurenregel, die noch keinen eigenen Code hat |
| `delivery.path-forbidden`, `delivery.too-large`, `delivery.origin-forbidden`, `delivery.request-invalid` | Der Server nimmt die Lieferung nicht an: Pfad führt aus der ZIP-Datei heraus, zu groß oder über 60 Figuren, Anfrage von einer fremden Seite oder unvollständig |
| `delivery.busy`, `delivery.check-failed`, `delivery.server-gone`, `delivery.gone` | Es läuft noch eine Prüfung, sie brach ab, der Server antwortet nicht, oder die Lieferung ist schon weggeräumt |
| `figurenraum.no-figures`, `figurenraum.room-unknown`, `figurenraum.load-failed` | Keine Figur ist gebaut, den Raum aus der Adresse gibt es nicht, oder eine Figur lädt nicht und fehlt in der Auswahl |

## Im Spiel

Diese Codes stehen in der Konsole des Browsers. Meist läuft das Spiel mit einem Ersatz weiter.

| Codes | Bedeutung |
|---|---|
| `asset.load-failed`, `asset.unknown` | Asset lädt nicht (der Graukasten bleibt stehen, für die feine Fassung einer Figur steht die normale da) oder hat keinen Graukasten |
| `stage.room-missing`, `stage.door-missing`, `stage.hotspot-missing`, `stage.rooms-overlap`, `transit.door-missing` | Raum, Tür oder Klickkörper fehlt, oder zwei Räume lägen übereinander |
| `stage.room-twice`, `stage.room-in-use`, `stage.seat-missing`, `seats.taken`, `seats.empty` | Ein Raum kommt oder geht zur falschen Zeit: Er steht schon, ist noch zu sehen, oder sein Platz ist vergeben oder leer. Reihenfolge siehe `src/world/roomExit.ts` |
| `stage.build-failed`, `stage.degraded`, `stage.failed` | Ein Raum kommt nicht, wie er soll. `build-failed`: Der Aufbau warf, es folgt ein zweiter Versuch, danach stehen Graukästen. `degraded`: Dateien fehlen, das Spiel holt sie später nach. `failed`: Auch die Graukästen scheitern, der Raum lässt sich nicht betreten |
| `stand.unreadable`, `stand.newer`, `stand.older`, `stand.other-game`, `stand.room-gone` | Der [Spielstand](spielstand.md) lässt sich nicht laden: beschädigt, aus einer neueren Fassung, aus einer zu alten, von einem anderen Spiel, oder den Raum gibt es nicht mehr. Der Titel sagt es und bietet ein neues Spiel an, der Stand bleibt liegen. War er ausgewählt, geht es mit dem automatischen weiter, falls es einen gibt |
| `stand.empty` | Auf dem ausgewählten Platz liegt kein [Spielstand](spielstand.md). Es geht mit dem automatischen weiter, falls es einen gibt, sonst bietet der Titel ein neues Spiel an |
| `state.unknown` | Die Szene in `?szene=` gibt es nicht, nur im Entwicklungsserver. Die Konsole nennt alle ([Hilfen für Tester](../handbuch/02-spielen-und-pruefen.md#hilfen-für-tester)) |
| `stand.chapter-start` | Aus dem Endstand eines Kapitels lässt sich das nächste nicht beginnen. Die Seite lädt nicht neu, eine Karte nennt den Grund, alle Stände bleiben ([Kapitelwechsel](kapitelwechsel.md)) |
| `stand.changed` | Der Spielstand ist älter als der Inhalt und kommt angepasst ins Spiel. Die Meldung nennt, was fehlt |
| `save.busy` | Speichern auf einem [Platz](spielstand.md#pausenmenü-und-plätze) geht nur in Ruhe. Das Menü nennt den Grund, der Platz bleibt, wie er war |
| `stand.storage` | Der Speicher des Browsers ist gesperrt oder voll. Das Spiel läuft weiter, sichert aber nicht. Am Ende eines Kapitels geht es erst weiter, wenn das Sichern klappt ([Kapitelwechsel](kapitelwechsel.md)) |
| `render.device-lost` | Der Browser hat die Grafikkarte verloren, etwa nach einem Neustart des Treibers oder dem Ruhezustand. Bild und Ton halten an, ein Fenster bietet „Neu laden“ an. Danach geht es beim letzten Spielstand weiter, ohne Stand von vorn ([Ablauf](../spiel.md)) |
| `figure.joint-missing` | Angaben mit `mirrorDelay`, aber der GLB fehlt das Gelenk `spine` |
| `figure.unknown`, `figure.dark-unknown`, `actors.player-unknown`, `actors.room-twice` | Figur ohne GLB, Angaben und grauen Körper, oder mit unbekanntem dunklem Material, oder nicht spielbar, oder ihr Raum steht schon |
| `light.load-failed`, `light.file-broken`, `light.file-used`, `light.unbaked-room`, `bake.stale`, `bake.layer-unknown` | Lichtdatei fehlt, ist kaputt, für einen zweiten Besuch nicht neu geladen oder passt nicht zu einem Asset |
| `bake.layers-full` | Der Raum hat mehr als 32 Lichtschichten. Schalter zusammenlegen |
| `render.calm-off`, `render.calm-drift` | `calm-off`: Eine neue Fassung von three hat ihr Inneres geändert, ruhende Netze rechnen wieder in jedem Bild. `calm-drift`: Nur mit `ruhe=pruefen`, ein ruhendes Netz hätte einen alten Wert behalten ([Hauptpass](../hauptpass.md#ruhende-netze)) |
| `render.keep-off`, `render.drop-off` | Eine neue Fassung von three hat ihr Inneres geändert, sonst läuft alles. `keep-off`: Räume stocken beim Wiederkommen (`src/render/keepPrograms.ts`). `drop-off`: Gegangene Räume bleiben im Speicher (`src/render/dropLists.ts`) |
| `light.node-missing`, `light.main-missing`, `light.sun-missing`, `light.slots-short` | Knoten einer Lampe oder Hauptlicht fehlt, oder Lampen fielen weg |
| `light.glass-missing` | Der Knoten aus `glass` oder sein Bild der Scheibe fehlt, das Licht bleibt ungefärbt |
| `gpu.shader-broken` | Nur in Tests auf der nachgebauten Grafikkarte: Der Shader eines Materials lässt sich nicht bauen. Im Browser zeichnet three dann still ein leeres Material |
| `effects.unknown`, `effects.node-missing` | Effekt oder sein Knoten fehlt |
| `liquid.mesh-unclear`, `liquid.not-round`, `liquid.not-glowing`, `change.stays` | Netz oder Material passt nicht zu Flüssigkeit oder Verwandlung |
| `sound.block-missing`, `sound.render-failed`, `physics.worker` | Klang oder Physik startet nicht |
| `book.stage-failed`, `book.model-failed`, `book.paper-failed` | Das 3D-Rezeptbuch baut sich nicht auf (die gezeichnete Doppelseite bleibt), das Modell eines Ergebnisses lädt nicht (der gezeichnete Kolben bleibt) oder ein Papier lädt nicht (es bleibt glatt) |
| `items.empty`, `items.draw-failed` | Bild eines Gegenstands lässt sich nicht laden, vorbereiten oder zeichnen, in seinem Fach bleibt die Zeichnung oder der Messingring |
| `gfx.filter-changed`, `gfx.filter-failed`, `gfx.switch-failed`, `shadow.cache-off`, `ui.warm-up-failed`, `warmup.failed` | Teil der Grafik schaltet nicht um, fällt aus oder ließ sich nicht vorbereiten und stockt beim ersten Zeigen |
| `app.root-missing`, `title.opening-failed`, `feature.invalid` | Teil der Seite startet nicht |
| `feature.room-failed`, `feature.leave-failed`, `feature.room-twice` | Ein Paket scheitert an einem Raum: Beim Start bricht das Spiel ab, später läuft der Raum ohne das Paket. Oder es gibt ihn nicht sauber her, dann hält es ihn vielleicht im Speicher fest. Oder derselbe Raum ist zweimal angemeldet (`src/world/runFeatures.ts`) |

## Nur in der Demo

| Codes | Bedeutung |
|---|---|
| `grundriss.missing`, `grundriss.unknown`, `grundriss.sequence-mismatch` | Grundriss und Inhalt der Demo passen nicht zusammen |
| `overlay.alt-mismatch`, `overlay.file-exists`, `overlay.file-missing`, `overlay.hotspot-exists`, `overlay.not-a-list`, `overlay.path-missing` | Eine Abweichung vom Original der Demo passt nicht |
| `variant.alt-mismatch`, `variant.file-missing` | Eine Fassung mit anderer Spielfigur passt nicht |
| `vita.source-changed`, `vita.part-unknown`, `vita.part-twice`, `vita.skin-mismatch`, `vita.hidden-stale`, `vita.reduce-error` | Vita lässt sich nicht aus ihrer Quelle bauen |
| `unfold.part-missing`, `unfold.figure-missing`, `unfold.figure-empty`, `compare.room-missing`, `compare.failed`, `physics.spender-clips` | Auffaltung, Vergleich mit der Zeichnung oder Spender haben ihre Teile nicht |

## Bilder einer Figur

`npm run figurenvorschau`, jede Meldung nennt den nächsten Schritt. `npm run figurenbilder` nutzt davon nur `shots.view-unknown` und `shots.look-unknown`.

| Code | Bedeutung |
|---|---|
| `shots.figure-unknown`, `shots.not-built` | Die Figur gibt es nicht, oder ihr Modell ist nicht gebaut |
| `shots.view-unknown`, `shots.mesh-unknown` | Ansicht oder Netz gibt es nicht. Die Meldung nennt alle |
| `shots.look-unknown` | Das Aussehen hinter `--aussehen` gibt es nicht. Die Meldung nennt alle |
| `shots.exists` | Das Bild gibt es schon, Bilder werden nie überschrieben |
| `fabric.unknown` | Ein Netz nennt in `extras.stoff` eine Familie, die nicht in `stoffe.json` steht. Die Meldung nennt alle. Prüfschritt `figuren` und Laden im Spiel, nicht die Vorschau |
