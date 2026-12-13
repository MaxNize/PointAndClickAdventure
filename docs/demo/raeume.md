# Demo-Räume: Übersicht und Regeln

Stand: Alle fünf Räume sind fertig. Diese Datei hält fest, was für alle Räume des Demo-Pakets „Das Kabinett der Kunststücke“ gilt, welche Flags es gibt und wo die Daten jedes Raums stehen. Einstieg in die Demo: [README](README.md). Formate: [Asset-Vertrag: Raum](../architektur/asset-vertrag/raum.md), Stil: [Artstyle](../creative/guides/artstyle.md).

## Wo die Daten eines Raums stehen

Je Raum gibt es genau eine Datei, die Grafik und Raumdaten zusammen beschreibt: die Raumvorlage des Briefings. Ihr technischer Block nennt Ebenen, Boxen, Löcher, Teile und den Hotspot-Block. Ihr Abschnitt „Raumdaten“ nennt Hotspots mit `walkTo` und Logik, Teile mit Bedingung und Animation, Platzierungen und `onEnter`. Ändert sich eine `room.json` oder `room.svg`, wird nur diese Datei nachgezogen.

| Raum | Name | zeigt | Raumvorlage | Inhalt |
|---|---|---|---|---|
| `foyer` | Die Rotunde | Verteiler, Ausgänge, Intro, Finale | [briefing-raum-foyer.md](briefing-raum-foyer.md#raumdaten) | [room.json](../../demo/rooms/foyer/room.json) |
| `galerie` | Saal der Tiefe | Laufen, Wegsuche, Tiefe, Zeichenreihenfolge | [briefing-raum-galerie.md](briefing-raum-galerie.md#raumdaten) | [room.json](../../demo/rooms/galerie/room.json) |
| `werkstatt` | Werkstatt der Dinge | Gegenstände, Inventar, Anwenden, Geben, Kombinieren | [briefing-raum-werkstatt.md](briefing-raum-werkstatt.md#raumdaten) | [room.json](../../demo/rooms/werkstatt/room.json) |
| `buehne` | Bühne der Erzählung | Dialog, Zwischensequenz, Sprechtext, Figurenanimation | [briefing-raum-buehne.md](briefing-raum-buehne.md#raumdaten) | [room.json](../../demo/rooms/buehne/room.json) |
| `maschinenraum` | Maschinenraum der Logik | Flags, Bedingungen, `if`/`else`, `wait`, Raumteile | [briefing-raum-maschinenraum.md](briefing-raum-maschinenraum.md#raumdaten) | [room.json](../../demo/rooms/maschinenraum/room.json) |

## Regeln für alle Räume

- Koordinaten in Raumeinheiten, viewBox `0 0 1920 1080`. Boxen als `x von–bis, y von–bis`, Punkte als `(x,y)`.
- Nach einem SVG-Tausch dürfen sich nur `walkable`, `walkTo`, `spawns`, `origin`, Basislinien und Platzierungen ändern. IDs, Teilnamen und Flags bleiben.
- Jeder Spawn, jedes `walkTo` und jede Figurenposition liegt in der Fläche, außerhalb der Löcher und mindestens 10 Einheiten vom Rand. Jeder ist vom Eintritts-Spawn aus erreichbar (geprüft mit `findPath` der Engine).
- Was hinter einem Objekt verschwinden soll, steht in einer Mittelebene (Zeichenreihenfolge, FA-E-02). Niedrige Objekte im Hintergrund (Vitrinen) sind nicht höher gezeichnet, als ihr Loch tief ist. So überdeckt sie niemand falsch.
- Raumteile (FA-E-23) und Raumanimationen (FA-E-24) brauchen ein `data-part` im SVG und einen Eintrag in `parts` oder `animations`. Ein Teil ohne Eintrag ist ein Fehler (`room.part-unmapped`).
- Je Raumteil läuft nur die erste Animation. Braucht ein Objekt einen ruhenden und einen bewegten Zustand, sind es zwei Teile, z. B. `zahnrad-gross-steht` und `zahnrad-gross`.
- `visibleIf` an Raumteilen und Hotspots wechselt sofort. `visibleIf` an Figuren und Gegenständen gilt erst beim nächsten Betreten des Raums.
- Kolben ist in jedem Raum platziert, Figuren stehen mit `x`/`y` in der Fläche, damit Zwischensequenzen sie bewegen können.
- Jeder Raum hat `hotspot-tuer-foyer` (zurück zum Spawn `von-<raum>` im Foyer), einen Spawn `von-foyer` und ein Museumsschild `hotspot-schild-<…>`, das sein Feature in einem Satz erklärt.

## Flags

Stand der Inhalte unter `demo/`. Wer ein Flag besitzt, setzt es. Die anderen lesen nur.

| Flag | gesetzt in | gelesen in |
|---|---|---|
| `foyer.intro-gesehen` | Sequenz `intro` | `onEnter` Foyer |
| `foyer.tor-offen` | Sequenz `finale` | Foyer: Tor, Nacht, Sterne, Partyhut, `look` am Tor, `onEnter` |
| `foyer.feuerwerk-gross`, `foyer.feuerwerk-klein` | Sequenz `finale` (mit bzw. ohne Funkenpulver) | Foyer: Feuerwerksteile |
| `galerie.besucht`, `werkstatt.besucht`, `buehne.besucht`, `maschinenraum.besucht` | `onEnter` des Raums | `onEnter` des Raums |
| `item.galerie.siegel.taken` | die Engine beim Nehmen des Siegels | Kolben in der Galerie, Foyer, Dialog `kolben-foyer` |
| `hubert.in-werkstatt` | Sequenz `hubert-rundgang` | `visibleIf` Hubert (Galerie, Werkstatt) und Ölkanne, `onEnter` Werkstatt |
| `werkstatt.presse-repariert` | Siegelpresse `useItem.zahnrad-geoelt` | Werkstatt, Dialog `hubert-werkstatt` |
| `siegel.werkstatt` | Siegelpresse | Foyer, Dialog `kolben-foyer` |
| `hubert.erlaubnis` | Hubert `give.oelkanne` | `exit.if` der Maschinenraum-Tür im Foyer, Werkstatt, Dialoge `hubert-werkstatt` und `kolben-foyer` |
| `buehne.vorhang-offen`, `buehne.scheinwerfer-an` | Bühne (Schalter), Sequenz `theaterstueck` | Bühne, Sequenz `theaterstueck` |
| `buehne.stueck-gesehen` | Sequenz `theaterstueck` | Dialog `kolben-buehne` |
| `buehne.dialog-erklaert` | Dialog `kolben-buehne` | Dialog `kolben-buehne` |
| `siegel.buehne` | Dialog `kolben-buehne` | Dialog `kolben-buehne`, Foyer, Dialog `kolben-foyer` |
| `maschinenraum.hebel-a`, `-b`, `-c`, `maschinenraum.laeuft`, `maschinenraum.gelaufen` | Maschinenraum | Maschinenraum |
| `siegel.maschinenraum` | Maschinenraum | Maschinenraum, Foyer, Dialog `kolben-foyer` |

Die vier Siegel-Flags `item.galerie.siegel.taken`, `siegel.werkstatt`, `siegel.buehne` und `siegel.maschinenraum` liest das Foyer an vielen Stellen: jede Mulde der Siegeltafel ihr Flag, `tafel-glanz`, `look` an der Tafel, `open` und `use` am Tor, `onEnter` sowie die Optionen „Wo geht’s weiter?“ und „Ich habe alle vier!“ im Dialog `kolben-foyer`. Erst mit allen vier startet das Tor die Sequenz `finale`.
