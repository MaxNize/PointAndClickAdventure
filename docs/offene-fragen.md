# Offene Fragen

Erledigte Fragen wandern mit Datum in die [Entscheidungen](entscheidungen.md).

## Rückfragen an den Dozenten
- [ ] Welche Rolle hat die Hochschule im Projekt (Vorgaben, Prüfungsordnung, Abnahme)? (SH-03)
- [ ] Wie müssen wir KI-Nutzung kennzeichnen? Bis zur Antwort: Abschnitt „KI-Beteiligung“ in der PR-Vorlage.

## Team (aus dem GRPI-Modell, 2026-12-01)
- [ ] **MVP:** Was gehört zum Minimum Viable Product, und in welchem Sprint steht es? Die README nennt eine Sprint-Roadmap „inkl. MVP“. Vorschlag: der Sprint-Ziel-Satz „Zwei Räume, Figur läuft“ (Sprint 4) ist der erste spielbare Stand, das MVP ist ein Raum bis zum Ende lösbar. Entscheidung PO und Creative.
- [ ] **KPIs:** Die README verlangt Messgrößen zu den Projektzielen. Bisher gibt es nur den Burndown. Vorschlag: Aufwand „Fertig“ je Sprint, Anteil der Anforderungen mit grünem Gate, offene Bugs.
- [ ] **Weekly:** Wann und wie lange? Bisher nicht im [Entwicklungsprozess](prozess/entwicklungsprozess.md).
- [ ] **Sprintlänge:** „von einer bis zur nächsten Unterrichtseinheit“. Passen die Sprintdaten am Board (7, 14, 28, 14, 21, 7, 12 Tage) zu den Unterrichtsterminen?

## Modul
- [ ] Abgabetermine (Zwischen- und Endabgabe). Endabgabe laut GRPI: 09.03.2027, entspricht dem Ende von Sprint 8. Zwischenabgabe offen.
- [ ] Bewertungskriterien und Abgabeform

## Produkt
- [ ] Spielkonzept: Setting, Ton, Länge, erstes Release. FA-Vorgabe (mind. 15) ist mit 50 erfüllt.
- [ ] Projektsteckbrief: Projektname, Ziel, Abgrenzung

