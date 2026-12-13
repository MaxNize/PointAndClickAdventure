# Anforderungen

Schritt 3 der Voranalyse. Herkunft jeder Anforderung: [Personas](02-personas.md) (Abdeckung), [Engine-Konzept](../architektur/engine-konzept.md) (Architektur), [Gegenstände](../creative/story/game/gegenstaende.md) (Creative) und [Quellen](../quellen.md) (Referenzprojekte).

## Grundsätze

- **Web App für den Desktop-Browser, agentic first:** Kein Smartphone, keine Responsiveness, Barrierefreiheit ist kein Ziel. Agenten schreiben Code und Inhalte. Menschen setzen Ziele, prüfen, geben frei.
- **Jede Anforderung ist ein Gate:** Ein Skript prüft das Akzeptanzkriterium. Rot blockiert den Merge.
- **Startwerte** (markiert) stammen aus Referenz-Repos oder Google-Schwellen. Sie werden nach der ersten Messung fest und danach nur verschärft.
- **Stack** laut [Engine-Konzept](../architektur/engine-konzept.md): React, TypeScript, Vite, SVG-Räume, Zod, GSAP. Prüfwerkzeuge: Vitest, Playwright, Lighthouse, ESLint, jscpd, knip.

**Begriffe:** *Spiellogik* = `src/engine/core`, reines TypeScript mit Zustand und Regeln. *Spielinhalt* = Räume, Figuren, Gegenstände, Animationen, Dialoge, Lösungsweg als SVG- und JSON-Dateien unter `content/`. *Gate-Lauf* = `make ci`, lokal und in der CI gleich. *Nutzerrolle*: Systemrollen Spieler und Entwickler, Projektrollen Team, Architekt und Agent (siehe [Stakeholder und Rollen](01-stakeholder-und-rollen.md)). In Teil 3 meint „System“ das Repository mit seiner Pipeline. **Umfang der Zusage:** 22 NF, 69 FA (29 Engine, 14 Gegenstände, 26 Entwicklungsmodus), 26 Prozess-Gates. Die Vorgabe von mindestens 15 FA ist erfüllt.

## 1. Nicht-funktionale Anforderungen

### Akzeptanz

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| NF-A-01 | Browser | Spieler | Das System muss in jeder Browser-Engine der Playwright-Testmatrix lauffähig sein. | E2E-Suite grün in Chromium, Firefox, WebKit (Desktop-Profile). |
| NF-A-02 | Fenstergröße | Spieler | Das System muss jeden Raum ab einer Fensterbreite von 1280 px vollständig ohne Scrollen darstellen. | Playwright bei 1280 × 720 px: Raum-SVG liegt vollständig im Viewport, 0 Scrollbalken. |

### Verlässlichkeit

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

### Effizienz

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| NF-E-01 | Ladezeit | Spieler | Das System muss den Startraum mit einem Largest Contentful Paint von höchstens 2,5 s anzeigen. | Lighthouse, Desktop-Profil, Median aus 3 Läufen: ≤ 2,5 s (Startwert). |
| NF-E-02 | Bildrate | Spieler | Das System muss im Referenzraum mindestens 60 Bilder pro Sekunde darstellen. | Median über 30 s in den Chrome DevTools auf einem Lenovo Yoga 7 2-in-1 14AKP10 bei 1920×1080 (Architektur N-06). Manuelle Messung vor jedem Release, kein CI-Gate. |
| NF-E-03 | Raumwechsel | Spieler | Das System muss einen Raumwechsel in unter 1 Sekunde abschließen. | Playwright, Chromium Desktop-Profil, Assets des Zielraums bereits geladen, keine Drosselung: Zeit vom Klick auf den Ausgang bis zur Darstellung des Zielraums, Median aus 5 Läufen < 1 s (Architektur N-07, Messbedingungen Startwert). |

### Wartbarkeit

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| NF-W-01 | Erweiterbarkeit | Team | Das System muss neue Räume ohne Änderung am TypeScript-Quellcode aufnehmen. | CI bindet einen Testraum nur aus SVG- und JSON-Dateien ein und lädt ihn: 0 geänderte `.ts`/`.tsx`-Dateien (Architektur N-01). |
| NF-W-02 | Architektur | Team | Das System muss die Spiellogik in `src/engine/core` ohne Browser-Abhängigkeiten ausführbar halten. | ESLint-Regeln für `src/engine/core` verbieten Importe von `react`, `react-dom`, `gsap` und die Globals `window`, `document`, `localStorage`, `fetch`: 0 Verstöße (Architektur N-11). |
| NF-W-03 | Testabdeckung | Team | Das System muss in der Spiellogik eine Zeilenabdeckung von mindestens 90 % erreichen. | Coverage-Lauf: ≥ 90 % (Startwert, PflanzenDex QG-T1). Schwelle wird nur angehoben. |
| NF-W-04 | Komplexität | Team | Das System muss die zyklomatische Komplexität jeder Funktion auf höchstens 10 begrenzen. | ESLint `complexity`: 0 Funktionen über 10 (Startwert, PflanzenDex). |
| NF-W-05 | Dateigröße | Team | Das System muss jede Quelldatei auf höchstens 200 Zeilen begrenzen. | ESLint `max-lines` (Tests ausgenommen): 0 Verstöße (Startwert, PflanzenDex QG-C2). |
| NF-W-06 | Duplikate | Team | Das System muss den Anteil duplizierter Quellzeilen auf höchstens 1 % begrenzen. | jscpd über `src/`: ≤ 1 % (Startwert, PflanzenDex QG-K5). Der Wert sinkt nur. |
| NF-W-07 | Abhängigkeiten | Team | Das System muss ohne ungenutzte Abhängigkeiten auskommen. | knip: 0 ungenutzte Pakete in `package.json` (PflanzenDex QG-C7). |

