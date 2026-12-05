# Story und Welt

Der gemeinsame Stand (Kanon) von Story und Welt, von Creative (Fabian, Benedict, Mahmud). Am 2026-12-05 von Mahmud aus allen bisherigen Quellen zusammengeführt. Was mit Namen steht, ist entschieden. Was mit „… mitsehen“ markiert ist, gilt erst, wenn die genannte Person zustimmt ([meta/zusammenfuehrung.md](meta/zusammenfuehrung.md)). Vorschläge und offene Punkte sind als solche markiert.

**Fang bei [storyoutline.md](storyoutline.md) an.** Dort steht die Story von vorn nach hinten. Die übrigen Dateien erklären Welt, Regeln und Figuren im Detail.

## Woher der Inhalt kommt

Die Quellen liegen nicht auf `main`, sondern im Archiv-Tag `archiv/creative-temp` (früher Branch `creative/temp`, Stand der Quellen: Commit `fd0be01`):

- Ordner `docs/creative/story/`: alle Fragedokumente mit Optionen, Antworten und Entscheidungslog. Er bleibt im Archiv als Begründung. Hier steht nur das Ergebnis.
- Ordner `docs/creative/Zusammenfassung und Aenderungsvorschlaege/` als Wissensquelle:
  - **Weltlore** (Fabian, Ergänzungen in Abschnitt 7 und 9 von Mahmud): Zeitrechnung, Zeitleiste, Abschnitte 1 und 3 bis 11. Abschnitt 2 („Einschlag und das erste Beten“) ist durch das Intro vor dem Prolog ersetzt. Aus Abschnitt 10 sind die Marionetten gestrichen.
  - **Änderungsvorschläge** (Fabian): Figuren und Welt, als entschieden übernommen.
  - **Konzeptideen** (eingetragen von Fabian, Intro ergänzt von Mahmud): das Intro vor dem Prolog und die Charakterkonzepte (als Vorschläge in [figuren/](figuren/README.md)).

Was beim Zusammenführen geändert, gestrichen oder neu als Lücke erkannt wurde, steht in [meta/zusammenfuehrung.md](meta/zusammenfuehrung.md).

## Kennzeichnung

- *(Fabian)*, *(Benedict)*, *(Mahmud)*, *(Treffen)*: entschieden von dieser Person.
- **Vorschlag (KI):** nicht entschieden. Ein Startpunkt, den ihr annehmt, ändert oder verwerft.
- **Benedict mitsehen**, **Fabian mitsehen**, **Mahmud mitsehen:** Jemand hat eine frühere Entscheidung dieser Person geändert. Sie sollte zustimmen.
- IDs wie `KI-03` verweisen auf die Fragen im alten Story-Ordner. Neue offene Punkte haben das Präfix `OP-` ([meta/offene-punkte.md](meta/offene-punkte.md)).

## Inhalt

| Datei | Inhalt |
|---|---|
| [storyoutline.md](storyoutline.md) | Die Story von vorn nach hinten: Intro, Prolog, Kapitel 1, späte Kapitel, Finale, Enden |
| [00-thema.md](00-thema.md) | Thema, Kernbild, Stärken und Risiken |
| [01-kernidee-und-twist.md](01-kernidee-und-twist.md) | Meteor, Wesen, Vita als Wirt, Twist |
| [02-alchemie.md](02-alchemie.md) | Regeln der Alchemie, Seele, Leere, Homunkuli |
| [03-planet.md](03-planet.md) | Planet, Himmel, Geografie (fast alles offen) |
| [04-ressourcen.md](04-ressourcen.md) | Splitter, Gold, Gebetssteuer, Wirtschaft |
| [05-nationen.md](05-nationen.md) | Religion, Regierung, Gründerfamilie, Akademie, Namen, wer was weiß |
| [06-timeline.md](06-timeline.md) | Zeitrechnung und Zeitleiste |
| [07-figuren.md](07-figuren.md) | Übersicht aller Figuren, Beziehungen, offene Rollen |
| [08-enden-und-hinweise.md](08-enden-und-hinweise.md) | Hinweise auf Homunkuli, Splitter-Preis, zwei Enden |
| [09-kapitel.md](09-kapitel.md) | Kapitelregeln, Vorlage, Kapitel 1 und mögliche Kapitel |
| [figuren/](figuren/README.md) | Eine Datei pro Figur, bestätigt oder Vorschlag |
| [meta/](meta/README.md) | Fragen an Creative, offene Punkte, Protokoll, Kapitelzitate, Glossar, Engine-Bedarf, Abgrenzung, Arbeitsweise |

## Leitplanken aus dem Projekt

- **Kurzes Spiel.** Ein Semesterprojekt, im Browser von Anfang bis Ende lösbar ([Projektsteckbrief](../../projektsteckbrief.md)). Die Welt darf groß sein, das Spiel zeigt nur wenige Räume. Was der Spieler nie sieht oder hört, braucht nur einen Satz.
- **Scherenschnitt ist der Spielstil.** Figuren sind dunkle Silhouetten mit eigener Leuchtfarbe ([Artstyle](../artstyle.md)).
- **Faire Rätsel ohne Sackgassen.** Persona P-02 erwartet das ([Personas](../../voranalyse/02-personas.md)). Jedes Rätsel ist ohne Splitter lösbar. Der Twist hängt nicht vom Zufall ab.
- **Inhalte nur als SVG und JSON** (NF-W-01). Braucht die Story etwas, das die Engine nicht kann, wird daraus ein Story-Vorschlag an die Architektur ([meta/engine-bedarf.md](meta/engine-bedarf.md)).
- **Keine Nachbauten.** Vorbilder liefern nur Form oder Rolle, nie Figuren, Handlung oder Aussehen ([meta/abgrenzung.md](meta/abgrenzung.md)).
- **Sprache:** Doku und Spieltexte auf Deutsch, Namen in der Welt auf Latein (Gebetsnamen).
