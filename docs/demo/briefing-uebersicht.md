# Briefing für Claude Design: Übersicht

> **Abgleich offen:** Die Listen in diesem Briefing stammen aus [raeume.md](raeume.md), dem Vertrag des Demo-Pakets und dem Gerüst unter `demo/`. Die Raum-Agenten ergänzen parallel Hotspots und Raumteile. Nach der Integration werden alle IDs, Teile und Boxen gegen die fertigen `room.json` abgeglichen. Erst danach geht das Briefing an Claude Design.

Dieses Briefing beschreibt die 15 SVG-Dateien des Demo-Pakets „Das Kabinett der Kunststücke“ (FA-DEV-16). Claude Design zeichnet die Grafik neu, alle JSON-Dateien bleiben unverändert. Damit der Tausch ohne Nacharbeit gelingt, gibt jede Vorlage die Gestaltung und den technischen Vertrag vor. Format und Ablauf folgen dem [Briefing für Claude Design](../architektur/claude-design-briefing.md), der Stil dem [Artstyle](../creative/guides/artstyle.md), die Regeln dem [Asset-Vertrag](../architektur/asset-vertrag/README.md).

## Teile

| Datei | Inhalt |
|---|---|
| [briefing-uebersicht.md](briefing-uebersicht.md) | Konzept, Stil-Block, Reihenfolge, Zielpfade, Rückweg |
| [briefing-raeume.md](briefing-raeume.md) | gemeinsamer Block für alle Räume, Abnahme Räume |
| [briefing-raum-foyer.md](briefing-raum-foyer.md) | foyer „Die Rotunde“ |
| [briefing-raum-galerie.md](briefing-raum-galerie.md) | galerie „Saal der Tiefe“ |
| [briefing-raum-werkstatt.md](briefing-raum-werkstatt.md) | werkstatt „Werkstatt der Dinge“ |
| [briefing-raum-buehne.md](briefing-raum-buehne.md) | buehne „Bühne der Erzählung“ |
| [briefing-raum-maschinenraum.md](briefing-raum-maschinenraum.md) | maschinenraum „Maschinenraum der Logik“ |
| [briefing-figuren.md](briefing-figuren.md) | Rig und die Figuren Lio, Kolben, Hubert |
| [briefing-gegenstaende.md](briefing-gegenstaende.md) | Siegel-Motiv, zwei Raumgrafiken, fünf Inventar-Icons |

## Die Demo in vier Sätzen

- Lio, Volontär, wird von der Kuratorin Kassandra Kolben durch ein Museum geführt.
- Die Exponate des Museums sind die Funktionen der Engine.
- Jeder Saal zeigt eine Funktion und erklärt sie auf einem Museumsschild, gern mit Bruch der vierten Wand.
- Vier Siegel öffnen das Große Tor im Foyer. Dahinter wartet das Finale mit Feuerwerk.

## Was die Grafik leisten soll

- Sofort lesbar: Was man anklicken kann, trägt eine Leuchtfarbe. Alles andere ist ruhige Silhouette.
- Jeder Saal hat eine eigene Grundstimmung im selben Stil.
- Die Grafik macht die Technik sichtbar: Tiefe in der Galerie, Zustände im Maschinenraum, eine echte Bühne für die Zwischensequenz.
- Witz steckt im Detail: Exponate, Schilder, kleine Absurditäten. Nie als Text im Bild, Schrift höchstens als angedeutete Zeilen.
- Figuren sind immer das Dunkelste im Bild. Räume bleiben heller als `#26191d`.

| Raum | Stimmung | Lichtquelle |
|---|---|---|
| foyer | festlich, erwartungsvoll, leicht verstaubt | goldenes Licht hinter dem Großen Tor |
| galerie | still, feierlich, sehr tief | Oberlicht in der Decke |
| werkstatt | gemütlich, ölig, voller Kram | Bogenfenster in der Rückwand |
| buehne | Lampenfieber, Samt und Pappe | Licht aus der Bühnenöffnung |
| maschinenraum | heiß, laut, logisch | Kesselglut und Wandschein in der Mitte |

## Block „Stil“

