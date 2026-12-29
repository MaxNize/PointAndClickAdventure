# Nicht-funktionale Anforderungen
Teil des [Anforderungskatalogs](../03-anforderungen.md).

## Akzeptanz

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| NF-A-01 | Browser | Spieler | Das System muss in jeder Browser-Engine der Playwright-Testmatrix lauffähig sein. | E2E-Suite grün in Chromium, Firefox, WebKit (Desktop-Profile). |
| NF-A-02 | Fenstergröße | Spieler | Das System muss jeden Raum ab einer Fensterbreite von 1280 px vollständig ohne Scrollen darstellen. | Playwright bei 1280 × 720 px: Raum-SVG liegt vollständig im Viewport, 0 Scrollbalken. |

## Verlässlichkeit

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| NF-V-01 | Inhalt konsistent | Spieler | Das System muss nur Spielinhalte ausliefern, deren ID-Verweise vollständig auflösbar sind. | Content-Validator: Zod-Schemas plus Verweisprüfung (Zielräume der Ausgänge, Figur-, Gegenstands- und Animations-IDs, `hotspot-`-IDs zwischen SVG und JSON, Rezepte erzeugen keine Questgegenstände): 0 Fehler. Der Validator hat eigene Tests mit fehlerhaften Dateien. |
| NF-V-02 | Lösbarkeit | Spieler | Das System muss das Spiel über den hinterlegten Lösungsweg vom Start bis zum Ende spielbar halten. | Headless-Test spielt den Lösungsweg gegen die Spiellogik ab: Endzustand erreicht. |
| NF-V-03 | Spielstand | Spieler | Das System muss einen gespeicherten Spielstand nach dem Neuladen der Seite unverändert wiederherstellen. | E2E-Test: speichern, neu laden, laden. Abweichende Zustandsfelder: 0. |
| NF-V-04 | Fehlerraum | Spieler | Das System muss bei einer ungültigen Raumdefinition weiterlaufen. | E2E-Test mit ungültiger Test-Raumdefinition: Fehlerraum wird angezeigt, 0 unbehandelte Fehler in der Konsole (Architektur N-04). |
| NF-V-05 | Umfang Räume | Team | Das System muss mindestens 3 Räume enthalten. | Content-Validator zählt die Raumdefinitionen: ≥ 3. |
| NF-V-06 | Umfang Meilensteine | Team | Das System muss mindestens 3 Meilensteine enthalten. | Content-Validator zählt die Meilenstein-Flags: ≥ 3. |
| NF-V-07 | Umfang Rätsel | Team | Das System muss mindestens 3 Rätsel enthalten. | Content-Validator zählt die Rätsel: ≥ 3, davon mindestens 1 mit Alchemiegegenstand (FA-G-02) und 1 mit Information (FA-G-08). |
| NF-V-08 | Umfang Rezepte | Team | Das System muss mindestens 3 herstellbare Rezepte enthalten. | Content-Validator zählt die Rezepte: ≥ 3. |
| NF-V-09 | Umfang Questgegenstände | Team | Das System muss mindestens 2 Questgegenstände enthalten. | Content-Validator zählt die Questgegenstände: ≥ 2. |
| NF-V-10 | Umfang Kapitel | Team | Das System muss mindestens 3 Kapitel enthalten. | Content-Validator zählt die Kapitel: ≥ 3. Zählregel offen, bis der Asset-Vertrag Kapitel definiert. |

## Effizienz

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| NF-E-01 | Ladezeit | Spieler | Das System muss den Startraum mit einem Largest Contentful Paint von höchstens 2,5 s anzeigen. | Lighthouse, Desktop-Profil, Median aus 3 Läufen: ≤ 2,5 s (Startwert). |
| NF-E-02 | Bildrate | Spieler | Das System muss im Referenzraum mindestens 60 Bilder pro Sekunde darstellen. | Median über 30 s in den Chrome DevTools auf einem Lenovo Yoga 7 2-in-1 14AKP10 bei 1920×1080 (Architektur N-06). Manuelle Messung vor jedem Release, kein CI-Gate. |
| NF-E-03 | Raumwechsel | Spieler | Das System muss einen Raumwechsel in unter 1 Sekunde abschließen. | Playwright, Chromium Desktop-Profil, Assets des Zielraums bereits geladen, keine Drosselung: Zeit vom Klick auf den Ausgang bis zur Darstellung des Zielraums, Median aus 5 Läufen < 1 s (Architektur N-07, Messbedingungen Startwert). |

## Wartbarkeit

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| NF-W-01 | Erweiterbarkeit | Team | Das System muss neue Räume ohne Änderung am TypeScript-Quellcode aufnehmen. | CI bindet einen Testraum nur aus SVG- und JSON-Dateien ein und lädt ihn: 0 geänderte `.ts`/`.tsx`-Dateien (Architektur N-01). |
| NF-W-02 | Architektur | Team | Das System muss die Spiellogik in `src/engine/core` ohne Browser-Abhängigkeiten ausführbar halten. | ESLint-Regeln für `src/engine/core` verbieten Importe von `react`, `react-dom`, `gsap` und die Globals `window`, `document`, `localStorage`, `fetch`: 0 Verstöße (Architektur N-11). |
| NF-W-03 | Testabdeckung | Team | Das System muss in der Spiellogik eine Zeilenabdeckung von mindestens 90 % erreichen. | Coverage-Lauf: ≥ 90 % (Startwert, PflanzenDex QG-T1). Schwelle wird nur angehoben. |
| NF-W-04 | Komplexität | Team | Das System muss die zyklomatische Komplexität jeder Funktion auf höchstens 10 begrenzen. | ESLint `complexity`: 0 Funktionen über 10 außerhalb der Ausnahmeliste `tools/lint/ausnahmen.json`. Die Liste enthält 0 Einträge, die auf `main` fehlen oder dort niedriger sind (Startwert, PflanzenDex). |
| NF-W-05 | Dateigröße | Team | Das System muss jede Quelldatei auf höchstens 200 Zeilen begrenzen. | ESLint `max-lines` (Tests ausgenommen): 0 Verstöße außerhalb der Ausnahmeliste `tools/lint/ausnahmen.json`. Die Liste enthält 0 Einträge, die auf `main` fehlen oder dort niedriger sind (Startwert, PflanzenDex QG-C2). |
| NF-W-06 | Duplikate | Team | Das System muss den Anteil duplizierter Quellzeilen auf höchstens 1 % begrenzen. | jscpd über `src/`: ≤ 1 % (Startwert, PflanzenDex QG-K5). Der Wert sinkt nur. |
| NF-W-07 | Abhängigkeiten | Team | Das System muss ohne ungenutzte Abhängigkeiten auskommen. | knip: 0 ungenutzte Pakete in `package.json` (PflanzenDex QG-C7). |
| NF-W-08 | Formatierung | Team | Das System muss jede Quelldatei einheitlich formatiert halten. | Prettier `--check` im Gate-Lauf über alle Quelldateien (erzeugte Dateien ausgenommen): 0 Abweichungen und 0 Zeilen über 160 Zeichen (Startwert). |
| NF-W-09 | Typstrenge | Team | Das System muss jeden Zugriff per Index oder Schlüssel als möglicherweise undefiniert prüfen. | Typprüfung jeder `tsconfig` der Anwendung mit `noUncheckedIndexedAccess: true`: 0 Fehler. |