**Zusammenhang:** Inhalte kommen nur als SVG und JSON ins Spiel (NF-W-01). Agenten und Creative können sie ändern, ohne Code anzufassen. NF-V-01 und NF-V-02 beweisen danach in jedem Lauf, dass das Spiel konsistent und lösbar bleibt. NF-V-04 fängt zur Laufzeit ab, was trotzdem durchrutscht. Das alles läuft im Gate ohne Browserstart, weil die Spiellogik ohne Browser läuft (NF-W-02).

## 2. Funktionale Anforderungen

### 2.1 Engine

Aus dem [Engine-Konzept](../architektur/engine-konzept.md) der Architektur. Die Nummern folgen der Architektur-Liste E-01 bis E-22. Unit-Tests laufen gegen den Kern, E2E-Tests im Referenz-Testraum. *Einheit* = viewBox-Einheit des Raums. *Akteur*, *Interaktionsziel*, *Prop*, *Anker*, *Basislinie*: siehe [Asset-Vertrag](../architektur/asset-vertrag/README.md#begriffe). FA-E-25 bis FA-E-30 stammen aus Issue #269, FA-E-30 wendet die Zeichenreihenfolge aus FA-E-02 auf Props an.

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| FA-E-01 | Raum laden | Spieler | Das System muss Räume aus einer JSON-Raumdefinition laden. | E2E-Test: Alle Ebenen des Testraums werden angezeigt. |
| FA-E-02 | Zeichenreihenfolge | Spieler | Das System muss alle Elemente zwischen Hinter- und Vordergrundebene nach ihrer Basislinie sortiert zeichnen. | Unit-Test: Zeichenreihenfolge im Testraum aufsteigend nach Basislinie, 0 Abweichungen. E2E-Test: Figur mit Fußpunkt unter der Basislinie einer Mittelebene liegt im DOM nach dieser Ebene. |
| FA-E-03 | Spielstart | Spieler | Das System muss ein neues Spiel im Startraum aus `game.json` beginnen. | E2E-Test: Nach dem Start ist `startRoom` aktiv, die Spielfigur steht höchstens 2 Einheiten vom Spawn `startSpawn` entfernt. |
| FA-E-04 | Platzierung | Spieler | Das System muss jeden sichtbaren Akteur an seiner Position aus der Raumdefinition anzeigen. | E2E-Test: Anker jedes Akteurs im Testraum höchstens 2 Einheiten von der Position entfernt. Akteure mit nicht erfüllter `visibleIf`-Bedingung: 0 angezeigt. |
| FA-E-05 | Hotspots | Spieler | Das System muss SVG-Elemente mit ID-Präfix `hotspot-` als Interaktionsziele registrieren. | E2E-Test: Ein Rechtsklick auf jedes `hotspot-`-Element des Testraums öffnet das Kontextmenü genau dieses Hotspots. |
| FA-E-06 | Kontextmenü | Spieler | Das System muss bei Rechtsklick auf ein Interaktionsziel ein Kontextmenü mit dessen Verben anzeigen. | E2E-Test je Interaktionsziel im Testraum: Einträge = „Ansehen“ + definierte Verben + Gegenstands-Eintrag bei nichtleerem Inventar. Auswahl eines Eintrags führt dessen Effekte aus. |
| FA-E-07 | Laufen | Spieler | Das System muss die Spielfigur nach einem Klick auf die begehbare Fläche zum Zielpunkt bewegen. | Endposition höchstens 2 Einheiten vom Klickpunkt entfernt. |
| FA-E-08 | Wegsuche | Spieler | Das System muss die Spielfigur auf einem Weg innerhalb der begehbaren Fläche führen. | Unit-Test mit Polygonen mit und ohne Löcher: 0 Wegsegmente außerhalb der Fläche. |
| FA-E-09 | Klick außerhalb | Spieler | Das System muss die Spielfigur nach einem Klick außerhalb der begehbaren Fläche zum nächstgelegenen Punkt der Fläche bewegen. | Unit-Test: Endposition höchstens 2 Einheiten vom nächstgelegenen Randpunkt entfernt. |
| FA-E-10 | Tiefenskalierung | Spieler | Das System muss die Spielfigur abhängig von ihrer y-Position skalieren. | Unit-Test: Abweichung vom Sollwert an oberem und unterem Rand der begehbaren Fläche höchstens 1 %. |
| FA-E-11 | Ansicht | Spieler | Das System muss die Ansicht einer laufenden Figur aus ihrer Laufrichtung wählen. | Unit-Test mit 8 Richtungen: Ansicht und Spiegelung wie im Engine-Konzept, 0 Abweichungen. |
| FA-E-12 | Figurenanimation | Spieler | Das System muss für jede Figur die Animation ihres aktuellen Zustands abspielen. | E2E-Test: stehen → `idle`, laufen → `walk`, sprechen → `talk`. Die Transforms der animierten Teile ändern sich innerhalb von 500 ms. |
| FA-E-13 | – | – | gestrichen, die Funktion „Aufnehmen“ steht unter FA-G-09 (Issue #78). | – |
| FA-E-14 | Gegenstand anwenden | Spieler | Das System muss einen Inventar-Gegenstand auf ein Interaktionsziel anwenden. | Unit-Test: Mit Eintrag in `useItem` bzw. `give` laufen dessen Effekte, ohne Eintrag erscheint der Standardtext aus `game.json`. Deckt den Mechanismus hinter FA-G-02 und FA-G-08. |
| FA-E-15 | Kombinieren | Spieler | Das System muss zwei Inventar-Gegenstände kombinieren. | Unit-Test: Beide Reihenfolgen führen dieselben Effekte aus. Ohne Eintrag erscheint der Standardtext, alle Gegenstände bleiben unverändert (vgl. FA-G-04). |
| FA-E-16 | Raumwechsel | Spieler | Das System muss beim Anklicken eines Ausgang-Hotspots den verknüpften Zielraum laden. | E2E-Test: Die Figur erscheint am definierten Eintrittspunkt. |
| FA-E-17 | Bedingungen | Spieler | Das System muss eine bedingte Aktion nur bei erfüllter Bedingung ausführen. | Unit-Test je Bedingungstyp (`flag`, `hasItem`, `not`, `all`, `any`): erfüllt → `then`, nicht erfüllt → `else`, 0 Abweichungen. |
| FA-E-18 | Sprechtext | Spieler | Das System muss Sprechtext über der sprechenden Figur anzeigen. | E2E-Test: Textblase liegt oberhalb der Figur, Anzeigedauer nach Formel aus `game.json` ± 100 ms. |
| FA-E-19 | Dialog | Spieler | Das System muss Dialoge aus einer Dialogdefinition abspielen. | Unit-Test mit Testdialog: angebotene Optionen = Optionen mit erfüllter Bedingung. Die Auswahl folgt `next`, `end` beendet den Dialog. |
| FA-E-20 | Zwischensequenz | Spieler | Das System muss Zwischensequenzen ohne Spielereingabe abspielen. | Unit-Test: Schritte in Reihenfolge, Befehle außer `skip` während der Sequenz verworfen. Nach `skip` ist der Zustand gleich dem nach vollständigem Ablauf. |
| FA-E-21 | Speichern | Spieler | Das System muss den Spielstand im Ruhezustand im Browser speichern. | E2E-Test: Gespeicherter Zustand besteht die Schemaprüfung mit 0 Fehlern. Speichern während eines Dialogs liefert `save.busy`. |
| FA-E-22 | Spielende | Spieler | Das System muss nach dem Effekt `endGame` den Endbildschirm anzeigen. | E2E-Test ab Testzustand vor dem Ende: Endbildschirm sichtbar, Klicks auf den Raum lösen 0 Befehle aus. |
| FA-E-23 | Raumteile | Spieler | Das System muss jedes Raumteil mit `visibleIf` nur anzeigen, solange seine Bedingung erfüllt ist. | E2E-Test im Testraum: Nach Setzen des Flags wechselt die Anzeige innerhalb von 100 ms, angezeigte Teile mit nicht erfüllter Bedingung: 0. |
| FA-E-24 | Raumanimation | Spieler | Das System muss jede Raumanimation in Schleife abspielen, solange ihr Teil sichtbar ist. | E2E-Test: Transform oder Deckkraft jedes animierten Teils ändert sich innerhalb von 500 ms. Ausgeblendete Teile: 0 laufende Animationen. |
| FA-E-25 | Props laden | Team | Das System muss Props aus `content/props/<kategorie>/<id>/` mit jedem Kategorienamen nach der ID-Regel laden. | Validator-Test mit Props in 2 Kategorien: Anzahl geladener Props = Anzahl Prop-Ordner, 0 Fehler. Je Testfall (fehlendes Pflichtfeld in `prop.json`, fehlende `prop.svg`, 0 oder 2 Elemente mit `data-part="anchor"` in `prop.svg`, Kategoriename gegen die ID-Regel): genau 1 Fehler mit Fehlercode. |
| FA-E-26 | Prop-ID eindeutig | Team | Das System muss eine Prop-ID, die in mehr als einer Kategorie vorkommt, mit dem Fehlercode `prop.id-duplicate` melden. | Validator-Test mit derselben Prop-ID in 2 Kategorien: genau 1 Fehler `prop.id-duplicate`, die Meldung nennt beide Pfade. Verschiedene IDs in 2 Kategorien: 0 Fehler dieses Codes. |
| FA-E-27 | Prop-Verweise | Team | Das System muss jede Prop-Platzierung in `room.json`, deren Prop-ID es nicht gibt, mit dem Fehlercode `content.ref-missing` melden. | Validator-Test mit 1 Platzierung auf eine nicht vorhandene Prop-ID: genau 1 Fehler `content.ref-missing` mit Feldpfad `props.0`. Platzierungen vorhandener Props: 0 Fehler. |
| FA-E-28 | Props platzieren | Spieler | Das System muss jeden Prop an seiner Position und in seiner Ausrichtung aus `room.json` anzeigen, solange seine `visibleIf`-Bedingung erfüllt ist. | E2E-Test im Raum `testraum` des Testinhalts: Anker jedes angezeigten Props höchstens 2 Einheiten von der Position entfernt. Waagerechte Skalierung eines Props mit `flip: true` negativ, ohne `flip` positiv, Abweichungen: 0. Nach Setzen des Flags wechselt die Anzeige innerhalb von 100 ms, angezeigte Props mit nicht erfüllter Bedingung: 0. |
| FA-E-29 | Prop-Tiefe | Spieler | Das System muss jeden Prop abhängig von der y-Position seiner Platzierung skalieren. | Unit-Test: Die Skalierung eines Props bei `depth.far.y` und bei `depth.near.y` weicht höchstens 1 % vom `scale` des jeweiligen Tiefenpunkts ab. |
| FA-E-30 | Prop-Verdeckung | Spieler | Das System muss jeden Prop nach der Basislinie seiner Platzierung zwischen Mittelebenen und Akteure einsortiert zeichnen. | E2E-Test im Raum `testraum` des Testinhalts: Die Spielfigur mit Fußpunkt unter der Basislinie eines Props liegt im DOM nach dem Prop, mit Fußpunkt darüber davor. |

### 2.2 Gegenstände

Von Creative, Begriffe und Änderungen am Wortlaut: [Gegenstände](../creative/story/game/gegenstaende.md). FA-G-09 bis FA-G-11 stammen aus Issue #78, FA-G-12 bis FA-G-14 aus Issue #269.

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| FA-G-01 | Herstellen | Spieler | Das System muss dem Spieler ermöglichen, mithilfe des Rezeptbuchs Alchemiegegenstände herzustellen. | Wählt der Spieler ein freigeschaltetes Rezept, erscheint der zugehörige Alchemiegegenstand im Inventar. |
| FA-G-02 | Einsetzen: Rätsel | Spieler | Das System muss dem Spieler ermöglichen, einen hergestellten Alchemiegegenstand zum Lösen eines Rätsels zu verwenden. | Wird der vorgesehene Alchemiegegenstand am vorgesehenen Hotspot eingesetzt, gilt das Rätsel als gelöst (Flag gesetzt). |
| FA-G-03 | Rezeptbuch | Spieler | Das System muss das Rezeptbuch mit jedem erreichten Meilenstein um die dafür vorgesehenen Rezepte erweitern. | Beim Erreichen eines Meilensteins erscheinen dessen Rezepte im Rezeptbuch. Rezepte früherer Meilensteine bleiben verfügbar. |
| FA-G-04 | Questgegenstände | Spieler | Das System muss jede nicht vorgesehene Kombination mit einem Questgegenstand ablehnen. | Eine ungültige Kombination wird nicht ausgeführt. Alle beteiligten Gegenstände bleiben unverändert im Inventar. |
| FA-G-05 | Questgegenstände | Spieler | Das System muss Questgegenstände aus dem Rezeptbuch ausschließen. | E2E-Test mit allen Rezepten freigeschaltet: Das Rezeptbuch zeigt 0 Questgegenstände. |
| FA-G-06 | Ressourcen | Spieler | Das System muss Ressourcen für die Herstellung von Alchemiegegenständen unbegrenzt bereitstellen. | Unit-Test: 100 Herstellungen desselben Gegenstands hintereinander gelingen. Der Ressourcenbestand ist danach unverändert. |
| FA-G-07 | Questgegenstände | Spieler | Das System muss die Anzahl jedes Questgegenstands auf die für die Quest festgelegte Menge begrenzen. | Bei erreichter Menge wird jeder weitere Erhalt abgelehnt. Inventarbestand = festgelegte Menge. |
| FA-G-08 | Einsetzen: Information | Spieler | Das System muss dem Spieler ermöglichen, einen hergestellten Alchemiegegenstand zum Freischalten einer Information zu verwenden. | Wird der vorgesehene Alchemiegegenstand am vorgesehenen Hotspot eingesetzt, wird die hinterlegte Information angezeigt. |
| FA-G-09 | Aufnehmen | Spieler | Das System muss dem Spieler ermöglichen, einen Gegenstand aus dem Raum aufzunehmen. | E2E-Test: Rechtsklick auf den Gegenstand → „Nehmen“ entfernt ihn aus dem Raum und setzt das Flag der Raumdefinition. |
| FA-G-10 | Inventar | Spieler | Das System muss aufgenommene und hergestellte Gegenstände im Inventar anzeigen. | E2E-Test: Nach dem Aufnehmen zeigt das Inventar genau 1 Eintrag mit dem Icon des Gegenstands. |
| FA-G-11 | Inhaltsformat Gegenstände | Team | Das System muss Gegenstandstyp, Höchstmenge, Rezepte, erlaubte Kombinationen und Einsatzorte aus JSON-Dateien mit Zod-Schema laden. | Validator-Test: Eine Beispieldatei wird akzeptiert, jede Datei mit einem fehlenden Pflichtfeld wird mit Fehlercode abgelehnt. |
| FA-G-12 | Typordner | Team | Das System muss Gegenstände außer aus `content/items/<id>/` auch aus den Typordnern `content/items/quest/<id>/` und `content/items/alchemie/<id>/` laden. | Validator-Test mit je 1 Gegenstand unter `items/<id>/`, `items/quest/<id>/` und `items/alchemie/<id>/`: 3 geladene Gegenstände, 0 Fehler. Ein Raum, der alle 3 per ID platziert, besteht die Verweisprüfung mit 0 Fehlern. Eine `item.json` direkt in `items/quest/` oder `items/alchemie/`: genau 1 Fehler `content.unknown-file`. |
| FA-G-13 | Typ gegen Ordner | Team | Das System muss einen Gegenstand im Typordner, dessen `type` nicht zum Ordnernamen passt, mit dem Fehlercode `item.type-folder-mismatch` melden. | Validator-Test: Ein Questgegenstand unter `items/alchemie/` und ein Alchemiegegenstand unter `items/quest/` ergeben je genau 1 Fehler `item.type-folder-mismatch`. Gegenstände beider Typen unter `items/<id>/`: 0 Fehler dieses Codes. |
| FA-G-14 | Gegenstands-ID eindeutig | Team | Das System muss eine Gegenstands-ID, die an mehr als einem der Orte `content/items/<id>/`, `content/items/quest/<id>/` und `content/items/alchemie/<id>/` vorkommt, mit dem Fehlercode `item.id-duplicate` melden. | Validator-Test je Paar der 3 Orte: genau 1 Fehler `item.id-duplicate`, die Meldung nennt beide Pfade. Verschiedene IDs an allen 3 Orten: 0 Fehler dieses Codes. |

### 2.3 Entwicklungsmodus

Beim Testen direkt an eine Stelle des Spiels springen (Persona P-03). Testzustände entstehen aus den Checkpoints des Lösungswegs, den Creative pflegt. Ändert sich ein Raum, fällt ein veralteter Zustand im Gate auf. Exportierte Zustände (FA-DEV-03) liegen unter `content/states/manual/`. Der Content-Validator prüft sie mit. Bricht eine Inhaltsänderung einen davon, wird er gelöscht oder neu exportiert. FA-DEV-07 bis FA-DEV-15 sind Werkzeuge für Creative aus dem [Autoren-Workflow](../architektur/autoren-workflow.md). Wie der ganze Entwicklungsmodus gibt es sie nur im Entwicklungs-Build (FA-DEV-06). FA-DEV-16 ist kein Werkzeug, sondern ein Inhaltspaket für Vorführungen unter `demo/`, getrennt von `content/`. Es läuft auch im Produktions-Build. FA-DEV-17 bis FA-DEV-25 bilden den [Testraum](../architektur/testraum.md), eine Ansicht zum Beurteilen von Figuren, Animationen und anderen Assets.

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| FA-DEV-01 | Zustand laden | Entwickler | Das System muss das Spiel über den URL-Parameter `?state=<id>` in einen benannten Testzustand versetzen. | E2E-Test je Zustand: Raum, Inventar, Flags stimmen mit `content/states/<id>.json` überein. Abweichungen: 0. |
| FA-DEV-02 | Checkpoints | Entwickler | Das System muss Testzustände automatisch aus den markierten Checkpoints des Lösungswegs erzeugen. | Skript spielt den Lösungsweg ab, schreibt je Checkpoint eine Datei. Vergleich mit den eingecheckten Dateien: 0 Abweichungen. |
| FA-DEV-03 | Zustand exportieren | Entwickler | Das System muss den aktuellen Spielzustand im Entwicklungsmodus als Zustandsdatei exportieren. | Export, danach Laden über `?state=`: 0 abweichende Felder. |
| FA-DEV-04 | Unbekannte ID | Entwickler | Das System muss eine unbekannte Zustands-ID mit dem Fehlercode `state.unknown` ablehnen. | E2E-Test mit nicht vorhandener ID: Fehlercode sichtbar, Spiel bleibt im Startraum. |
| FA-DEV-05 | Hotspots anzeigen | Entwickler | Das System muss im Entwicklungsmodus die Trefferflächen aller Hotspots des Raums einblenden. | E2E-Test: Anzahl eingeblendeter Flächen = Anzahl `hotspot-`-Elemente im Raum-SVG. |
| FA-DEV-06 | Auslieferung | Spieler | Das System muss den Entwicklungsmodus in der ausgelieferten Version deaktivieren. | E2E-Test gegen den Produktions-Build: `?state=<id>` startet im Startraum. |
| FA-DEV-07 | Vertragsfehler anzeigen | Entwickler | Das System muss Verstöße gegen den Asset-Vertrag im laufenden Entwicklungs-Build anzeigen. | E2E-Test: Fehlerhafte Datei unter `content/` speichern → Overlay zeigt Fehlercode und Dateipfad innerhalb von 2 s. |
| FA-DEV-08 | Hot Reload | Entwickler | Das System muss geänderte Inhaltsdateien ohne Verlust des Spielzustands neu laden. | E2E-Test: `room.json` ändern → Änderung innerhalb von 2 s sichtbar, abweichende Zustandsfelder: 0. |
| FA-DEV-09 | Gerüst | Entwickler | Das System muss je Asset-Typ ein vertragskonformes Gerüst erzeugen. | Skript-Test für Raum, Figur, Gegenstand, Rezept: Erzeugtes Gerüst besteht den Validator mit 0 Fehlern. |
| FA-DEV-10 | Koordinaten setzen | Entwickler | Das System muss im Entwicklungsmodus gesetzte Koordinaten in die zugehörige Inhaltsdatei schreiben. | E2E-Test, zwei Fälle: (1) Polygonpunkt im Raum-Overlay verschieben, speichern → `room.json` enthält die neue Koordinate. (2) Drehpunkt in der Figuren-Vorschau verschieben, speichern → `pivots` in `character.json` enthält ihn. Je Fall: Validator 0 Fehler, geänderte Dateien außerhalb von `content/`: 0. |
| FA-DEV-11 | Lösungsweg aufzeichnen | Entwickler | Das System muss gespielte Befehle im Entwicklungsmodus als Lösungsweg aufzeichnen. | Aufzeichnung ohne Browser abspielen: abweichende Zustandsfelder gegenüber dem aufgezeichneten Endzustand: 0. |
| FA-DEV-12 | Inhaltsgraph | Entwickler | Das System muss aus den Inhaltsdateien einen Inhaltsgraphen erzeugen. | Skript-Test mit Testinhalt bekannter Verweise: Der Graph enthält je Flag und je Gegenstand die setzenden und lesenden Stellen sowie je Dialog alle Knoten und Übergänge. Fehlende Kanten: 0. Nie gesetzte Flags werden gemeldet. |
| FA-DEV-13 | Dialog starten | Entwickler | Das System muss einen Dialog über den URL-Parameter `?dialog=<id>&node=<knoten>` starten. | E2E-Test: Angezeigter Knoten = angegebener Knoten. Unbekannte ID: Fehlercode `content.ref-missing` sichtbar. |
| FA-DEV-14 | Sequenz ab Schritt | Entwickler | Das System muss eine Zwischensequenz über `?cutscene=<id>&step=<n>` ab Schritt n abspielen. | Unit-Test: Erster ausgeführter Schritt = n. Zustand entspricht dem nach `skip` der Schritte 0 bis n−1. |
| FA-DEV-15 | Figuren-Vorschau | Entwickler | Das System muss jede Animation einer Figur im Entwicklungsmodus je Ansicht abspielen. | E2E-Test: Anzahl abspielbarer Einträge = Anzahl Animation × Ansicht in `animations.json`. |
| FA-DEV-16 | Demo-Inhaltspaket | Team | Das System muss ein Demo-Inhaltspaket enthalten, das jeden Effekt-Typ, jeden Bedingungstyp und jedes Verb des Asset-Vertrags mindestens einmal spielbar zeigt. | `node --test tools/content/demo.test.mjs`: Validator meldet für `demo/` 0 Fehler. Im Schema vorhandene, in `demo/` fehlende Effekt-Typen, Bedingungstypen und Verben: 0. Der Lösungsweg `demo/walkthrough.json` endet ohne Browser mit `endGame`, unerwartete Laufzeitfehler: 0. |
| FA-DEV-17 | Testraum | Entwickler | Das System muss im Entwicklungsmodus unter `/?dev=testraum` jede Figur des Inhalts als Spielfigur auf einer Bühne zeigen und per Linksklick laufen lassen. | E2E-Test je Figur des Testinhalts: Die Spielfigur zeigt die gewählte Figur und steht nach einem Klick höchstens 2 Einheiten vom Ziel. Neuladen derselben URL: abweichende Werte bei Figur und Bühne: 0. Unit-Test mit Inhalt ohne `game.json`, Räume und `animations.json`: Laufzeitfehler: 0. |
| FA-DEV-18 | Assets einsetzen | Entwickler | Das System muss im Testraum Figuren und Gegenstände mit `world.svg` auf die Bühne setzen, verschieben, entfernen und eine gesetzte Figur als Spielfigur übernehmen. | E2E-Test: Nach „Alle aufstellen“ gilt Anzahl Akteure = Anzahl Figuren + Anzahl Gegenstände mit `world.svg`. Nach dem Ziehen liegt der Akteur höchstens 2 Einheiten vom Ablegepunkt. Nach dem Übernehmen ist die Spielfigur die angeklickte Figur. Nach dem Entfernen aller: zusätzliche Akteure: 0. |
| FA-DEV-19 | Animation auslösen | Entwickler | Das System muss im Testraum jede Animation der gewählten Figur einmal oder in Schleife abspielen. | E2E-Test je Animation in `animations.json`: Die am Akteur ablesbare Animation = die gewählte. In Schleife läuft sie nach 2 × `duration` noch, nach „Stopp“ nicht mehr. |
| FA-DEV-20 | Zeitsteuerung | Entwickler | Das System muss im Testraum Bewegung und Animation anhalten, um einen Frame weiterschalten und mit Tempo 0,1 bis 2 abspielen. | Unit-Test: Vergangene Spielzeit = Tempo × Echtzeit, Abweichung höchstens 1 %. In der Pause vergehen 0 ms, ein Einzelschritt ist genau 1 Frame. E2E-Test: Positionsänderung der laufenden Figur in 500 ms Pause: 0. |
| FA-DEV-21 | Hilfslinien | Entwickler | Das System muss im Testraum begehbare Fläche, Weg, Fußpunkt und Drehpunkte der gewählten Figur einblenden und ihre Pose, ihre Tiefenskalierung und ihr effektives Tempo anzeigen. | E2E-Test: Anzahl Drehpunkt-Marken = Anzahl `pivots` der gezeigten Ansicht. Die angezeigte Position weicht höchstens 1 Einheit vom Zustand der Laufzeit ab. Unit-Test: Angezeigte Skalierung und angezeigtes Tempo gegenüber den berechneten Werten: 0 Abweichungen. |
| FA-DEV-22 | Werte abstimmen | Entwickler | Das System muss im Testraum `height` und `speed` einer Figur und `duration` einer Animation ändern und in die zugehörige Inhaltsdatei schreiben. | E2E-Test: Doppeltes `speed` ohne Speichern verdoppelt den Weg in 1 s, Abweichung höchstens 10 %. Nach dem Speichern enthält die Datei den Wert. Validator: 0 Fehler, geänderte Dateien außerhalb des Inhaltsordners: 0. |
| FA-DEV-23 | Asset-Galerie | Entwickler | Das System muss im Testraum jeden Gegenstand, jeden Raum und jede Figur je Ansicht in einer Galerie zeigen. | E2E-Test: Anzahl Kacheln = Anzahl `icon.svg` + Anzahl `world.svg` + Anzahl Räume + Anzahl Figur × Ansicht im Testinhalt. |
| FA-DEV-24 | Bühne wählen | Entwickler | Das System muss im Testraum jeden gültigen Raum des Inhalts als Bühne ohne Ausgänge und Hotspot-Aktionen zeigen. | E2E-Test je Raum des Testinhalts: Der Hintergrund des Raums ist sichtbar. Ein Klick auf einen Ausgang lässt den Raum der Laufzeit unverändert, Laufzeitfehler: 0. |
| FA-DEV-25 | Props in der Galerie | Entwickler | Das System muss in der Asset-Galerie des Testraums jeden Prop mit Kategorie und Tags zeigen. | E2E-Test: Anzahl Prop-Kacheln = Anzahl Props im Testinhalt, gezählt getrennt von den Kacheln aus FA-DEV-23. Kategorie und Tags jeder Prop-Kachel weichen in 0 Fällen von Ordner und `prop.json` ab. |
| FA-DEV-26 | Dateiformat erhalten | Entwickler | Das System muss beim Schreiben einer Inhaltsdatei im Entwicklungsmodus jede Zeile unverändert lassen, die keinen geänderten Wert enthält. | Unit-Test je Schreibfall (Polygonpunkt, Drehpunkt, `height`, `speed`, `duration`) mit je einer kompakt und einer eingerückt formatierten Datei: abweichende Zeilen ohne geänderten Wert: 0. Zeilenenden und Dateiende weichen in 0 Fällen vom Original ab. Validator: 0 Fehler. |

## 3. Entwicklungsprozess und Gates

Diese Anforderungen betreffen Repository und Pipeline, nicht das Spiel. Sie zählen weder zu FA noch zu NF. Ohne sie könnte ein Agent ein Gate abschwächen, um einen roten Lauf grün zu machen. EP-02 bis EP-04 und EP-11 wirken über den Git-Hoster, also für jedes Agenten-Werkzeug. EP-12 und EP-15 brauchen Hooks im Agenten-Werkzeug. Fehlen sie, fängt die CI denselben Fehler später.

| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |
|---|---|---|---|---|
| EP-01 | Gate-Lauf | Team | Das System muss alle Prüfungen über den einzigen Befehl `make ci` ausführen. | Fehlerfrei: Exit-Code 0. Erster Fehler bricht ab, nennt Regel-ID und Datei. |
| EP-02 | Merge-Schutz | Team | Das System muss Merges in `main` nur bei grünem Pflicht-Check `ci-status` zulassen. | Test-PR mit rotem Check lässt sich nicht mergen. |
| EP-03 | Review | Team | Das System muss eine Freigabe durch eine Person, die den PR nicht verantwortet, ermöglichen, ohne sie zu verlangen. | Ruleset verlangt 0 Approvals. Eine Freigabe einer anderen Person ist möglich und blockiert den Merge nicht. |
| EP-04 | Force-Push | Team | Das System muss Force-Pushes auf `main` ablehnen. | Force-Push auf `main` wird vom Ruleset abgewiesen. |
| EP-05 | Lokale Prüfung | Team | Das System muss Lint-Fehler vor dem Push abfangen. | `pre-push`-Hook bricht bei Lint-Fehler ab. Laufzeit ≤ 60 s. |
| EP-06 | Commit-Format | Team | Das System muss Commit-Nachrichten nach Conventional Commits erzwingen. | `commit-msg`-Hook lehnt ungültige Nachricht ab, nennt die Regel. |
| EP-07 | Rückverfolgbarkeit | Team | Das System muss für jede fertige Story mindestens einen Test mit ihrer Story-ID im Namen nachweisen. | Prüfskript: 0 fertige Storys ohne Test. |
| EP-08 | Story-Pflicht | Team | Das System muss PRs ohne gültige Story-ID ablehnen. | CI-Job prüft die ID im PR-Titel gegen das Backlog. |
| EP-09 | Secrets | Team | Das System muss Secrets in der gesamten Git-History erkennen. | Gitleaks über die History: 0 Funde. |
| EP-10 | Schwachstellen | Team | Das System muss Abhängigkeiten auf bekannte Schwachstellen prüfen. | `npm audit`: 0 Funde „high“ oder „critical“. |
| EP-11 | Gate-Schutz | Architekt | Das System muss Gate-Dateien einem Architekten zuordnen, damit er Änderungen daran prüfen kann, ohne dass der Merge davon abhängt. | `CODEOWNERS` deckt CI, Hooks, Lint-Konfiguration, Schwellenwerte ab. Eine Architekten-Freigabe ist nicht zwingend. |
| EP-12 | Hook-Umgehung | Agent | Das System muss Agenten das Überspringen von Git-Hooks verwehren. | Agenten-Konfiguration lehnt `--no-verify` ab. Die CI wiederholt alle Hook-Prüfungen. |
| EP-13 | Agentenregeln | Agent | Das System muss die Arbeitsregeln für Agenten in der Datei `AGENTS.md` bereitstellen. | Prüfskript bestätigt die Pflichtabschnitte: Story-Referenz, Gate-Lauf, Worktree, verbotene Befehle. |
| EP-14 | Isolation | Agent | Das System muss jede Agentenaufgabe in einem eigenen Git-Worktree starten. | `make worktree STORY=<id>` legt Worktree und Branch an. Start im Hauptverzeichnis: Exit-Code 1. |
| EP-15 | Fertig-Meldung | Agent | Das System muss eine Fertig-Meldung ohne Gate-Lauf nach der letzten Codeänderung zurückweisen. | Stop-Hook vergleicht letzte Änderung mit letztem `make ci`. Liegt die Änderung später, meldet er den fehlenden Lauf. |
| EP-16 | Projektgerüst | Team | Das System muss sich nach `npm ci` mit `npm run dev` lokal starten und mit `npm run build` bauen lassen. | Beide Befehle enden auf einem frischen Klon mit Exit-Code 0. |
| EP-17 | Doku-Links | Team | Das System muss alle relativen Links und Anker in Markdown-Dateien auflösbar halten. | `node tools/check/docs/check-links.mjs` über alle versionierten `.md`-Dateien: 0 nicht auflösbare Links oder Anker. Fehler nennt `docs.link_broken`, Datei und Zeile. |
| EP-18 | Katalog-IDs | Team | Das System muss jede ID des Anforderungskatalogs genau einmal definieren. | `node tools/check/docs/check-ids.mjs`: 0 doppelt definierte IDs in `03-anforderungen.md`. Fehler nennt `docs.id_duplicate`, Datei und Zeile. |
| EP-19 | ID-Verweise | Team | Das System muss jeden Verweis auf eine Projekt-ID auf eine im Katalog definierte ID zeigen lassen. | `node tools/check/docs/check-ids.mjs`: 0 Verweise auf nicht definierte IDs in allen versionierten `.md`-Dateien. Ausgenommen sind die vorläufigen IDs in `tools/check/docs/ids.baseline.json`. Die Baseline darf nur schrumpfen. Fehler nennt `docs.id_undefined` oder `docs.id_baseline_stale`, Datei und Zeile. |
| EP-20 | Zusage-Zahlen | Team | Das System muss die in der Doku genannten Anzahlen von NF, FA und EP mit den Zeilen des Anforderungskatalogs in Einklang halten. | `node tools/check/docs/check-counts.mjs`: 0 Zahlen, die von der Zeilenzahl abweichen, und 0 nicht mehr gefundene Fundstellen. Fehler nennt `docs.count_mismatch`, Datei und Zeile. |
| EP-21 | Backlog-Abgleich | Team | Das System muss jede Anforderung des Katalogs durch genau ein Issue mit unverändertem Wortlaut abbilden. | `node tools/check/docs/check-backlog.mjs` gegen die GitHub-Issues: 0 Anforderungen ohne oder mit mehreren Issues, 0 Issues mit abweichender Anforderung oder abweichendem Akzeptanzkriterium. Issues mit Label `prozess` sind ausgenommen. Fehler nennt `docs.backlog_missing`, `docs.backlog_duplicate`, `docs.backlog_drift` oder `docs.backlog_orphan` und die ID. |
| EP-22 | Doku-Größe | Team | Das System muss jede Markdown-Datei auf höchstens 200 Zeilen begrenzen. | `node tools/check/docs/check-doc-size.mjs`: 0 versionierte `.md`-Dateien über 200 Zeilen (Startwert, Schwelle in `tools/check/docs/limits.json`, wird nur gesenkt). Fehler nennt `docs.file_too_long`, Datei und Zeilenzahl. |
| EP-23 | Repo-Root | Team | Das System muss das Repo-Root auf eine feste Liste von Einträgen begrenzen. | `node tools/check/docs/check-root.mjs`: 0 versionierte Einträge im Root außerhalb von `tools/check/docs/root-allowlist.json`. Fehler nennt `docs.root_unexpected` und den Eintrag. |
| EP-24 | Sprint-Zuordnung | Team | Das System muss jedes geschlossene Ticket dem Sprint zuordnen, in dem es geschlossen wurde. | `node --test tools/project/sync-sprint.test.mjs`: Ein an einem Sprint-Tag geschlossenes Ticket erhält diesen Sprint, auch wenn es vorher keinen oder einen späteren hatte. Ein zweiter Lauf ändert 0 Tickets. `node tools/project/sync-sprint.mjs --check` nennt falsch zugeordnete Tickets mit `project.sprint_mismatch` und der Ticketnummer. Der `pre-push`-Hook startet das Skript, ohne den Push zu blockieren. Nach `make setup` zeigt `git config core.hooksPath` den Wert `.githooks`. |
| EP-25 | Ordnergröße | Team | Das System muss die Zahl der Dateien und die Zahl der Ordner je Ordner auf höchstens 5 begrenzen. | Prüfskript über alle versionierten Ordner: 0 Ordner über 5 Dateien oder über 5 Ordnern, die nicht in der Baseline stehen. Die Baseline enthält die heutigen Verstöße und wird nur kleiner. Fehler nennt `structure.too_many_entries`, Ordner und Anzahl (Startwert, Vorbild AdventskalenderTombola DOC-1 und DOC-2). |
| EP-26 | Komponentenstruktur | Team | Das System muss jede React-Komponente in einem eigenen Ordner mit Barrel `index.ts` ablegen. | Prüfskript über `src/engine/render`: 0 lose Komponentendateien neben ihrem Komponentenordner, 0 Komponentenordner ohne `index.ts`. Fehler nennt `structure.component_stray` oder `structure.barrel_missing` und die Datei (Vorbild AdventskalenderTombola FE-1, FE-4, FE-5). |

## 4. Nicht zugesagt

**Ausbau**, wenn die Zusage steht:

| Punkt | Inhalt | Quelle |
|---|---|---|
| Sackgassen-Suche | Zustandsraum durchsuchen, jeden Zustand ohne Weg zum Ende melden | P-02 |
| JS-Budget | Initiales JavaScript ≤ 125 kB gzip | PflanzenDex |
| Fehlercodes | Jeder Fehler mit Code `<bereich>.<grund>` im Textkatalog | PflanzenDex |
| Visuelle Regression | Screenshot-Vergleich je Raum | – |
| Claim | `make claim` lehnt bereits vergebene Story ab | PflanzenDex |
| Ratchet | Neue Regel erst als Report mit Baseline, dann blockierend | PflanzenDex |
| Automatisches Release | Versionstag nur aus grünen Commits | PflanzenDex |

**Bewusst nicht übernommen**, weil es kein Backend gibt: Mandantentrennung, Abfragen pro Request, Indizes (PflanzenDex), Migrationsprüfungen (weitere Referenzprojekte), generierter API-Client. Kommt ein Backend, werden sie neu geprüft.
