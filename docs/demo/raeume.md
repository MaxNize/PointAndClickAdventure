# Demo-Räume: Übersicht und Regeln

Stand: Galerie, Werkstatt, Bühne und Maschinenraum sind fertig, das Foyer wird gerade ausgebaut. Diese Datei hält fest, was für alle Räume des Demo-Pakets „Das Kabinett der Kunststücke“ gilt, welche Flags es gibt und wo die Daten jedes Raums stehen. Einstieg in die Demo: [README](README.md). Formate: [Asset-Vertrag: Raum](../architektur/asset-vertrag/raum.md), Stil: [Artstyle](../creative/guides/artstyle.md).

## Wo die Daten eines Raums stehen

Je Raum gibt es genau eine Datei, die Grafik und Raumdaten zusammen beschreibt: die Raumvorlage des Briefings. Ihr technischer Block nennt Ebenen, Boxen, Löcher, Teile und den Hotspot-Block. Ihr Abschnitt „Raumdaten“ nennt Hotspots mit `walkTo` und Logik, Teile mit Bedingung und Animation, Platzierungen und `onEnter`. Ändert sich eine `room.json` oder `room.svg`, wird nur diese Datei nachgezogen.

| Raum | Name | zeigt | Raumvorlage | Inhalt |
|---|---|---|---|---|
| `foyer` | Die Rotunde | Verteiler, Ausgänge, Intro, Finale | [briefing-raum-foyer.md](briefing-raum-foyer.md), Lage [unten](#foyer-die-rotunde) | [room.json](../../demo/rooms/foyer/room.json) |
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
| `foyer.tor-offen` | Sequenz `finale` | noch nicht (Foyer im Ausbau) |
| `galerie.besucht`, `werkstatt.besucht`, `buehne.besucht`, `maschinenraum.besucht` | `onEnter` des Raums | `onEnter` des Raums |
| `item.galerie.siegel.taken` | die Engine beim Nehmen des Siegels | Kolben in der Galerie |
| `hubert.in-werkstatt` | Sequenz `hubert-rundgang` | `visibleIf` Hubert (Galerie, Werkstatt) und Ölkanne, `onEnter` Werkstatt |
| `werkstatt.presse-repariert` | Siegelpresse `useItem.zahnrad-geoelt` | Werkstatt, Dialog `hubert-werkstatt` |
| `siegel.werkstatt` | Siegelpresse | noch nicht (Siegeltafel im Foyer) |
| `hubert.erlaubnis` | Hubert `give.oelkanne` | `exit.if` der Maschinenraum-Tür im Foyer, Werkstatt, Dialog `hubert-werkstatt` |
| `buehne.vorhang-offen`, `buehne.scheinwerfer-an` | Bühne (Schalter), Sequenz `theaterstueck` | Bühne, Sequenz `theaterstueck` |
| `buehne.stueck-gesehen` | Sequenz `theaterstueck` | Dialog `kolben-buehne` |
| `buehne.dialog-erklaert`, `siegel.buehne` | Dialog `kolben-buehne` | Dialog `kolben-buehne` |
| `maschinenraum.hebel-a`, `-b`, `-c`, `maschinenraum.laeuft`, `maschinenraum.gelaufen`, `siegel.maschinenraum` | Maschinenraum | Maschinenraum |

Die Siegeltafel und das Tor im Foyer lesen nach dem Ausbau die vier Siegel-Flags `item.galerie.siegel.taken`, `siegel.werkstatt`, `siegel.buehne`, `siegel.maschinenraum`.

## foyer „Die Rotunde“

> **Wird nach Fertigstellung des Foyers abgeglichen.** Dieser Abschnitt ist noch der Stand des Gerüsts. Status in den Tabellen: **da** = im Gerüst angelegt, **geplant** = Lage festgelegt, legt der Foyer-Ausbau an.

[room.json](../../demo/rooms/foyer/room.json), [room.svg](../../demo/rooms/foyer/room.svg). Tiefe: far `y 740, scale 0.62`, near `y 1060, scale 1.0`. Lichtquelle: Wandverlauf hinter dem Tor.

| Ebene | Basislinie | Inhalt |
|---|---|---|
| `layer-mid-saeule-links` | 820 | Säule x 444–560, y 122–828 |
| `layer-mid-saeule-rechts` | 820 | Säule x 1360–1480, y 122–828 |
| `layer-mid-brunnen` | 900 | Becken x 780–1140, y 848–934, Mittelsäule mit Figur x 890–1030, y 620–860 |
| `layer-foreground` | – | Geländerenden x 0–124 und 1796–1920, y 852–1080 |

- Fläche `outer`: `[[140,740],[1780,740],[1880,1060],[40,1060]]`
- Loch Brunnen: `[[820,840],[1100,840],[1140,930],[780,930]]`
- Loch Säule links: `[[450,795],[550,795],[556,830],[444,830]]`, Loch Säule rechts: `[[1370,795],[1470,795],[1476,830],[1364,830]]`
- Spawns: `start` (960,1000) back, `von-galerie` (300,805), `von-werkstatt` (670,805), `von-buehne` (1250,805), `von-maschinenraum` (1630,805), alle front

| Hotspot | Box | `walkTo`, Blick | Status |
|---|---|---|---|
| `hotspot-tuer-galerie` | x 206–374, y 478–742 | (290,775) back | da, `exit` galerie / `von-foyer` |
| `hotspot-tuer-werkstatt` | x 586–754, y 478–742 | (670,775) back | da, `exit` werkstatt / `von-foyer` |
| `hotspot-tuer-buehne` | x 1166–1334, y 478–742 | (1250,775) back | da, `exit` buehne / `von-foyer` |
| `hotspot-tuer-maschinenraum` | x 1546–1714, y 478–742 | (1630,775) back | da, `exit` mit `if` `hubert.erlaubnis` |
| `hotspot-schild-foyer` | x 1478–1548, y 560–640 | (1510,780) back | da |
| `hotspot-tor` | x 800–1120, y 380–742 | (960,775) back | geplant |
| `hotspot-siegeltafel` | x 866–1054, y 236–306 | (880,780) back | geplant |
| `hotspot-brunnen` | x 780–1140, y 620–934 | (960,975) back | geplant |

| Teil | Lage | Sichtbarkeit / Animation |
|---|---|---|
| `siegel-galerie`, `siegel-werkstatt`, `siegel-buehne`, `siegel-maschinenraum` | Mulden r 18 in der Siegeltafel bei (896,271), (939,271), (982,271), (1025,271) | jeweiliges Siegel-Flag |
| `tor-zu`, `tor-offen` | Torflügel x 828–1092, y 408–742 | `not foyer.tor-offen` / `foyer.tor-offen` |
| `kronleuchter` | x 860–1060, y 20–170 | `rotate`, `origin` (960,0) |
| `wasser` | Strahl x 900–1020, y 700–872 | `scaleY`, `origin` (960,872) |
| `staub-1`, `staub-2` | Lichtbahnen x 600–880 und 1040–1320, y 120–700 | `opacity`, `delay` 0 und 1.3 |
| `flamme-links`, `flamme-rechts` | über den Wandhaltern, Flammenfuß (781,440) und (1139,440) | `scaleX`/`scaleY`, `origin` am Flammenfuß |
| `feuerwerk-1` bis `feuerwerk-4` | Mitten (640,300), (1280,300), (820,140), (1100,140), je r 90 | `scale` + `opacity`, `origin` = Mitte |

Platzierung: `kolben` (1170,780) left, `walkTo` (1080,800). Intro-Ziel Kolben (1090,975) Blick left. Finale: Kolben `walkTo` `hotspot-tor` (960,775).
