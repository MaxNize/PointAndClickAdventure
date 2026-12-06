# Briefing für Claude Design: Gegenstände

> **Abgleich offen:** Gegenstände, viewBoxen und Anker stammen aus dem Vertrag des Demo-Pakets und dem Gerüst unter `demo/items/`. Nach der Integration werden sie gegen die fertigen `item.json` und die Platzierungen in den `room.json` abgeglichen.

Teil des [Briefings für Claude Design](briefing-uebersicht.md). Regeln und Fehlercodes: [Asset-Vertrag: Gegenstand](../architektur/asset-vertrag/gegenstand.md).

## Überblick

| Gegenstand | Art | Dateien | im Raum | Rolle |
|---|---|---|---|---|
| `siegel` | Quest, bis 4 | `world.svg`, `icon.svg` | Galerie (960,640) | vier Stück öffnen das Große Tor |
| `oelkanne` | Quest, 1 | `world.svg`, `icon.svg` | Werkstatt (560,935) | ölt das Zahnrad, Hubert will sie zurück |
| `zahnrad` | Quest, bis 3 | `icon.svg` | – | kommt aus dem Spender |
| `zahnrad-geoelt` | Quest, 1 | `icon.svg` | – | entsteht aus Zahnrad und Ölkanne, repariert die Presse |
| `funkenpulver` | Alchemie | `icon.svg` | – | aus dem Fass, macht das Finale zum großen Feuerwerk |

- **Im Raum** zeichnet die Engine `world.svg` am Fußpunkt der Platzierung und verkleinert sie mit der Tiefe. 1 Einheit der viewBox ist 1 Raumeinheit bei Skalierung 1.
- **Im Inventar** zeigt sie `icon.svg` in einem Feld mit Grund `#3b2620`, etwa 60 bis 90 Pixel groß. Die Anzahl ab 2 steht unten rechts im Feld.
- **Questgegenstände** haben eine eigene, unverwechselbare Form, nie ein Glasgefäß. **Alchemiegegenstände** sind Glasgefäße mit leuchtendem Inhalt.

## Siegel-Motiv

Das Siegel erscheint siebenmal: `world.svg`, `icon.svg`, vier Mulden im Foyer, der Schacht im Maschinenraum. Überall gilt dieselbe Form:

- runde Wachsscheibe mit welligem Rand (16 Wellen), Wachs `#ff6a5a`, Schatten und Kante dunkler
- darin ein goldenes Medaillon `#ffcf6b`, etwa halber Durchmesser der Scheibe
- auf dem Medaillon ein fünfzackiger Stern in Kupfer `#c9824a`
- unten zwei kurze Bandenden (nur im Icon, im Raum zu klein)

## Gemeinsame Blöcke

Block „Gegenstand im Raum“ für jede `world.svg`, nach dem Block des Gegenstands:

```
Technische Vorgaben Gegenstand im Raum (verbindlich):
- Gib genau eine SVG-Datei aus, mit genau der viewBox aus dem Block des Gegenstands.
  1 Einheit der viewBox ist 1 Raumeinheit. Die Engine verkleinert den Gegenstand nach Tiefe.
- Der Gegenstand steht mittig, seine Standfläche liegt auf der Unterkante der viewBox.
- Alles bleibt innerhalb der viewBox, auch der Schein.
- Als letztes Element genau ein Anker mit den Werten aus dem Block:
  <circle data-part="anchor" cx="…" cy="…" r="1" fill="none"/>
- Kein weiteres data-part, kein transform an Gruppen.
- Körper als Silhouette wie Möbel im Raum (#3a242b, Lichtkante #d98a62, Breite 1.6, oben),
  dazu mindestens eine Leuchtfarbe und ein weicher Schein über radialGradient in <defs>.
- Kein Hintergrund, kein Boden.
- Verwende keine <style>-, <text>-, <image>-, <script>- oder <foreignObject>-Elemente.
- Setze Farben nur als Attribute (fill, stroke) oder im style-Attribut des Elements.
- Keine on*-Attribute. href nur auf eine id in derselben Datei (#name).
- IDs nur aus Kleinbuchstaben, Ziffern und Bindestrich, jede ID nur einmal.
```

Block „Inventar-Icon“ für jede `icon.svg`, nach dem Block des Gegenstands:

```
Technische Vorgaben Inventar-Icon (verbindlich):
- Gib genau eine SVG-Datei aus: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">.
  Die viewBox ist exakt diese.
- Gegenstand mittig, etwa 8 Einheiten Rand: alles innerhalb x 8–120, y 8–120.
- Dieselbe Form wie der Gegenstand im Raum, aber farbig und hell genug für den Inventar-Grund #3b2620.
- Kein Hintergrund, keine Fläche über die ganze viewBox, keine Zahl. Die Anzahl blendet das Spiel unten rechts ein.
- Bei 60 Pixeln noch lesbar: wenige große Formen, klare Kante.
- Kein data-part, kein transform an Gruppen.
- Verwende keine <style>-, <text>-, <image>-, <script>- oder <foreignObject>-Elemente.
- Setze Farben nur als Attribute (fill, stroke) oder im style-Attribut des Elements.
- Keine on*-Attribute. href nur auf eine id in derselben Datei (#name).
- IDs nur aus Kleinbuchstaben, Ziffern und Bindestrich, jede ID nur einmal.
```

## Siegel

Zielpfade: `demo/items/siegel/world.svg`, `demo/items/siegel/icon.svg`. Zwei Anfragen: Block „Siegel“, dann „Siegel im Raum“ oder „Siegel als Icon“.

