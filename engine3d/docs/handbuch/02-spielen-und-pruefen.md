# Spielen und prüfen

Für Creative und alle, die das Spiel ansehen und sagen wollen, was nicht stimmt. Du musst nicht programmieren und kannst nichts kaputt machen.

## Einmal einrichten

Installier Node, Git und Git LFS und hol das Projekt, wie in [Figur im Licht ansehen](../../../docs/creative/guides/figur-im-licht-ansehen.md#einmal-einrichten) beschrieben. Dann im Projektordner:

```
npm ci
cd engine3d
npm run assets
```

Der letzte Befehl baut alle Modelle. Beim ersten Mal dauert das einige Minuten. Nach jedem `git pull` lässt du ihn noch einmal laufen, dann baut er nur Geändertes. Lässt du ihn weg, steht statt eines Modells ein grauer Kasten oder die alte Fassung da.

## Starten

Alle Befehle gelten im Ordner `engine3d`:

| Was | Befehl | Adresse |
|---|---|---|
| Hauptspiel (Prolog) | `npm run spiel -- hauptspiel` | `http://127.0.0.1:5301/` |
| Kapitel 1 | `npm run spiel -- kapitel1` | `http://127.0.0.1:5301/` |
| Demo „Kabinett der Kunststücke“ | `npm run dev` | `http://127.0.0.1:5301/` |
| Figurenraum | `npm run figurenraum` | öffnet sich von selbst |

Öffne die Adresse in Chrome oder Edge. Lass das Terminal offen, solange du spielst. Beenden: `Strg + C`. Läuft schon ein Spiel, meldet das zweite, dass der Port belegt ist. Beende erst das andere.

Der Prolog ist ausgestaltet, Kapitel 1 ist noch im Aufbau. **Graue Kästen mit Schrift sind dort Absicht**, es fehlt nur das Modell. Wege, Rätsel und Gespräche gehen trotzdem.

## Maus und Tasten

| Eingabe | Wirkung |
|---|---|
| Linksklick | hingehen, durch eine Tür gehen |
| Rechtsklick | zeigt, was mit einem Ding oder einer Person geht |
| Rechtsklick ins Inventar | ansehen, kombinieren, in die Hand nehmen |
| Klick beim Reden, `Leertaste` | nächster Satz |
| Maustaste oder `Leertaste` 1 s halten | Zwischensequenz oder Eröffnung überspringen |
| Ziehen, `Q` und `E` | Blick drehen |
| Mausrad, `+` und `-` | näher heran und zurück |
| `Tab`, dann `Eingabe` | von Ziel zu Ziel, Menü öffnen |
| `1` bis `9` | Antwort wählen |
| `Esc` | schließen, weglegen |
| `H` | Hilfe mit allen Tasten |
| `G` | Grafik einstellen |
| `L` | Bilder je Sekunde anzeigen |
| `M` | Ton aus und an |
| `V` | Zeichnung und 3D vergleichen. Gibt es nur in Spielen mit Zeichnungen, also in der Demo |

**Es ruckelt?** Drück `G` und wähl eine kleinere Auflösung oder Voreinstellung. Schau vorher mit `L`, wie viele Bilder je Sekunde es sind. Ab 30 ist es in Ordnung.

## Direkt an eine Stelle springen

Häng Zusätze an die Adresse. Der erste beginnt mit `?`, jeder weitere mit `&`:

`http://127.0.0.1:5301/?room=korridor&flags=tag.abend`

| Zusatz | Wirkung |
|---|---|
| `room=korridor` | beginnt in diesem Raum. Hauptspiel: `vorplatz`, `zimmer`, `korridor`, `pruefungssaal`. Kapitel 1 zum Beispiel: `lehrgang`, `lehrsaal`. Demo: `foyer`, `werkstatt`, `galerie`, `buehne`, `maschinenraum` |
| `flags=tag.abend` | so, als wäre das schon geschehen. Mehrere mit Komma |
| `items=box-der-mutter` | mit diesem Gegenstand im Inventar. Mehrere mit Komma |
| `title=0` | ohne Titel und Eröffnung |
| `ruhig=1` | „Bewegung verringern“: Schnitte statt Fahrten, eine Blende statt der Türfahrt, Eröffnung in stehenden Bildern |
| `figuren=farbig` | Figuren in den Farben der Vorlage, `dunkel` wie im Spiel |
| `gfx=upscale:native` | schärfstes Bild, braucht eine starke Grafikkarte |
| `ui=0` | ohne Knöpfe und Menüs, für Bilder |

Mit `room` beginnt der Raum in Ruhe: Was sonst beim Betreten geschieht, etwa eine Szene, läuft nicht. Willst du genau das prüfen, spiel von vorn. Welche Flags es gibt, sagt dir die Entwicklung. Alle übrigen Zusätze stehen unter [Spiel](../spiel.md).

## Die fertige Seite ansehen

`npm run auslieferung:vorschau` baut den Prolog so, wie er später online steht, und startet ihn unter `http://127.0.0.1:5310/PointAndClickAdventure/`. Veröffentlicht wird dabei nichts, das geht nur über [Online stellen](04-online-stellen.md).

- **Was mitgeht:** nur die Spielseite und die Modelle und das Licht, die der Prolog laden kann, zusammen rund 230 MB. Der Befehl nennt die Größe, auch die bis zum Titel. Das Ergebnis liegt in `dist/pages`.
- **Es bricht ab?** Die Meldung nennt jede fehlende Datei und den Befehl, der sie holt.
- **Anderer Pfad:** Umgebungsvariable `BASE_PATH`, z. B. `BASE_PATH=spiel`. Der Entwicklungs-Server und `npm run build` bleiben ohne sie unter `/`.
- **Nur ansehen, nicht neu bauen:** `npm run auslieferung:vorschau -- --ohne-bau`.

## Eine Figur ansehen

Der **Figurenraum** zeigt eine Figur im Licht der echten Räume. Du drehst sie, spielst Bewegungen ab, vergleichst Größen und ziehst eigene Figuren hinein. Schritt für Schritt: [Figur im Licht ansehen](../../../docs/creative/guides/figur-im-licht-ansehen.md). Alle Handgriffe: [Figurenraum](../figurenraum.md#für-creative).

Der Link in seiner Adresszeile merkt sich die ganze Ansicht. Schick ihn mit, wenn du über eine Figur redest.

## Eine brauchbare Rückmeldung

Die Entwicklung muss dieselbe Stelle sehen wie du. Fünf Angaben genügen:

1. **Wo:** Raum und Adresse aus dem Browser.
2. **Was vorher geschah:** die letzten zwei, drei Klicks.
3. **Was du siehst,** am besten mit Bildschirmfoto. Unter Windows: `Windows + Umschalt + S`.
4. **Was du erwartet hast** und warum.
5. **Wie wichtig:** stört das Spiel, stört die Stimmung, oder Geschmack.

| Hilft nicht | Hilft |
|---|---|
| „Der Korridor sieht komisch aus.“ | „Korridor am Abend: Die Bank links verschwindet im Schwarz. Im Storyboard sieht man sie noch.“ |
| „Vita läuft falsch.“ | „Zimmer: Vita geht vom Bett zur Tür durch die Ecke des Koffers.“ |
| „Mehr Stimmung!“ | „Im Zimmer soll man merken, dass die Sonne gerade untergeht. Mir ist das Licht zu weiß.“ |
| „Die Lampe muss 20 % heller.“ | „Unter der Lampe soll man das Buch lesen können.“ |

Sag, **was man fühlen oder erkennen soll**, nicht welcher Regler falsch steht. Den Regler findet die Entwicklung, das Ziel kennst du.

**Bevor du es meldest:** Lad die Seite neu und versuch es noch einmal. Das Spiel beginnt dann von vorn, einen Spielstand gibt es in 3D noch nicht. Kommt es wieder, ist das eine wichtige Angabe. Bleibt das Bild schwarz oder steht eine Fehlermeldung da, drück `F12`, öffne „Konsole“ und fotografier die roten Zeilen mit.

**Wohin:** Fehler als Issue mit der Vorlage „Bug“. Eine Frage oder ein Eindruck geht auch als Nachricht an die Entwicklung.
