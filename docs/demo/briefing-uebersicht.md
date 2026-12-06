# Asset-Briefing der Demo: Übersicht

> **Abgleich:** Alle fünf Räume, Figuren und Gegenstände sind gegen die überarbeiteten Dateien unter `demo/` abgeglichen.

Dieses Briefing beschreibt jedes der 15 SVG-Assets des Demo-Pakets „Das Kabinett der Kunststücke“ (FA-DEV-16). Die Grafik der Demo haben Agenten im Repo gezeichnet und gegen Validator, Spiel und diese Vorlagen geprüft. Für das Creative-Team sind die Dateien eine Vorlage, wie ein vollständiges Asset-Briefing aussieht: Gestaltung plus verbindliche technische Vorgaben, so genau, dass ein neues Asset die JSON-Dateien unverändert lässt. Der Stil folgt dem [Artstyle](../creative/guides/artstyle.md), die Regeln dem [Asset-Vertrag](../architektur/asset-vertrag/README.md). Wer eigene Assets mit Claude Design zeichnen lässt, findet den Ablauf unten und im [Briefing für Claude Design](../architektur/claude-design-briefing.md).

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
| maschinenraum | heiß, laut, logisch | Kesselglut und Deckenlampe über dem Pult |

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

Anleitung für eigene Assets oder einen Neuentwurf der Demo-Grafik.

**Eine Anfrage, ein Asset, eine SVG-Datei.** Jede Anfrage besteht aus drei Blöcken, unverändert kopiert und in dieser Reihenfolge:

1. Block „Stil“ (oben).
2. Block des Assets aus seiner Datei: Gestaltung, danach „Technische Vorgaben … (verbindlich)“.
3. Gemeinsamer Block der Asset-Art: [Raum](briefing-raeume.md#block-raum-gemeinsam), [Figur](briefing-figuren.md#block-figur-gemeinsam), [Gegenstand im Raum oder Icon](briefing-gegenstaende.md#gemeinsame-blöcke).

Hänge die aktuelle Datei vom Zielpfad an und schreibe dazu: „Lageplan: Die angehängte Datei zeigt, wo die Objekte liegen. Gruppen, IDs, Teile und Hotspots stehen im Text. Bei Abweichung gilt der Text.“

Reihenfolge: erst die Gegenstände, sie sind klein und legen das Siegel-Motiv fest. Dann die Räume, sie legen Licht und Dunkelstufen fest. **Die Figuren zuletzt und nur mit exakter Geometrie:** Ihre Animationen sind an die gezeichneten Gelenke gebunden. Warum das der heikelste Teil ist, steht in den [Figuren](briefing-figuren.md#der-heikelste-teil).

**Für eigene Assets:** Der Weg über Claude Design ist für dieses Paket nicht erprobt, die Demo ist nicht so entstanden. Wer ihn ausprobiert, beginnt klein, etwa mit Nr. 5 (Zahnrad, Icon) und Nr. 9 (Raum Werkstatt, dort dreht sich `zahnrad-wand` um einen Drehpunkt), und geht erst nach bestandenem Rückweg weiter.

| Nr. | Asset | Vorlage | Zielpfad |
|---|---|---|---|
| 1 | Siegel im Raum | [Gegenstände](briefing-gegenstaende.md#siegel) | `demo/items/siegel/world.svg` |
| 2 | Siegel, Icon | [Gegenstände](briefing-gegenstaende.md#siegel) | `demo/items/siegel/icon.svg` |
| 3 | Ölkanne im Raum | [Gegenstände](briefing-gegenstaende.md#ölkanne) | `demo/items/oelkanne/world.svg` |
| 4 | Ölkanne, Icon | [Gegenstände](briefing-gegenstaende.md#ölkanne) | `demo/items/oelkanne/icon.svg` |
| 5 | Zahnrad, Icon | [Gegenstände](briefing-gegenstaende.md#zahnrad-und-geöltes-zahnrad) | `demo/items/zahnrad/icon.svg` |
| 6 | Geöltes Zahnrad, Icon | [Gegenstände](briefing-gegenstaende.md#zahnrad-und-geöltes-zahnrad) | `demo/items/zahnrad-geoelt/icon.svg` |
| 7 | Funkenpulver, Icon | [Gegenstände](briefing-gegenstaende.md#funkenpulver) | `demo/items/funkenpulver/icon.svg` |
| 8 | Raum Galerie | [galerie](briefing-raum-galerie.md) | `demo/rooms/galerie/room.svg` |
| 9 | Raum Werkstatt | [werkstatt](briefing-raum-werkstatt.md) | `demo/rooms/werkstatt/room.svg` |
| 10 | Raum Bühne | [buehne](briefing-raum-buehne.md) | `demo/rooms/buehne/room.svg` |
| 11 | Raum Maschinenraum | [maschinenraum](briefing-raum-maschinenraum.md) | `demo/rooms/maschinenraum/room.svg` |
| 12 | Raum Foyer | [foyer](briefing-raum-foyer.md) | `demo/rooms/foyer/room.svg` |
| 13 | Figur Lio | [Figuren](briefing-figuren.md#lio) | `demo/characters/lio/character.svg` |
| 14 | Figur Kolben | [Figuren](briefing-figuren.md#kolben) | `demo/characters/kolben/character.svg` |
| 15 | Figur Hubert | [Figuren](briefing-figuren.md#hubert) | `demo/characters/hubert/character.svg` |

## Rückweg

1. In Claude Design als einzelne SVG exportieren.
2. Datei unter dem Zielpfad ablegen. Sie ersetzt die bisherige Grafik, sonst ändert sich nichts unter `demo/`.
3. `npm run validate:demo` ausführen (gleichwertig: `node tools/content/validate.mjs demo`). Erwartet: 0 Fehler.
4. Meldet der Validator Fehler, die Meldung wörtlich an Claude Design geben („Korrigiere: `room.part-unmapped` – Teil „xyz“ …“) und neu exportieren.
5. Spiel starten: `npm run demo`. Solange es das Skript noch nicht gibt: PowerShell `$env:CONTENT_DIR="demo"; npm run dev`, Bash `CONTENT_DIR=demo npx vite`.
6. Die Abnahme-Checkliste der Vorlage abhaken. Fläche und Löcher zeigt das Raum-Overlay oben rechts. Figuren in der Figuren-Vorschau `/?dev=figuren` jede Animation abspielen lassen.
7. Liegt ein Objekt neben seinem Hotspot, Loch oder Drehpunkt, wird die SVG korrigiert, nicht das JSON.
8. Danach `git status`: Geändert ist nur die eine SVG. Hat ein Dev-Werkzeug in `demo/` geschrieben, mit `git restore demo/<pfad>` zurücksetzen.

Nur wenn eine Korrektur der SVG nicht gelingt, dürfen im JSON `walkable`, `walkTo`, `spawns`, `origin`, Basislinien und Platzierungen nachgezogen werden. IDs, Teilnamen, Flags und Logik bleiben immer. Bei Figuren hilft das Nachziehen von `pivots` nicht: Die Keyframes in `animations.json` rechnen mit der gezeichneten Geometrie.

## Abnahme-Checkliste

- [ ] Alle 15 Dateien liegen unter ihrem Zielpfad, keine weitere Datei unter `demo/`.
- [ ] `npm run validate:demo` (oder `node tools/content/validate.mjs demo`): 0 Fehler.
- [ ] Jede Datei hat ihre eigene Checkliste bestanden.
- [ ] Kein JSON geändert, oder jede Änderung betrifft nur die oben erlaubten Felder.
- [ ] Alle Assets entstehen im Team, keine fremden Vorlagen ([Entscheidungen](../entscheidungen.md)).
