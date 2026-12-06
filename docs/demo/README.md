# Demo „Das Kabinett der Kunststücke“

Ein Museum der Engine: Jeder Saal zeigt ein Feature, ein Museumsschild erklärt es in einem Satz. Lio, Volontär, wird von Kuratorin Kassandra Kolben geführt, Hausmeister Hubert sucht seine Ölkanne. Vier Siegel öffnen das Große Tor im Foyer, dahinter wartet das Finale (FA-DEV-16).

- **Für wen:** Lars führt damit in Weeklys und Retros vor, was die Engine kann. Das Creative-Team erlebt die Features und sieht, wie korrekte Assets aussehen.
- **Abgrenzung:** Die Demo liegt unter `demo/`, getrennt vom Spiel unter `content/`. Sie gehört Lars, nicht Creative. Unter `demo/` liegen nur Inhaltsdateien, keine Notizen. Alles ist SVG und JSON, kein Code.
- **Weiter:** [Räume und Flags](raeume.md), [Briefing für Claude Design](briefing-uebersicht.md).

| Saal | zeigt | Siegel |
|---|---|---|
| Foyer „Die Rotunde“ | Ausgänge, gesperrte Tür, Intro, Finale | – |
| Galerie „Saal der Tiefe“ | Laufen, Wegsuche, Tiefe, Zeichenreihenfolge | im Lichtkegel nehmen |
| Werkstatt „Werkstatt der Dinge“ | Nehmen, Inventar, Höchstmenge, Kombinieren, Anwenden, Geben | aus der Siegelpresse |
| Maschinenraum „Maschinenraum der Logik“ | Flags, Bedingungen, `if`/`else`, `wait`, Raumteile | aus dem Schacht |
| Bühne „Bühne der Erzählung“ | Dialog, Zwischensequenz, Vorspulen, Figurenanimation | von Kolben nach dem Stück |

## Starten

Voraussetzungen: Node.js wie im Projekt, `npm ci` einmal ausgeführt, saubere Arbeitskopie (`git status`).

| Zweck | Befehl |
|---|---|
| Vorführen mit Dev-Werkzeugen | `npm run demo`, dann die angezeigte Adresse öffnen (meist `http://localhost:5173`) |
| Inhalte prüfen | `npm run validate:demo`, erwartet: 0 Fehler |
| Abdeckungs- und Lösungsweg-Test | `node --test tools/content/demo.test.mjs` |
| Produktions-Build ohne Dev-Werkzeuge | `npm run demo:build`, danach `npm run demo:preview` (meist `http://localhost:4173`) |

Die npm-Skripte und der Test kommen mit einem eigenen PR zu FA-DEV-16. Bis dahin in PowerShell: `$env:CONTENT_DIR="demo"; npm run dev`, prüfen mit `node tools/content/validate.mjs demo`, Build mit `$env:CONTENT_DIR="demo"; npm run build; npm run preview`. Danach `Remove-Item Env:CONTENT_DIR`, sonst startet auch das nächste `npm run dev` die Demo.

Neu beginnen: Seite neu laden. Die Demo speichert keinen Spielstand.

## Aufräumen nach einer Vorführung

Raum-Overlay und Drehpunkt-Werkzeug schreiben beim Speichern in `room.json` bzw. `character.json` unter `demo/`. Der Fehlerraum-Trick ändert eine `room.json` von Hand. Danach:

1. `git status` zeigt, was sich unter `demo/` geändert hat.
2. `git restore demo` setzt alles zurück.
3. `git status` ist wieder sauber.

## Drehbuch für die Vorführung (etwa 12 Minuten)

Vorbereitung: `npm run demo` läuft, Browser im Vollbild, Entwicklerkonsole (F12) geschlossen, aber bereit. Ein zweiter Tab mit `/?dev=figuren` ist offen. `demo/rooms/buehne/room.json` liegt im Editor bereit. Während Intro und Hubert-Rundgang nicht klicken: Ein Klick spult den ganzen Rest der Sequenz vor. Vorspulen zeigst du gezielt auf der Bühne.

Steuerung: Linksklick läuft, auf ein Objekt geht Lio hin, auf eine Tür geht er durch. Rechtsklick auf ein Objekt oder eine Figur öffnet das Verbmenü (Ansehen, Nehmen, Benutzen, Öffnen, Reden, „Gegenstand benutzen …“, bei Figuren „Geben …“). Rechtsklick auf einen Gegenstand im Inventar: Ansehen, „Kombinieren mit …“, „Benutzen mit …“.

