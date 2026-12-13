# Rätsel

Die Rätsel des Spiels, eine Datei pro Kapitel. Ihr entwerft die Rätsel, der Skill `raetsel` hält sie fest, zeichnet die Rätselkette und prüft auf Sackgassen, ungenutzte Gegenstände und Fairness. Welche Gegenstände es gibt, steht in der [Gegenstandsliste](../gegenstandsliste.md), worum es im Kapitel geht, in [kapitel.md](../kapitel.md).

Neue Datei: [_vorlage.md](_vorlage.md) als `<kapitel>.md` kopieren und unten eintragen.

## Aufbau jeder Datei

1. **Rätselkette:** Mermaid-Diagramm, Gegenstände → Rätsel → Ergebnis. Entwürfe gestrichelt.
2. **Ein Abschnitt pro Rätsel** mit ID `<Kürzel>-Rnn`, Status (*Entwurf* oder *bestätigt*) und den Feldern Ziel, Ort, Braucht, Hinweis, Lösung, Ergebnis, Splitter, Story.
3. **Prüfung:** Sackgassen, ungenutzte Gegenstände, Fairness, Umfang, Gegenstandsregeln, Engine, je mit Datum.
4. **Offen:** Fragen zu den Rätseln dieses Kapitels, je mit Antwortfeld.
5. **Ideen (KI-Vorschlag):** nur, wenn ihr danach gefragt habt.

## Dateien

| Kapitel | Kürzel | Datei |
|---|---|---|
| Prolog: Ankunft an der Akademie | P | [prolog.md](prolog.md) |
| Kapitel 1: Einleben in der Akademie | K1 | [kapitel-1.md](kapitel-1.md) (Überblick, Kette, Rezepte, Prüfung, Offen), [kapitel-1-raetsel.md](kapitel-1-raetsel.md) (die einzelnen Rätsel) |
| Kapitel 2: Citrinitas – Goldene Statuen | K2 | [kapitel-2.md](kapitel-2.md) (Überblick, Rezepte, Kette, Prüfung, Offen), [kapitel-2-raetsel.md](kapitel-2-raetsel.md) (die einzelnen Rätsel) |
| Kapitel 3: Rubedo – Der Preis der Seele | K3 | [kapitel-3.md](kapitel-3.md) |

Wird eine Datei länger als 200 Zeilen (EP-22), kommen die einzelnen Rätsel in eine zweite Datei `<kapitel>-raetsel.md`.
