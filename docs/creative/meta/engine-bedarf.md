# Was die Story von der Engine braucht

Grundlage für Story-Vorschläge an die Architektur. Laut [AGENTS.md](../../../AGENTS.md) braucht jede fehlende Engine-Funktion eine eigene Story, bevor jemand Code schreibt. Inhalte kommen nur als SVG und JSON (NF-W-01).

Quelle: Abschnitt „An die Architektur“ im alten `ki-plan.md` (Archiv-Tag `archiv/creative-temp`), ergänzt um das, was durch Weltlore und Intro neu ist. Am 2026-12-28 hat Fabian 18 Stories daraus bestätigt (FA-E-62 bis FA-E-79). Zeilen mit „wartet“ haben noch keine. Vor dem Anlegen prüfen, was die Engine auf `main` inzwischen schon kann ([Mit der Engine arbeiten](../guides/mit-der-engine-arbeiten.md)).

| Bedarf | Ausgelöst durch | Status |
|---|---|---|
| Zähler für Gerettete | EN-04, EN-18 | kein eigenes Issue: geht mit einem Flag je Fall und `atLeast` (FA-E-47) |
| Zähler für benutzte Splitter oder Flag je Erinnerung | EN-17 | kein eigenes Issue: geht mit einem Flag je Fall und `atLeast` (FA-E-47) |
| Dialogoptionen, die nach Spielstand ausgegraut oder versteckt sind | EN-17, EN-21 | gebaut: `if` versteckt, `lockedIf` graut aus (FA-E-46) |
| Splitter an jedem Hotspot und Rezept, löst das Rätsel sofort | EN-20 | teilweise gebaut: eigene Gegenstandsart mit eigener Anzeige, an jedem Ziel benutzbar (FA-G-16). Beim Brauen offen, gehört zu FA-E-66 |
| Flag „ohne Splitter gelöst“ je Rätsel, Folgedialoge lesen es | ST-28, ST-29 | kein eigenes Issue: geht mit Flags, in Kapitel 1 schon so gebaut |
| Bedingung „mindestens n von m Rätseln ohne Splitter gelöst“ (Rettung der Zimmerpartnerin) | Kapitel 2, W-06 | gebaut: Bedingung `atLeast` über eine Liste von Flags (FA-E-47) |
| Warnzeichen nach Splitterzahl (Bildschwanken) | EN-21 | kein eigenes Issue: Die Bildstimmung in 3D schwankt und verblasst schon nach Flags ([Effekte](../../../engine3d/docs/effekte.md#bildstimmung)) |
| Figurvarianten nach Spielstand: SVG, Leuchtfarbe, Laufstil, Dialog. Einheitssilhouette, bis eine Bedingung erfüllt ist | EN-01, FG-12 | teilweise gebaut: Leuchtfarbe mit Augen, Gesichtslicht und Sprechblase und Glanz der Augen nach Flags in 3D (`souls`, FA-E-76) |
| Anzeigename nach Spielstand (Materialname, bis vorgestellt) | NA-10, FG-12 | gebaut: `unknown` in `character.json` (FA-E-48) |
| Figur wird im Lauf eines Kapitels durch eine Homunkulus-Variante ersetzt, wenn ein Flag fehlt | ST-30 | Leuchtfarbe samt Augen und „kein Glanz“: gebaut in 3D (`souls`, FA-E-76). Sätze und Plätze gehen mit Flags (FA-E-49) |
| Kapitel- bzw. Schuljahrstand mit anderer Raum- und Figurenbelegung | ZL-07, KA-01 | teilweise gebaut: Eine Figur darf je Raum mehrere Plätze haben, es gilt der erste, dessen Bedingung erfüllt ist (FA-E-49) |
| Gegenstand, der sich erst gegen Ende öffnen lässt und einen Brief freigibt (Box) | ST-02, ST-07 | wartet |
| Textkarte vor dem ersten Raum (Kapitelzitat aus JSON) | KA-05 | wartet |
| Lesbare Bücher in der Bibliothek, längerer Text aus JSON. Das Geschichtsbuch auch aus dem Inventar, während die Sanduhr läuft (K1-R05) | ME-03, K1-R05 | gebaut: Bücher stehen in `content/books/`, aufgeschlagen am Regal oder aus dem Inventar (FA-E-78). Das Geschichtsbuch hat bisher nur Seite 12, weitere Texte fehlen noch |
| **Intro als Folge von Standbildern mit Text** | Konzeptidee Intro | **neu**, wartet |
| Epilog als Folge von Standbildern mit Text, Farbwechsel ins Gold. Dazu eine Reihe von Silhouetten, je nach Rettung gefüllt, golden oder nur als Umriss | EN-16, EN-08 | Story FA-E-79 vorgeschlagen. Bedarf steht fest (Fabian, 2026-12-12 und 2026-12-27) |
| Laufendes Gefährt mit Beinen (Prolog) | ST-01 | wartet, vermutlich mit Raumanimationen lösbar |
| Anklage-Auswahl im Werwolf-Kapitel, Ergebnis als Flag | EN-19 | wartet |
| Fremder Text, der je nach Splitterzahl teilweise übersetzt erscheint | EN-23 | Story FA-E-75 vorgeschlagen. Bedarf steht fest: Das Wesen meldet sich so bei Vita, mit jedem benutzten Splitter lesbarer (Fabian, 2026-12-22) |
| **Homunkulus „brennt aus“: Figur spricht, zerfällt dann zu Nährschlamm, an ihrer Stelle bleibt ein Haufen** | Weltlore 9, OP-05, OP-35 | Story FA-E-77 vorgeschlagen. Bedarf steht fest: Der Hausmeister brennt in Kapitel 3 aus und zerfällt zu Nährschlamm (Fabian, 2026-12-12). Die Verwandlung in 3D nimmt Figuren bisher aus |
| **Bedingung im Finale: Gerettete und benutzte Splitter entscheiden, ob „Dem Vater vertrauen“ wählbar ist** | Fabian 2026-12-12, OP-76 | kein eigenes Issue: geht mit `atLeast` und `lockedIf` (FA-E-46, FA-E-47). Bedarf steht fest: ein Wert aus benutzten Splittern und nicht Geretteten gegen eine Schwelle, darüber ist die Option ausgegraut (Fabian, 2026-12-12) |
| **Aufgabenanzeige: aktuelle Mission und Aufgabe aus JSON, die nächste Aufgabe folgt nach Flag** | [spielablauf.md](../story/game/spielablauf.md), Fabian 2026-12-13 | **neu**, wartet: 31 Missionen, 77 Aufgaben, keine Nebenaufgaben (Vorschlag, KI) |
| **Anzeige für Splitter außerhalb des Inventars** | P-R01, Fabian 2026-12-23 | gebaut (FA-G-16) |
| **Nahansicht mit Puzzle: Stücke frei drehen und schieben, beim Kleben prüfen, je nach Ergebnis (richtig oder falsch) laufen andere Effekte. Stücke und Ziel aus SVG und JSON** | K1-R01, Fabian 2026-12-23 | teilweise: Stücke legen und drehen, prüfen und Effekte gehen als [Brett](../../architektur/asset-vertrag/brett.md) mit Papierstreifen (FA-E-62). In 3D liegen die Stücke als echte Dinge auf einem Tisch ([Brett im Raum](../../../engine3d/docs/vertrag/brett.md)). Eigene Bilder aus SVG fehlen noch |
| **Minispiel im Takt: Blasen steigen in einem Muster auf, der Klick muss passen, Muster wechselt, Fehler lassen einen Füllstand steigen. Muster und Toleranz aus JSON** | K1-R03, Fabian 2026-12-23 | gebaut: [Zeitspiel](../../architektur/asset-vertrag/zeitspiel.md) der Art Takt (FA-E-63), am Kessel in Kapitel 1 im Spiel. Die Auswahl von vorher bleibt als Fassung ohne Zeitdruck (FA-E-85) |
| **Minispiel Zuschauen und Rufen: Eine Figur macht Fehler, der Spieler wählt rechtzeitig den passenden Ruf** | K1-R03, Fabian 2026-12-23 | gebaut: [Zeitspiel](../../architektur/asset-vertrag/zeitspiel.md) der Art Rufen (FA-E-64), am Kessel in Kapitel 1 im Spiel. Die Auswahl von vorher bleibt als Fassung ohne Zeitdruck (FA-E-85) |
| **Lichtstand eines Gegenstands: sinkt bei jedem falschen Regal, an Lampen wieder voll, bei null Effekte (zurück zum Eingang). Sichtbar als Helligkeit im Raum** | K1-R04, Fabian 2026-12-23, geändert 2026-12-27 | teilweise gebaut, die Lampen folgen in #729. Bedarf steht fest. Mit Flags nur umständlich möglich, die Engine hat keine Zähler |
| **Sanduhr: sichtbare Zeit läuft in der Zeit des Kerns ab, bei null Effekte. Steht in Gesprächen und Menüs still (Vorschlag, KI)** | K1-R05, Fabian 2026-12-23 | gebaut: Sanduhren stehen in `content/clocks/` (FA-E-65), die der Prüfung samt Bild und Rätsel im Prüfungssaal. Das Kontextmenü hält sie nicht an, die übrigen Menüs schon |
| **Minispiel Brauen: Hitze regeln und Zutaten im richtigen Moment hineingeben, Feuer ruhig oder flackernd je nach Flag, Schwierigkeit je nach Flag, Überkochen führt zum Neustart. Kann sich den Kessel mit dem Takt-Minispiel teilen (Vorschlag, KI)** | K1-R06, Fabian 2026-12-23 | Story FA-E-66 vorgeschlagen |
| **Waage: Gegenstände auflegen und wieder wegnehmen, jeder hat einen Wert, die Waage zeigt den Stand. Bei Gleichstand Effekte. Werte aus JSON** | K1-R08, Fabian 2026-12-23 | gebaut (FA-E-67): Auflegen, Herunternehmen, Gleichstand und zu viel stehen in `content/scales/`. Im Zimmer legt Vita ihre Dinge selbst auf, und der Balken folgt dem Gewicht |
| **Zuordnen: Sätze auf Ziele im Raum ziehen (Betten), prüfen, ob alles stimmt, dann Effekte. Sätze wiederholbar, Stimmen ohne Namen und Farbe** | K2-R02, Fabian 2026-12-27 | gebaut: [Brett](../../architektur/asset-vertrag/brett.md) mit Plätzen an Klickzielen (FA-E-68) |
| **Handlungszähler: Jede Handlung des Spielers lässt eine Figur eine Station weiterrücken, an der letzten Station Effekte (Szene neu). Welche Befehle zählen, steht im JSON** | K2-R03, Fabian 2026-12-27 | gebaut: Effekt `advance` mit Stationen in `content/counters/` (FA-E-69) |
| **Ordnen: Zeichen auf verschiedenen Höhen in die Reihenfolge einer Melodie bringen. Die Melodie ist hörbar und als Linie sichtbar, Reihenfolge aus JSON** | K2-R04, Fabian 2026-12-27 | teilweise: Ordnen geht als [Brett](../../architektur/asset-vertrag/brett.md) (FA-E-70). Hörbare Melodie und Linie fehlen noch |
| **Wächter: Eine Figur verlässt nach einem Ereignis (Fackel aus) ihren Platz, stellt den alten Zustand wieder her und geht zurück. Entdeckt sie die Spielfigur, laufen Effekte (zurück zum Anfang)** | K2-R05, Fabian 2026-12-27 | gebaut: [Schrittrunde](../../architektur/asset-vertrag/schrittrunde.md) mit der Regel `post` (FA-E-71). Das Rätsel selbst folgt |
| **Rundgang: Eine Figur geht eine feste Strecke ab, beseitigt Störungen auf ihrem Weg in fester Dauer und verhält sich an der letzten Station je nach Verspätung anders** | K2-R06, Fabian 2026-12-27 | gebaut: [Schrittrunde](../../architektur/asset-vertrag/schrittrunde.md) mit der Regel `walk` (FA-E-72). Das Rätsel selbst folgt |
| **Geräusche mit Richtung und Lautstärke im dunklen Raum, jedes auch als Text sichtbar** | K2-R07, Fabian 2026-12-27 | Story FA-E-73 vorgeschlagen |
| **Karte zum Wegplanen: Stationen, an denen man Helfer einsetzt. Zur Wahl stehen nur Gerettete, passt einer nicht, sagt er es. Je Station folgt die Abkürzung oder der Umweg. Stationen und Helfer aus JSON** | K3-R03, Fabian 2026-12-27 | gebaut: [Brett](../../architektur/asset-vertrag/brett.md#karte-zum-wegplanen) mit `rule: "plan"` (FA-E-74). Das Rätsel selbst folgt. Der Zeitdruck danach läuft in Schritten, mit dem Handlungszähler aus K2-R03 |
| **Fremder Text, der unabhängig von der Splitterzahl immer lesbar ist, in der Farbe des Meteors** | K3-R01, Fabian 2026-12-27 | Story FA-E-75 vorgeschlagen. Bedarf steht fest. Ausnahme zu EN-23 |
| Zwei Enden im Lösbarkeitstest, Lösbarkeit ohne Splitter | EN-07, EN-12, P-02 | wartet |

## Regeln für Anforderungen

- Splitter berühren FA-G-06 (unbegrenzte Ressourcen) und FA-G-07 (begrenzte Questgegenstände). Splitter liegen nicht im Inventar, sie haben eine eigene Anzeige *(Fabian, aus einem KI-Vorschlag, 2026-12-23)*. Kein Rezept darf einen Splitter brauchen.
- Neue Anforderungen erfüllen die Qualitätskriterien: „Das System muss …“, eine Anforderung pro Zeile, messbar ([Vorgaben](../../vorgaben-modul.md#qualitätskriterien)).
- Issues aus Anforderungen nach [Issues aus Anforderungen](../../prozess/issues-aus-anforderungen.md), mit Vorschau für den PO.
