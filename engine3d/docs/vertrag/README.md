# 3D-Vertrag

Hier steht, wie Räume, Figuren, Gegenstände, Licht und Kameras aussehen müssen, damit die 3D-Engine sie lädt. Wer sich daran hält, muss für neuen Inhalt keinen Code der Engine ändern.

Der Vertrag baut auf dem [Asset-Vertrag des Spielkerns](../../../docs/architektur/asset-vertrag/README.md) auf. Der Kern bestimmt, **was geschieht**: Räume, Verben, Flags, Dialoge, Rätsel. Der 3D-Vertrag bestimmt, **wie es aussieht und sich bewegt**.

## Wo fange ich an?

| Du willst … | Lies |
|---|---|
| als Creative einen Raum oder Gegenstand vorbereiten | [Einstieg für Creative](#einstieg-für-creative) |
| einen Raum anlegen | [raum.md](raum.md), dann [licht.md](licht.md) und [kamera.md](kamera.md) |
| Räume eines früheren Kapitels in einem späteren benutzen | [schicht.md](schicht.md) |
| Prolog und Kapitel am Stück spielen lassen | [kapitelwechsel.md](kapitelwechsel.md) |
| Räume ohne Tür verbinden oder nach draußen legen | [wechsel.md](wechsel.md) |
| ein Möbel, eine Maschine oder eine Wand bauen | [asset.md](asset.md), [material.md](material.md) |
| Deko mehrmals verwenden | [requisite.md](requisite.md) |
| einen Gegenstand fürs Inventar bauen | [gegenstand.md](gegenstand.md) |
| eine Figur bauen oder einbinden | [figur.md](figur.md) |
| eine Figur hinsetzen | [ruheplatz.md](ruheplatz.md) |
| Stimmung, Verwandlung, Flüssigkeit, Funken oder Dampf einsetzen | [effekte.md](effekte.md) |
| Eine Figur oder ein Modell zu Staub zerfallen lassen | [aufloesung.md](aufloesung.md) |
| eine Figur im Schatten verbergen | [figur-im-schatten.md](figur-im-schatten.md) |
| Licht je Kapitel färben | [farbwelten.md](farbwelten.md) |
| eine Waage kippen oder einen Zeiger wandern lassen | [messwert.md](messwert.md) |
| etwas auf Beinen laufen lassen | [laufwerk.md](laufwerk.md) |
| Geräusche im Dunkeln als Text zeigen | [geraeuschtext.md](geraeuschtext.md) |
| eine Zwischensequenz ins Bild setzen | [szene.md](szene.md) |
| ein Brett als echte Dinge auf einen Tisch legen | [brett.md](brett.md) |
| die Bilder eines Epilogs als Schattenspiel an eine Wand legen | [schattenbild.md](schattenbild.md) |
| ein Zeitspiel im Raum zeigen | [zeitspiel.md](zeitspiel.md) |
| wissen, was ein Spielstand enthält und was alte Stände aushalten | [spielstand.md](spielstand.md) |
| wissen, ob ein Raum zu teuer ist | [leistung.md](leistung.md) |
| eine Fehlermeldung verstehen | [fehlercodes.md](fehlercodes.md), beim Bauen und im Browser [fehlercodes-betrieb.md](fehlercodes-betrieb.md) |

Der Vertrag nennt die Regeln. Wie man etwas baut, steht in den Anleitungen daneben, zum Beispiel [Assets bauen](../assets-bauen.md) und [Licht und Bild](../licht-und-bild.md).

## Einstieg für Creative

Ihr braucht keinen Code und kein 3D-Programm. Für einen neuen Raum helfen diese Dinge:

1. **Ein Bild** des Raums, so wie die Spieler ihn zuerst sehen.
2. **Eine Liste der Dinge**, die man anklicken kann. Je Ding ein Satz, was es ist und woraus es besteht.
3. **Was sich ändert:** Was öffnet sich, was leuchtet, was dreht sich, und wann?
4. **Das Licht:** Tageszeit, woher das Licht kommt, was im Dunkeln liegen soll.
5. **Größen**, wenn sie wichtig sind. Vergleiche reichen: „Der Tisch geht Vita bis zur Hüfte.“

Aus dem Bild wird kein 3D-Modell automatisch erzeugt. Es ist die Vorlage, nach der jemand baut.

## Grundsätze

- **Ein Raum besteht nur aus Daten.** Braucht ein Raum eine Änderung unter `src/`, dann fehlt der Engine eine Funktion. Schlag sie als eigene Aufgabe vor. Ausnahme heute: das Bild der Szenen, siehe [szene.md](szene.md#stand).
- **Assets sind Quelltext.** Jedes Modell entsteht aus einer Datei `assets-src/<id>/index.ts`. Gleiche Quelle ergibt gleiche Bytes.
- **Eine Regel, eine Prüfung.** Fast jede Regel hat einen [Fehlercode](fehlercodes.md). Wo eine Prüfung noch fehlt, steht es dabei.
- **Das Schema ist die Quelle.** Verbindlich sind die Zod-Schemas in [`src/world/schema.ts`](../../src/world/schema.ts). Dieser Text ist die lesbare Fassung und ändert sich im selben Commit. Die JSON-Beispiele hier prüft ein Test gegen das Schema.
- **Räume sind früh spielbar.** Fehlt ein Modell noch, steht dort ein grauer Kasten aus den Daten ([raum.md](raum.md#graukästen)).
- **Gemessene Leistung zählt**, nicht die Zahl der Dreiecke ([leistung.md](leistung.md)). Nur Figuren haben [feste Grenzen](figur.md#dreiecke-und-rolle).
- **Erzeugtes ändert niemand von Hand:** alles in `assets-out/`, also GLB-Dateien, Berichte und gebackenes Licht, und heute auch alles in `content3d/`. Das leitet `npm run content3d` aus der Demo ab. Was du dafür änderst, steht in [Inhalt und Räume](../inhalt-und-raeume.md).

## Ordner

```
content3d/                     Inhalt für den Spielkern: Räume, Dialoge, Gegenstände. Erzeugt, aber eingecheckt
world3d/
  <raum>/base.json             Rahmen, Liste der Assets, Türen, Hotspots, Standardkamera
  <raum>/<name>.json           weitere Teile des Raums, je Thema eine Datei
  <raum>/szenen.json           Bild der Zwischensequenzen und Gespräche
  figuren/<id>.json            Angaben zu einer Figur
  figurenlook/stufen.json      Aussehen dunkler Figuren, je Stufe der Bekanntschaft
  figurenlook/stoffe.json      Stofffamilien der Figuren im neuen Stil
  effekte/stimmungen.json      Bildstimmungen für das ganze Spiel
  effekte/verwandlungen.json   Stoffe, in die sich Dinge verwandeln
assets-src/<id>/index.ts       Quelltext eines Assets, `kit/` ist der gemeinsame Baukasten
assets-out/<id>.glb            erzeugt, dazu <id>.report.json mit Maßen, Knoten und Clips
assets-out/licht/<raum>.*      erzeugt, aber eingecheckt: gebackenes Licht
```

### Ein Ordner je Spiel

Jedes Spiel hat eigene Räume, Dialoge und Rätsel. `npm run spiel -- hauptspiel` startet das Hauptspiel, `npm run dev` die Demo. Geladen wird immer nur ein Spiel. Ausnahme ist `kapitel1`: Es liegt als [Schicht](schicht.md) über dem Hauptspiel und lädt dessen Räume mit. Alle Kapitel am Stück lädt `gesamt` ([Kapitelwechsel](kapitelwechsel.md)).

| Spiel | Inhalt für den Spielkern | 3D-Daten der Räume |
|---|---|---|
| `demo` | `content3d/` | `world3d/` |
| `hauptspiel` | `hauptspiel/content/` | `hauptspiel/world3d/` |
| `kapitel1`, vorläufig | `kapitel1/content/`, dazu `kapitel1/schicht.json` | `kapitel1/world3d/` |

- Die Dateien sehen in jedem Spiel gleich aus. Wo dieser Vertrag `content3d/` und `world3d/` schreibt, setzt du die Ordner deines Spiels ein. Im Hauptspiel stehen bisher vier Räume des Prologs: `vorplatz`, `zimmer`, `korridor` und `pruefungssaal`. Der Ordner zieht später nach `content/` um.
- **SVG-Dateien sind freiwillig.** Fehlt eine, setzt die 3D-Engine beim Laden einen leeren Ersatz ein. Liegt eine da, prüft der Spielkern sie wie immer.
- **Gemeinsam für alle Spiele** sind die Assets und aus `world3d/` die Ordner `figuren/`, `figurenlook/` und `effekte/`. Vita wird also nur einmal gepflegt. Braucht ein Spiel eine Datei daraus anders, legt es sie unter demselben Namen in seinen Ordner. Dann gilt nur noch diese, gemischt wird nichts.
- **Figuren kopierst du, statt sie abzuschreiben:** `npm run spiel:figuren -- hauptspiel vita` legt Name, Größe, Tempo und Clips in den Inhalt des Spiels. Quelle ist `assets-src/<id>/inhalt/`, sonst `content3d/characters/<id>/`. Die Kopie änderst du nicht von Hand (`game.figure-stale`).
- **Raum-IDs sind über alle Spiele eindeutig** (`game.room-duplicate`), weil das gebackene Licht nach dem Raum heißt.
- Welche Spiele es gibt, steht in [`tools/lib/games.mjs`](../../tools/lib/games.mjs).

## Begriffe

| Begriff | Bedeutung |
|---|---|
| ID | Kleinbuchstaben, Ziffern, Bindestrich: `hebel-a`. Umlaute als `ae`, `oe`, `ue` |
| Asset | ein 3D-Modell mit eigenem Ordner in `assets-src/`, etwa ein Kessel oder eine ganze Raumhülle |
| GLB | Dateiformat des fertigen Modells |
| Knoten | benannte Stelle in der GLB, etwa `pivot:rad` |
| Raumteil | Name eines Zustands aus `room.json` des Kerns, etwa `schacht-offen`. In 3D schaltet er Antriebe |
| Antrieb | was ein Raumteil auslöst: zeigen, bewegen, leuchten, klingen |
| Klickkörper | unsichtbare Form, die den Klick auf einen Hotspot auffängt |
| Graukasten | grauer Platzhalter, solange das Modell fehlt |
| Einheit | Maß im Grundriss des Kerns. 1 Einheit = 0,5 cm, 200 Einheiten = 1 m |

## Maße

- **Grundriss** (`at`, `outline`, `walkTo`): Einheiten, `[x, y]`. `x` geht nach rechts, `y` von der Rückwand nach vorn.
- **Alles andere** (Höhen, Kameras, Lampen, Modelle): Meter, `[x, y, z]`. `y` geht nach oben, `z` nach vorn.
- **Winkel** in Grad. Positiv dreht gegen den Uhrzeigersinn.

## Prüfen

Alle Befehle in diesem Vertrag laufen im Ordner `engine3d/`.

```bash
npm run check -- inhalt          # Hauptspiel: Prüfung des Spielkerns, Lösungsweg, Figuren
npm run check -- room3d          # Räume: Schema, Verweise, Knoten
npm run check -- assets          # baut geänderte Assets und prüft jede GLB
npm run check -- licht figuren   # gebackenes Licht, Figuren
npm run check                    # alles
```

`inhalt`, `room3d` und `licht` prüfen jedes Spiel, dessen Ordner es gibt.

## Vertrag ändern

1. Schema oder Prüfung ändern, dazu einen Test mit einer fehlerhaften Datei.
2. Neuer Code? Dann in [fehlercodes.md](fehlercodes.md), [fehlercodes-licht.md](fehlercodes-licht.md) oder [fehlercodes-betrieb.md](fehlercodes-betrieb.md) eintragen. Sonst wird der Test rot.
3. Text hier im selben Commit anpassen.
4. Alte Dateien bleiben gültig. Neue Felder sind freiwillig. Geht das nicht, steigt `schemaVersion`.
