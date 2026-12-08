# Testraum

Entwicklungsansicht zum Beurteilen von Figuren, Animationen und anderen Assets, erreichbar unter `/?dev=testraum`. Sie steht als FA-DEV-17 bis FA-DEV-25 im [Katalog](../voranalyse/03-anforderungen.md) und ergänzt die Werkzeuge aus dem [Autoren-Workflow](autoren-workflow.md). Wie der ganze Entwicklungsmodus fehlt sie im Produktions-Build (FA-DEV-06).

Der Name meint hier die Ansicht, nicht den Raum `testraum` des Testinhalts unter `e2e/fixtures/content`.

## Wozu

Die Figuren-Vorschau (FA-DEV-15) zeigt jede Animation einzeln als Karte. Ob eine Figur beim Laufen rutscht, ob sie neben anderen Figuren zu groß wirkt oder ob eine Animation im Raum trägt, sieht man dort nicht. Der Testraum stellt Figuren auf eine Bühne, lässt sie laufen und zeigt die Werte dazu.

Bewusst nicht Teil: ein Editor für Keyframes oder Grafik (siehe [Autoren-Workflow](autoren-workflow.md)). Der Testraum zeigt, misst und stimmt Zahlenwerte ab.

## Aufbau

Der Code liegt unter `src/engine/dev/testraum/`. Der Kern (`src/engine/core`) bleibt unverändert.

| Baustein | Aufgabe |
|---|---|
| Setup | Bühne, Spielfigur, gesetzte Assets und Einstellungen der Werkzeuge. Steht in der URL, eine Ansicht lässt sich so weitergeben. |
| Abgeleiteter Inhalt | Aus dem geladenen Inhalt und dem Setup entsteht ein Inhalt mit genau einem Raum, der Bühne `_buehne`, und der gewählten Figur als Spielfigur. Das geht auch ohne `game.json`, ohne Räume und mit Figuren ohne `animations.json`. |
| Laufzeit | Eine eigene Laufzeit des Kerns ohne Spielstand. Ändert sich die Aufstellung, übernimmt das Setup die Posen und eine neue Laufzeit entsteht. Ändern sich nur Definitionen (Hot Reload, Werte), bekommt die Laufzeit den neuen Inhalt. |
| Werkzeuge | Je Werkzeug ein Ordner unter `werkzeuge/`. Ein Werkzeug bringt ein Feld für die Seitenleiste, eine Ebene über der Bühne oder eine eigene Hauptansicht mit. |

Die ID `_buehne` verstößt absichtlich gegen die ID-Regel des [Asset-Vertrags](asset-vertrag/README.md) und kann deshalb mit keinem Raum des Inhalts zusammenfallen.

## Werkzeuge

| Story | Werkzeug | Was es zeigt oder ändert |
|---|---|---|
| FA-DEV-17 | Testraum | Bühne, Figur wählen und wechseln, per Klick laufen |
| FA-DEV-18 | Assets einsetzen | Figuren und Gegenstände setzen, ziehen, entfernen, eine Figur übernehmen, alle zum Größenvergleich aufstellen |
| FA-DEV-19 | Animation auslösen | jede Animation einmal oder in Schleife, Blickrichtung, sprechen |
| FA-DEV-20 | Zeitsteuerung | Pause, Einzelschritt, Tempo 0,1 bis 2 |
| FA-DEV-21 | Hilfslinien | begehbare Fläche, Weg, Fußpunkt, Drehpunkte, dazu Pose, Tiefenskalierung und effektives Tempo |
| FA-DEV-22 | Werte abstimmen | `height`, `speed` und `duration` ändern und in die Inhaltsdatei schreiben |
| FA-DEV-23 | Asset-Galerie | alle Gegenstände, Räume und Figuren je Ansicht |
| FA-DEV-24 | Bühne wählen | Studio oder ein Raum des Inhalts als Bühne |
| FA-DEV-25 | Asset-Galerie | auch alle [Props](asset-vertrag/prop.md) mit Kategorie und Tags, gezählt getrennt von den Kacheln aus FA-DEV-23 |

Jede Story ergänzt hier ihren Abschnitt, sobald sie umgesetzt ist.

## Grenzen

- Je Figur steht höchstens ein Exemplar auf der Bühne, weil der Schlüssel eines Akteurs aus der Figur-ID entsteht.
- Gegenstände ohne `world.svg` lassen sich nicht auf die Bühne setzen. Sie erscheinen in der Galerie.