```
Das Siegel: ein Siegel aus Wachs und Messing. Vier davon öffnen das Große Tor, sagt man. Man ist meistens Frau Kolben.
Siegel-Motiv: runde Wachsscheibe mit welligem Rand (16 Wellen), Wachs #ff6a5a, Kante dunkler,
darin ein goldenes Medaillon #ffcf6b mit fünfzackigem Stern in Kupfer #c9824a.
```

```
Siegel im Raum: Das Siegel steht aufrecht auf einem kleinen dunklen Sockel und glüht golden.
Es liegt im Lichtkegel der Galerie und erscheint dort nur etwa 38 Einheiten hoch:
große Formen, starker Schein, keine feinen Details.
viewBox "0 0 80 80", Scheibe etwa Radius 28 um (40,36), Sockel y 70–79.
Anker: <circle data-part="anchor" cx="40" cy="79" r="1" fill="none"/>
```

```
Siegel als Icon: dieselbe Scheibe groß und mittig, unten zwei kurze rote Bandenden, Stern gut sichtbar.
```

## Ölkanne

Zielpfade: `demo/items/oelkanne/world.svg`, `demo/items/oelkanne/icon.svg`. Zwei Anfragen: Block „Ölkanne“, dann „Ölkanne im Raum“ oder „Ölkanne als Icon“.

```
Huberts Ölkanne: eine Ölkanne mit Schnabel und Vergangenheit. Kupfer, verbeult, geliebt.
Bauchiger Körper, langer dünner Schnabel nach rechts oben, an dessen Spitze ein goldener Tropfen #ffcf6b hängt.
Bügelgriff links, Schraubdeckel oben. Am Boden eingeritzt „HUBERT. FINGER WEG.“, nur angedeutet als Kratzlinien.
```

```
Ölkanne im Raum: Silhouette #3a242b mit Kupferband #c9824a und goldenem Tropfen, weicher Kupferschein.
viewBox "0 0 90 110", Körper unten mittig, Standfläche auf y 109.
Anker: <circle data-part="anchor" cx="45" cy="109" r="1" fill="none"/>
```

```
Ölkanne als Icon: Kupfer mit Glanzstreifen (#c9824a, heller #e3a06a), Deckel in Eisen #b8c0cc, Tropfen #ffcf6b.
```

## Zahnrad und geöltes Zahnrad

Zielpfade: `demo/items/zahnrad/icon.svg`, `demo/items/zahnrad-geoelt/icon.svg`. Beide nur als Icon. Zwei Anfragen, für das geölte Zahnrad das fertige Zahnrad-Icon anhängen.

```
Zahnrad: ein Zahnrad aus dem Spender. Trocken wie ein Museumsvortrag am Montagmorgen.
Eisen #b8c0cc, matt, zwölf breite Zähne, Loch in der Mitte, ein feiner Ring auf der Fläche.
Ein winziges Staubwölkchen an einem Zahn. Kein Glanz.
```

```
Geöltes Zahnrad: dasselbe Zahnrad wie im angehängten Icon, gleicher Umriss, gleiche Zähne, gleiche Lage.
Jetzt glänzt es: heller Glanzstreifen, goldener Schein #ffcf6b dahinter, ein Öltropfen #ffcf6b unten rechts.
Man soll auf einen Blick sehen: das gleiche Ding, nur besser gelaunt.
```

## Funkenpulver

Zielpfad: `demo/items/funkenpulver/icon.svg`. Nur als Icon.

```
Funkenpulver: ein Glas voll Funkenpulver. Etikett: „Nur fürs große Feuerwerk. Nicht schütteln. Wirklich nicht.“
Alchemiegegenstand, also ein Glasgefäß: Einmachglas mit Korken oder Kupferdeckel.
Glas #bfe9f5 halbtransparent, Kante #d8f6ff. Darin Pulver in #ffd84a bis #ff8a2a, das glüht.
Ein helles Etikett mit angedeuteten Zeilen als Pfad. Über dem Deckel springen zwei, drei Funken heraus.
```

## Abnahme-Checkliste

- [ ] `node tools/content/validate.mjs demo`: 0 Fehler, auch kein `item.anchor-missing`, `item.icon-missing`, `svg.viewbox`.
- [ ] `siegel/world.svg` mit viewBox `0 0 80 80` und Anker (40,79), `oelkanne/world.svg` mit `0 0 90 110` und Anker (45,109).
- [ ] Alle Icons mit viewBox `0 0 128 128`, ohne Hintergrund, Inhalt innerhalb 8–120.
- [ ] Im Spiel: Siegel in der Galerie steht auf dem Boden und ist im Lichtkegel klar zu finden.
- [ ] Im Spiel: Ölkanne in der Werkstatt steht mit dem Boden auf dem Boden, nicht darüber oder darin.
- [ ] Im Inventar: jedes Icon auf `#3b2620` gut lesbar, die Anzahl unten rechts verdeckt nichts Wichtiges.
- [ ] Zahnrad und geöltes Zahnrad haben denselben Umriss.
- [ ] Siegel-Icon, Siegel im Raum, Siegel in den Foyer-Mulden und im Schacht zeigen dasselbe Motiv.

## So übergibst du das an Claude Design

1. Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil) kopieren.
2. Block des Gegenstands von oben darunter kopieren, bei Siegel und Ölkanne dazu den Block „im Raum“ oder „als Icon“.
3. Für `world.svg` den Block „Gegenstand im Raum“, für `icon.svg` den Block „Inventar-Icon“ darunter kopieren.
4. Gerüst-Datei vom Zielpfad als Lageplan anhängen.
5. Ergebnis zurück an den Zielpfad, `item.json` bleibt.

Eine Datei je Anfrage, sieben Anfragen. Reihenfolge: Siegel im Raum, Siegel-Icon, Ölkanne im Raum, Ölkanne-Icon, Zahnrad, geöltes Zahnrad, Funkenpulver.