## Rückfragen an Creative (Fabian, Benedict)
- [ ] **Meilenstein:** Was ist ein Meilenstein? Vorschlag: ein benanntes Flag im Lösungsweg, das die Engine beim Lösen eines Rätsels setzt (FA-G-03). Der [Asset-Vertrag](architektur/asset-vertrag/gegenstand.md#rezept) nimmt das bis zur Antwort an (Issue #71).
- [ ] **Ressourcen:** Wenn sie unbegrenzt sind (FA-G-06), sind sie dann Inventargegenstände, oder reicht ein freigeschaltetes Rezept? Annahme im Asset-Vertrag: keine Inventargegenstände, Zutaten nur als Text im Rezeptbuch (Issue #76).
- [ ] **Verbrauch:** Wird ein Alchemiegegenstand beim Einsetzen verbraucht? Wird ein Questgegenstand beim Einsetzen verbraucht, und kann man ihn danach erneut erhalten (FA-G-07)? Der Asset-Vertrag lässt das je Einsatzort offen (`removeItem`). Annahme: Die Höchstmenge gilt für den Bestand im Inventar.
- [ ] **Ungültige Kombination:** Bekommt der Spieler eine Rückmeldung, z. B. einen Text der Figur (FA-G-04)? Annahme im Asset-Vertrag: der Standardtext `defaults.combine` aus `game.json`.

- [ ] **Artstyle:** Trägt Creative den Vorschlag „Scherenschnitt im Dämmerlicht“ mit ([Artstyle](creative/guides/artstyle.md), Issue #1)?

## Rückfragen an die Architektur (Lars, Benedict)
- [ ] **Strukturgates (EP-25, EP-26):** Wollen Lars und Benedict die Grenze von 5 je Ordner? 16 Ordner liegen heute darüber (u. a. `tools/check/docs` mit 18 Dateien, `src/engine/render` mit 13, `docs/creative/guides/artstyle` mit 16). Vorschlag: Baseline, damit nur neue Verstöße zählen. Und: Gibt es in `src/engine/render` schon Komponenten für EP-26, oder entsteht die Regel zu früh?
- [ ] **Umfang zählen (NF-V-05 bis NF-V-10):** Woran erkennt der Content-Validator ein Rätsel, einen Meilenstein und vor allem ein **Kapitel**? Ein Meilenstein ist laut Asset-Vertrag ein Flag. „Kapitel“ gibt es im Inhaltsformat noch nicht (Vorschlag: Feld in `game.json`). Bis zur Antwort ist die Zählregel von NF-V-10 offen.
- [ ] **NF-E-03, Messbedingungen:** Vorschlag steht im Kriterium (Assets geladen, ungedrosselt, Median aus 5 Läufen). Architektur bestätigt?
- [ ] **NF-E-02, Gate:** Die Bildrate wird manuell gemessen. Zusätzlich ein CI-Näherungswert (Playwright-Trace mit CPU-Drosselung, Frame-Zeit)?
- [ ] **Vollständige N-Liste:** N-02, N-03, N-05, N-08 bis N-10 fehlen noch.

Beantwortet 2026-11-19 (siehe [Entscheidungen](entscheidungen.md)):
- Inhaltsformat für Gegenstände: im [Asset-Vertrag](architektur/asset-vertrag/gegenstand.md), Entwurf
- FA-E-07-Einheit (viewBox-Einheiten) und Klick außerhalb der Fläche: im Katalog (FA-E-07, FA-E-09)
- E-Liste: als Architektur-Liste erarbeitet, im Katalog als FA-E-02 bis FA-E-22
- `content/` als Wurzel

## Asset-Vertrag und Werkzeuge
- [ ] **Spike Claude Design:** Erzeugt Claude Design eine einzelne SVG ohne `<style>`, `<text>`, `<image>`? Bleiben IDs und `data-part` erhalten? Ergebnis in den [Asset-Vertrag](architektur/asset-vertrag/README.md#spike-claude-design), danach Status „verbindlich“.
- [ ] **Abstimmung Schema:** Der Asset-Vertrag ist der Schema-Entwurf aus Issue #69. Abstimmung mit Fabian und Ivan steht aus.
- [ ] **Ton und Musik:** Spätere Erweiterung des Vertrags. Würde NF-W-01 über SVG und JSON hinaus erweitern.
- [ ] **Flags:** In v1 nur boolesch. Reicht das für die Rätsel aus dem Spielkonzept, oder braucht es Zähler?

## Technik
- [ ] Rulesets auf GitHub einrichten: EP-02, EP-03 und EP-04 stehen im Ruleset `main` ([Ruleset](architektur/gates.md#github-ruleset)), EP-11 als Zuordnung in `.github/CODEOWNERS`, die erst nach dem Merge auf `main` wirkt. Ein Admin muss die Datei noch einspielen und mit Test-PRs nachweisen (Stand 2026-12-06: nicht eingespielt). EP-03 verlangt seit 2026-12-01 kein Approval mehr
- [ ] Agenten-Werkzeug: bestimmt die Umsetzung von EP-12 und EP-15
- [ ] Speicherort der Spielstände: Browser oder Server (NF-V-03). Ein Server würde die nicht übernommenen Gates wieder relevant machen.
- [ ] Claim gegen Doppelarbeit: bei 7 Personen plus Agenten wahrscheinlich nötig

## Mit dem Team bestätigen
- [ ] Zusage: 22 NF, 50 FA, 26 EP
- [ ] Im Planning am 26.11. prüfen, ob der Umfang von 49 FA im Semester realistisch ist (Qualitätskriterium 5). Die Vorschläge der Architektur und aus Issue #78 stehen seit 2026-11-21 im Katalog.
- [ ] Akzeptanz-Vorschläge NF-A-01 (Browser) und NF-A-02 (ab 1280 px Fensterbreite) bestätigen
- [ ] Personas P-01 bis P-03 als Arbeitsgrundlage, dazu der Vorschlag P-04 Creative ([Autoren-Workflow](architektur/autoren-workflow.md#persona-vorschlag-p-04))