| Zeit | Station | Was du klickst | Was du sagst | Feature |
|---|---|---|---|---|
| 0:00 | Foyer, Intro | Seite laden, Intro laufen lassen. Dann die Maschinenraum-Tür anklicken. | „Alles, was ihr gleich seht, ist JSON und SVG. Kein Raum hat eine Zeile Code.“ – „Die Tür ist gesperrt, bis ein Flag gesetzt ist.“ | `onEnter` startet eine Zwischensequenz, Raumanimationen, `exit.if` mit `else` |
| 1:00 | Galerie | Tür zur Galerie. Hubert-Rundgang ansehen. Dann ganz hinten ins Licht klicken. | „Hubert läuft hinter die Statue: Die Basislinie in der `room.json` entscheidet, wer vorn ist.“ – „Lio sucht sich den Weg um fünf Hindernisse und schrumpft auf 45 Prozent.“ | Zeichenreihenfolge, Wegsuche, Tiefenskalierung |
| 2:00 | Galerie | Rechtsklick auf das Siegel, „Nehmen“. Gemälde „Ansehen“. | „Lio dreht sich zum Bild, weil es so im Hotspot steht.“ | Kontextmenü, `pickUp`, `hotspot.facing` |
| 2:30 | Galerie, Raum-Overlay | Oben rechts „Raum-Overlay“. Die obere linke Ecke von Vitrine 2 (740,750) nach links oben ziehen, etwa auf (650,720), „Speichern“, dann hinter die Vitrine klicken. Die Unterkante nicht verschieben: Bei (830,835) liegt ein `walkTo`, sonst meldet der Validator `room.point-outside-walkable`. | „Die Fläche ist blau, Löcher sind rot. Speichern schreibt in die `room.json`, das Spiel lädt sofort neu, Lio läuft den neuen Weg.“ | FA-DEV-10, Hot Reload ohne Verlust des Spielstands (FA-DEV-08) |
| 3:00 | Werkstatt | Foyer, Tür zur Werkstatt. Fass: „Nehmen“. Spender: viermal „Benutzen“. | „Funkenpulver ist ein Alchemiegegenstand, unbegrenzt. Zahnräder sind Questgegenstände mit Höchstmenge drei.“ | Inventar mit Anzahl, Höchstmenge |
| 4:00 | Werkstatt, Konsole | F12, `window.__engine.errors()` eintippen. | „Das vierte Zahnrad hat die Engine abgelehnt, mit stabilem Fehlercode.“ | `inventory.quest-limit` |
| 4:30 | Werkstatt | Ölkanne „Nehmen“. Im Inventar Rechtsklick auf die Ölkanne, „Kombinieren mit …“, Zahnrad. Geöltes Zahnrad „Benutzen mit …“ Siegelpresse. Rechtsklick auf Hubert, „Geben …“, Ölkanne. | „Ein Flag, und die Presse tauscht ihr Bild. Hubert gibt uns dafür den Maschinenraum frei.“ | `combine`, `useItem`, Raumteile wechseln, `wait`, `give` |
| 5:30 | Maschinenraum | Foyer, Maschinenraum-Tür (jetzt offen). Hebel B, dann C, dann Hauptschalter. | „Jeder Hebel ist ein Flag, jede Lampe eine Bedingung: UND, ODER, NICHT. Falsche Stellung, also kommt der `else`-Zweig mit einem Hinweis je Lampe.“ | Flags, `all`/`any`/`not`, `if`/`else` |
| 6:30 | Maschinenraum | C zurück, A hoch, Hauptschalter. Countdown abwarten. Schacht „Nehmen“. | „Den Countdown kann man nicht vorspulen: normale Effektliste mit `wait`. Der Schacht war die ganze Zeit da, nur sein `visibleIf` war falsch.“ | `wait`, Hotspot-`visibleIf` live, Raumanimationen nur im Laufen |
| 7:30 | Bühne | Foyer, Tür zur Bühne. Scheinwerfer „Benutzen“. Kolben ansprechen, „Wie funktionieren Dialoge eigentlich?“. | „Der Knoten setzt ein Flag, und in der Auswahl taucht eine neue Antwort auf.“ | Raumteil mit Bedingung, Dialog mit Bedingungen und Knoten-Effekten |
| 8:30 | Bühne | „Zeigen Sie mir ein Theaterstück.“ Zwei, drei Sätze laufen lassen, dann klicken. Danach „Bravo! Bekomme ich ein Siegel?“ | „Kolben steht hinter der Brüstung, unten verdeckt. Ein Klick spult die Sequenz vor, das Ergebnis ist dasselbe: Vorhang zu, Kolben zurück, Flag gesetzt.“ | Zwischensequenz mit `walkTo`, `playAnimation`, verschachtelter Sequenz, Vorspulen |
| 9:30 | Fehlerraum live | Im Editor in `demo/rooms/buehne/room.json` `"schemaVersion": 1` auf `2` setzen, speichern. Zurück auf `1`, speichern. | „Ein Fehler stürzt nichts ab: Fehlerraum und Overlay zeigen Code und Datei.“ – „Korrigiert, und Raum und Spielstand sind wieder da, alle Siegel noch im Inventar.“ | `content.schema`, Fehlerraum, FA-DEV-07, FA-DEV-08 |
| 10:30 | Figuren-Vorschau | Zweiter Tab `/?dev=figuren`. Kolben „verbeugen“, Hubert „fegen“ abspielen. | „Jede Animation in jeder Ansicht. Kolbens Rock bleibt stehen, Huberts Besen bleibt am Boden.“ | FA-DEV-15 |
| 11:00 | Finale | Zurück ins Spiel, Foyer, Tor „Benutzen“. | „Vier Siegel, ein Tor. Mit Funkenpulver gibt’s das große Feuerwerk.“ | `if` mit `all`, `hasItem`, `endGame` |
| 11:45 | Produktions-Build | Vorher gebaut: `npm run demo:preview` öffnen. | „Dasselbe Spiel ohne Overlay, ohne Figuren-Vorschau, ohne `window.__engine`.“ | FA-DEV-06 |