Jede Anfrage beginnt mit diesem Block. Er ist der [Stil-Baustein aus dem Artstyle](../creative/guides/artstyle.md#baustein-für-claude-design), ergänzt um die Zeile „Gestaltung:“.

```
Gestaltung:
Stil: Scherenschnitt im Dämmerlicht. Warmes Gegenlicht aus dem Hintergrund
(Wandverlauf #e8a16a → #9a4e44 → #42243a, Himmel #ffe2a6 → #f29a5e).
Möbel und Objekte als flächige, dunkle Silhouetten ohne schwarze Konturen,
nach Tiefe gestaffelt: hinten #4a2c33, Mitte #3a242b, vorn #2e1c22.
Oberkanten mit dünner Lichtkante #d98a62 (Breite 1.6). Figuren ganz in #140e10,
Anime-Proportionen, ohne Gesicht, erkennbar am Umriss.
Gesättigte Leuchtfarben (#ffcf6b, #7dffb0, #ff9a4f, #5ac8ff, #c77bff) nur an
spielrelevanten Gegenständen. Wenige große Formen, ruhig und gut lesbar.
```

## So übergibst du das an Claude Design

**Eine Anfrage, ein Asset, eine SVG-Datei.** Jede Anfrage besteht aus drei Blöcken, unverändert kopiert und in dieser Reihenfolge:

1. Block „Stil“ (oben).
2. Block des Assets aus seiner Datei: Gestaltung, danach „Technische Vorgaben … (verbindlich)“.
3. Gemeinsamer Block der Asset-Art: [Raum](briefing-raeume.md#block-raum-gemeinsam), [Figur](briefing-figuren.md#block-figur-gemeinsam), [Gegenstand im Raum oder Icon](briefing-gegenstaende.md#gemeinsame-blöcke).

Hänge die Gerüst-Datei vom Zielpfad an (Stand nach der Integration) und schreibe dazu: „Lageplan: Die angehängte Datei zeigt nur, wo die Objekte liegen. Gruppen, IDs, Teile und Hotspots stehen im Text. Bei Abweichung gilt der Text.“

Reihenfolge: Räume zuerst, sie legen Licht und Dunkelstufen fest. Danach die Figuren, sie müssen sich vom Raum abheben. Zuletzt die Gegenstände.

| Nr. | Asset | Vorlage | Zielpfad |
|---|---|---|---|
| 1 | Raum Foyer | [foyer](briefing-raum-foyer.md) | `demo/rooms/foyer/room.svg` |
| 2 | Raum Galerie | [galerie](briefing-raum-galerie.md) | `demo/rooms/galerie/room.svg` |
| 3 | Raum Werkstatt | [werkstatt](briefing-raum-werkstatt.md) | `demo/rooms/werkstatt/room.svg` |
| 4 | Raum Bühne | [buehne](briefing-raum-buehne.md) | `demo/rooms/buehne/room.svg` |
| 5 | Raum Maschinenraum | [maschinenraum](briefing-raum-maschinenraum.md) | `demo/rooms/maschinenraum/room.svg` |
| 6 | Figur Lio | [Figuren](briefing-figuren.md#lio) | `demo/characters/lio/character.svg` |
| 7 | Figur Kolben | [Figuren](briefing-figuren.md#kolben) | `demo/characters/kolben/character.svg` |
| 8 | Figur Hubert | [Figuren](briefing-figuren.md#hubert) | `demo/characters/hubert/character.svg` |
| 9 | Siegel im Raum | [Gegenstände](briefing-gegenstaende.md#siegel) | `demo/items/siegel/world.svg` |
| 10 | Siegel, Icon | [Gegenstände](briefing-gegenstaende.md#siegel) | `demo/items/siegel/icon.svg` |
| 11 | Ölkanne im Raum | [Gegenstände](briefing-gegenstaende.md#ölkanne) | `demo/items/oelkanne/world.svg` |
| 12 | Ölkanne, Icon | [Gegenstände](briefing-gegenstaende.md#ölkanne) | `demo/items/oelkanne/icon.svg` |
| 13 | Zahnrad, Icon | [Gegenstände](briefing-gegenstaende.md#zahnrad-und-geöltes-zahnrad) | `demo/items/zahnrad/icon.svg` |
| 14 | Geöltes Zahnrad, Icon | [Gegenstände](briefing-gegenstaende.md#zahnrad-und-geöltes-zahnrad) | `demo/items/zahnrad-geoelt/icon.svg` |
| 15 | Funkenpulver, Icon | [Gegenstände](briefing-gegenstaende.md#funkenpulver) | `demo/items/funkenpulver/icon.svg` |

## Rückweg

1. In Claude Design als einzelne SVG exportieren.
2. Datei unter dem Zielpfad ablegen. Sie ersetzt das Gerüst, sonst ändert sich nichts unter `demo/`.
3. `node tools/content/validate.mjs demo` ausführen. Erwartet: 0 Fehler.
4. Meldet der Validator Fehler, die Meldung wörtlich an Claude Design geben („Korrigiere: `room.part-unmapped` – Teil „xyz“ …“) und neu exportieren.
5. Spiel starten: PowerShell `$env:CONTENT_DIR="demo"; npm run dev`, Bash `CONTENT_DIR=demo npx vite`.
6. Im Entwicklungsmodus Hotspots einblenden (FA-DEV-05) und die Abnahme-Checkliste der Vorlage abhaken.
7. Liegt ein Objekt neben seinem Hotspot, Loch oder Drehpunkt, wird die SVG korrigiert, nicht das JSON.

Nur wenn eine Korrektur der SVG nicht gelingt, dürfen im JSON `walkable`, `walkTo`, `spawns`, `origin`, Basislinien, `pivots` und Platzierungen nachgezogen werden. IDs, Teilnamen, Flags und Logik bleiben immer.

## Abnahme-Checkliste

- [ ] Alle 15 Dateien liegen unter ihrem Zielpfad, keine weitere Datei unter `demo/`.
- [ ] `node tools/content/validate.mjs demo`: 0 Fehler.
- [ ] Jede Datei hat ihre eigene Checkliste bestanden.
- [ ] Kein JSON geändert, oder jede Änderung betrifft nur die oben erlaubten Felder.
- [ ] Alle Assets entstehen im Team, keine fremden Vorlagen ([Entscheidungen](../entscheidungen.md)).
