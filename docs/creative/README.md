# Creative

Story, Welt, Figuren und Szenen des Spiels, von Creative (Fabian, Benedict, Mahmud). Hier steht der gemeinsame Stand (Kanon). Am 2026-12-05 von Mahmud aus allen bisherigen Quellen zusammengeführt. Was mit Namen steht, ist entschieden. Was mit „… mitsehen“ markiert ist, gilt erst, wenn die genannte Person zustimmt ([meta/zusammenfuehrung.md](meta/zusammenfuehrung.md)). Vorschläge und offene Punkte sind als solche markiert.

**Fang bei [storyoutline.md](story/story-outline/storyoutline.md) an.** Dort steht die Story von vorn nach hinten. Die übrigen Dateien erklären Welt, Regeln und Figuren im Detail.

## Woher der Inhalt kommt

Die Quellen liegen nicht auf `main`, sondern im Archiv-Tag `archiv/creative-temp` (früher Branch `creative/temp`, Stand der Quellen: Commit `fd0be01`):

- Ordner `docs/creative/story/` im Archiv (nicht der heutige Ordner [story/](story/README.md)): alle Fragedokumente mit Optionen, Antworten und Entscheidungslog. Er bleibt im Archiv als Begründung. Hier steht nur das Ergebnis.
- Ordner `docs/creative/Zusammenfassung und Aenderungsvorschlaege/` als Wissensquelle:
  - **Weltlore** (Fabian, Ergänzungen in Abschnitt 7 und 9 von Mahmud): Zeitrechnung, Zeitleiste, Abschnitte 1 und 3 bis 11. Abschnitt 2 („Einschlag und das erste Beten“) ist durch das Intro vor dem Prolog ersetzt. Aus Abschnitt 10 sind die Marionetten gestrichen.
  - **Änderungsvorschläge** (Fabian): Figuren und Welt, als entschieden übernommen.
  - **Konzeptideen** (eingetragen von Fabian, Intro ergänzt von Mahmud): das Intro vor dem Prolog und die Charakterkonzepte (als Vorschläge in [figuren/](figuren/README.md)).

Was beim Zusammenführen geändert, gestrichen oder neu als Lücke erkannt wurde, steht in [meta/zusammenfuehrung.md](meta/zusammenfuehrung.md).

## Kennzeichnung

- *(Fabian)*, *(Benedict)*, *(Mahmud)*, *(Treffen)*: entschieden von dieser Person.
- **Vorschlag (KI):** nicht entschieden. Ein Startpunkt, den ihr annehmt, ändert oder verwerft.
- **Benedict mitsehen**, **Fabian mitsehen**, **Mahmud mitsehen:** Jemand hat eine frühere Entscheidung dieser Person geändert. Sie sollte zustimmen, am einfachsten mit dem Skill `mitsehen`.
- **strittig (OP-nn):** Die Person hat die Änderung abgelehnt. Geklärt wird das über den offenen Punkt.
- IDs wie `KI-03` verweisen auf die Fragen im alten Story-Ordner. Neue offene Punkte haben das Präfix `OP-` ([meta/offene-punkte.md](meta/offene-punkte.md)).

## Wie wir arbeiten

Jede Person hat einen festen Bereich: Rätsel, Assets, Storyboard, Dialoge oder Umsetzen. Sie arbeitet ihn Kapitel für Kapitel ab und geht nach ihrem Teil sofort ins nächste Kapitel. Für jedes Kapitel gibt es ein Kapitel-Issue mit einem Sub-Issue je Bereich ([Creative: Arbeit in Kapiteln](../prozess/entwicklungsprozess.md#creative-arbeit-in-kapiteln)).

## Aufbau

| Ordner | Inhalt |
|---|---|
| [story/](story/README.md) | Die Story: [story-outline/](story/README.md#story-outline) (Outline, Welt und Regeln), [game/](story/README.md#game) (was davon ins Spiel kommt: Kapitel, Enden, Hinweise, Gegenstände), [storyboard/](story/storyboard/README.md) (Bildabfolgen für Intro und Sequenzen) |
| [figuren/](figuren/README.md) | Ein Ordner pro Figur mit Beschreibung (`<figur>.md`) und Assets, dazu die [Übersicht](figuren/uebersicht.md) mit Beziehungen |
| [szenen/](szenen/README.md) | Ein Ordner pro Szene mit Raum, Spiellogik und spielbarer Vorschau |
| [guides/](guides/README.md) | Leitfäden: [Artstyle](guides/artstyle.md), [Figuren-Styleguide](guides/figuren-styleguide/README.md), [Mit der Engine arbeiten](guides/mit-der-engine-arbeiten.md) |
| [meta/](meta/README.md) | Fragen an Creative, offene Punkte, Protokoll, Kapitelzitate, Glossar, Engine-Bedarf, Abgrenzung, Arbeitsweise |

## Leitplanken aus dem Projekt

- **Kurzes Spiel.** Ein Semesterprojekt, im Browser von Anfang bis Ende lösbar ([Projektsteckbrief](../projektsteckbrief.md)). Die Welt darf groß sein, das Spiel zeigt nur wenige Räume. Was der Spieler nie sieht oder hört, braucht nur einen Satz.
- **Scherenschnitt ist der Spielstil.** Figuren sind dunkle Silhouetten mit eigener Leuchtfarbe ([Artstyle](guides/artstyle.md)).
- **Faire Rätsel ohne Sackgassen.** Persona P-02 erwartet das ([Personas](../voranalyse/02-personas.md)). Jedes Rätsel ist ohne Splitter lösbar. Der Twist hängt nicht vom Zufall ab.
- **Inhalte nur als SVG und JSON** (NF-W-01). Braucht die Story etwas, das die Engine nicht kann, wird daraus ein Story-Vorschlag an die Architektur ([meta/engine-bedarf.md](meta/engine-bedarf.md)).
- **Keine Nachbauten.** Vorbilder liefern nur Form oder Rolle, nie Figuren, Handlung oder Aussehen ([meta/abgrenzung.md](meta/abgrenzung.md)).
- **Sprache:** Doku und Spieltexte auf Deutsch, Namen in der Welt auf Latein (Gebetsnamen).