Danach [aufräumen](#aufräumen-nach-einer-vorführung).

Hinweis: Das Foyer wird gerade ausgebaut. Intro, Tor und Finale beschreiben hier den geplanten Stand, die gesperrte Maschinenraum-Tür funktioniert schon. Bis zum Ausbau endet die Vorführung nach der Figuren-Vorschau.

## Abkürzungen über die Konsole

Nur im Entwicklungs-Build. `window.__engine` (Datei `src/engine/dev/testHandle.ts`) bietet `getState()`, `setFlag(flag, on)`, `runEffects(liste)`, `dispatch(befehl)`, `errors()`, `ended()` und `speak(akteur, ms)`.

| Ziel | Eingabe |
|---|---|
| Zustand ansehen | `window.__engine.getState()` |
| Flag setzen, löschen | `window.__engine.setFlag("buehne.scheinwerfer-an")`, `window.__engine.setFlag("buehne.scheinwerfer-an", false)` |
| Gegenstand geben | `window.__engine.runEffects([{ type: "addItem", item: "funkenpulver" }])` |
| Raum wechseln | `window.__engine.runEffects([{ type: "changeRoom", room: "buehne", spawn: "von-foyer" }])` |
| Fehler ansehen | `window.__engine.errors()` |

Rezepte, jeweils eine Zeile mit dem Raumwechsel zuletzt. Erst die Flags, dann der Raum: Figuren und Gegenstände mit `visibleIf` prüft die Engine nur beim Betreten. Ohne `galerie.besucht` startet beim Betreten der Galerie der Hubert-Rundgang.

- **Zur Werkstatt:** `window.__engine.runEffects(["foyer.intro-gesehen", "galerie.besucht", "hubert.in-werkstatt", "item.galerie.siegel.taken"].map(f => ({ type: "setFlag", flag: f })).concat([{ type: "addItem", item: "siegel" }, { type: "changeRoom", room: "werkstatt", spawn: "von-foyer" }]))`
- **Zum Maschinenraum:** wie oben, zusätzlich `"werkstatt.besucht"`, `"werkstatt.presse-repariert"`, `"siegel.werkstatt"`, `"hubert.erlaubnis"` und ein zweites `addItem siegel`, Raum `maschinenraum`.
- **Zum Finale:** die vier Siegel-Flags `item.galerie.siegel.taken`, `siegel.werkstatt`, `siegel.buehne`, `siegel.maschinenraum` und `foyer.intro-gesehen`, viermal `addItem siegel`, einmal `addItem funkenpulver`, Raum `foyer`, Spawn `von-buehne`.

## Lösungsweg in Kurzform

1. **Foyer:** Intro ansehen. Die Maschinenraum-Tür bleibt bis Schritt 4 gesperrt.
2. **Galerie:** Hubert fegt und zieht in die Werkstatt um. Siegel hinten im Lichtkegel nehmen (1).
3. **Werkstatt:** Funkenpulver aus dem Fass nehmen (für das große Feuerwerk). Spender benutzen: Zahnrad. Ölkanne nehmen, mit dem Zahnrad kombinieren: geöltes Zahnrad. Geöltes Zahnrad mit der Siegelpresse benutzen: Siegel (2). Ölkanne an Hubert geben: Erlaubnis. Hubert nimmt sie erst, wenn das Zahnrad geölt oder die Presse repariert ist.
4. **Maschinenraum:** Hebel A und B hoch, C unten, Hauptschalter: Countdown, die Maschine läuft, der Schacht öffnet sich. Siegel aus dem Schacht nehmen (3).
5. **Bühne** (jederzeit): Kolben ansprechen, „Zeigen Sie mir ein Theaterstück.“, danach „Bravo! Bekomme ich ein Siegel?“ (4).
6. **Foyer:** Tor benutzen: Finale. Mit Funkenpulver großes Feuerwerk, ohne nur Wunderkerzen. Ende.

Wer die Werkstatt vor der Galerie betritt, findet weder Hubert noch Ölkanne. Kolben schickt einen dann in die Galerie. Den vollständigen Lösungsweg spielt der Test aus `demo/walkthrough.json` ab.

## So erweiterst du die Demo

Bekommt die Engine ein neues Feature, bekommt die Demo ein neues Exponat.

| Feature betrifft | Exponat gehört in |
|---|---|
| Laufen, Fläche, Tiefe, Verdeckung | Galerie |
| Gegenstände, Inventar, Verben mit Gegenständen | Werkstatt |
| Dialog, Zwischensequenz, Sprechtext, Figurenanimation | Bühne |
| Flags, Bedingungen, Effekt-Logik, Raumteile, Raumanimationen | Maschinenraum |
| Raumwechsel, Ausgänge, Spielende | Foyer |
| ein ganz neuer Bereich (z. B. Spielstand, Alchemie) | neuer Saal mit Tür im Foyer, Spawn `von-<raum>`, `hotspot-tuer-foyer`, `hotspot-schild-<…>` |

Dateien: die `room.json` und bei neuer Grafik die `room.svg` des Saals, dazu die Raumvorlage `docs/demo/briefing-raum-<raum>.md`, bei Bedarf Dateien unter `demo/dialogs/`, `demo/cutscenes/`, `demo/items/` und den Lösungsweg `demo/walkthrough.json`.

Der Abdeckungstest `node --test tools/content/demo.test.mjs` vergleicht das Schema mit der Demo. Kommt ein neuer Effekt-Typ, ein neuer Bedingungstyp oder ein neues Verb ins Schema, wird er rot, bis die Demo es mindestens einmal spielbar zeigt. Er wird auch rot, wenn der Lösungsweg nicht mehr mit `endGame` endet.

Checkliste:

- [ ] Exponat im passenden Saal, das Museumsschild oder ein Satz von Kolben erklärt es.
- [ ] Flags folgen dem Besitzer: `<raum>.<name>`, nur der Saal setzt sie. Neue Flags in [raeume.md](raeume.md#flags) eintragen.
- [ ] Neue Hotspots, Teile und Animationen in der Raumvorlage `briefing-raum-<raum>.md` nachgezogen: technischer Block, Hotspot-Block wörtlich, Abschnitt „Raumdaten“, Checklisten-Zählung.
- [ ] Ändert sich der Weg zum Ende, `demo/walkthrough.json` und den [Lösungsweg](#lösungsweg-in-kurzform) nachziehen.
- [ ] Lohnt es sich vorzuführen, eine Zeile im [Drehbuch](#drehbuch-für-die-vorführung-etwa-12-minuten).
- [ ] `npm run validate:demo` meldet 0 Fehler, `node --test tools/content/demo.test.mjs` ist grün, `make ci` ist grün.
