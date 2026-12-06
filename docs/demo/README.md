# Demo „Das Kabinett der Kunststücke“

Ein Museum der Engine: Jeder Saal zeigt ein Feature, ein Museumsschild erklärt es in einem Satz. Lio, Volontär, wird von Kuratorin Kassandra Kolben geführt, Hausmeister Hubert sucht seine Ölkanne. Vier Siegel öffnen das Große Tor im Foyer, dahinter wartet das Finale (FA-DEV-16).

- **Für wen:** Lars führt damit in Weeklys und Retros vor, was die Engine kann. Das Creative-Team erlebt die Features und sieht, wie korrekte Assets aussehen.
- **Abgrenzung:** Die Demo liegt unter `demo/`, getrennt vom Spiel unter `content/`. Sie gehört Lars, nicht Creative. Unter `demo/` liegen nur Inhaltsdateien, keine Notizen. Alles ist SVG und JSON, kein Code.
- **Grafik:** Agenten haben sie im Repo gezeichnet und gegen Validator, Spiel und Briefing geprüft. Das [Asset-Briefing](briefing-uebersicht.md) beschreibt jedes Asset und zeigt dem Creative-Team, wie ein vollständiges Briefing aussieht.
- **Weiter:** [Räume und Flags](raeume.md), [Asset-Briefing](briefing-uebersicht.md).

| Saal | zeigt | Siegel |
|---|---|---|
| Foyer „Die Rotunde“ | Ausgänge, gesperrte Tür, Intro, Siegeltafel als Fortschrittsanzeige, Finale mit Feuerwerk | – |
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

Neu beginnen: Seite neu laden. Die Demo speichert keinen Spielstand.

Browser: Der ganze Durchlauf ist in Chromium bei 1600 × 900 geprobt, das Feuerwerk zusätzlich in Firefox, Safari ist ungetestet. Das Bild steht immer in 16:9 mit schwarzem Rand. Feuerwerk und Inventar sind von 1000 bis 2560 px Breite und mit Geräteskalierung 1,5 geprüft, das übrige Spiel nur bei 1600 × 900. Am besten Vollbild (F11).

## Aufräumen nach einer Vorführung

Raum-Overlay und Drehpunkt-Werkzeug schreiben beim Speichern in `room.json` bzw. `character.json` unter `demo/`. Der Fehlerraum-Trick ändert eine `room.json` von Hand. Danach:

1. `git status` zeigt, was sich unter `demo/` geändert hat.
2. `git restore demo` setzt alles zurück.
3. `git status` ist wieder sauber.

## Drehbuch für die Vorführung (etwa 12 Minuten)

Vorbereitung: `npm run demo` läuft, Browser im Vollbild, Entwicklerkonsole (F12) geschlossen, aber bereit. Ein zweiter Tab mit `/?dev=figuren` ist offen. `demo/rooms/buehne/room.json` liegt im Editor bereit. Während Intro, Hubert-Rundgang und Finale nicht klicken: Ein Klick spult den ganzen Rest der Sequenz vor, im Finale direkt bis zum Endbildschirm. Vorspulen zeigst du gezielt auf der Bühne.

Steuerung: Linksklick läuft, auf ein Objekt geht Lio hin, auf eine Tür geht er durch. Rechtsklick auf ein Objekt oder eine Figur öffnet das Verbmenü (Ansehen, Nehmen, Benutzen, Öffnen, Reden, „Gegenstand benutzen …“, bei Figuren „Geben …“). Das Menü zeigt nur die Verben, die das Ziel hat. Rechtsklick auf einen Gegenstand im Inventar: Ansehen, „Kombinieren mit …“, „Benutzen mit …“. Gegenstände stehen dort mit ihrem Namen, z. B. „Huberts Ölkanne“.

Wann sich kein Menü öffnet: Ein Klick, links oder rechts, während eines Sprechtexts oder einer Zwischensequenz überspringt nur den Text bzw. die Sequenz. Während einer Geste ohne Sprechtext (z. B. Kolben zeigt) und während ein Dialog auf eine Antwort wartet, passiert nichts. Erst danach öffnet ein Rechtsklick das Menü, also klicken, wenn Ruhe ist. Ein Rechtsklick auf Lio selbst öffnet ebenfalls nichts: Steht er vor dem Ziel, auf einen sichtbaren Teil des Ziels klicken. Am Tor im Foyer mit vier Siegeln zeigt Kolben erst aufs Tor (etwa 2 s) und spricht dann (etwa 4,5 s): Sie ausreden lassen, dann rechts auf einen Torflügel.

| Zeit | Station | Was du klickst | Was du sagst | Feature |
|---|---|---|---|---|
| 0:00 | Foyer, Intro | Seite laden, Intro laufen lassen (etwa 22 s, Kolben kommt zu Lio). Dann Linksklick auf die Maschinenraum-Tür (rechts außen, Blitz-Medaillon). | „Alles, was ihr gleich seht, ist JSON und SVG. Kein Raum hat eine Zeile Code.“ – „Die Tür ist gesperrt, bis ein Flag gesetzt ist.“ | `onEnter` startet eine Zwischensequenz, Raumanimationen, `exit.if` mit `else` |
| 0:45 | Galerie | Linksklick auf die Tür zur Galerie (links außen, Bilderrahmen). Kolbens Begrüßung und den Hubert-Rundgang ansehen (zusammen knapp 1 Minute). | „Hubert läuft hinter die Statue: Die Basislinie in der `room.json` entscheidet, wer vorn ist.“ | Zeichenreihenfolge, Zwischensequenz |
| 1:45 | Galerie | Rechtsklick auf das Siegel ganz hinten im Licht, „Nehmen“: Lio läuft um die Vitrinen und stellt sich seitlich daneben (900,660). Dann Rechtsklick auf das große Gemälde an der Rückwand, „Ansehen“. | „Lio sucht sich den Weg um fünf Hindernisse und schrumpft hinten auf die Hälfte.“ – „Lio dreht sich zum Bild, weil es so im Hotspot steht.“ | Wegsuche, Tiefenskalierung, Kontextmenü, `pickUp`, `hotspot.facing` |
| 2:15 | Galerie, Raum-Overlay | Oben rechts „Raum-Overlay“. Die obere linke Ecke von Vitrine 2 (740,750, mittlere Vitrine mit Kompass) nach links oben ziehen, etwa auf (650,720), „Speichern“. „Raum-Overlay“ wieder zu, dann in die neue Lochfläche klicken, etwa links hinter der Vitrine (700,735): Lio läuft nur noch bis an ihren Rand. Die Unterkante nicht verschieben: Bei (830,835) liegt ein `walkTo`, sonst meldet der Validator `room.point-outside-walkable`. | „Die Fläche ist blau, Löcher sind rot. Speichern schreibt in die `room.json`, das Spiel lädt sofort neu, Lio läuft den neuen Weg.“ Die Statuszeile zeigt `content/rooms/galerie/room.json`, geändert wird `demo/rooms/galerie/room.json`. | FA-DEV-10, Hot Reload ohne Verlust des Spielstands (FA-DEV-08) |
| 3:00 | Werkstatt | Tür zur Rotunde, dann Tür zur Werkstatt (Zahnrad). Kolbens Begrüßung abwarten. Rechtsklick auf das Fass, „Nehmen“. Rechtsklick auf den Spender, viermal „Benutzen“ (Lio steht links daneben, jedes Mal ausreden lassen). | „Funkenpulver ist ein Alchemiegegenstand, unbegrenzt. Zahnräder sind Questgegenstände mit Höchstmenge drei.“ | Inventar mit Anzahl, Höchstmenge |
| 4:30 | Werkstatt, Konsole | F12, `window.__engine.errors()` eintippen. | „Das vierte Zahnrad hat die Engine abgelehnt, mit stabilem Fehlercode.“ Die Liste hat genau einen Eintrag: `inventory.quest-limit`. | `inventory.quest-limit` |
| 5:00 | Werkstatt | Rechtsklick auf die Ölkanne, „Nehmen“. Im Inventar Rechtsklick auf die Ölkanne, „Kombinieren mit …“, „Zahnrad“. Im Inventar Rechtsklick auf das geölte Zahnrad, „Benutzen mit …“, dann Linksklick auf die Siegelpresse. Rechtsklick auf Hubert, „Geben …“, „Huberts Ölkanne“. | „Ein Flag, und die Presse tauscht ihr Bild. Hubert gibt uns dafür den Maschinenraum frei.“ | `combine`, `useItem`, Raumteile wechseln, `wait`, `give` |
| 6:00 | Maschinenraum | Tür zur Rotunde, Maschinenraum-Tür (jetzt offen). Kolbens Begrüßung abwarten. Rechtsklick „Benutzen“ auf Hebel B, dann auf Hebel C, dann auf den Hauptschalter. Lio stellt sich vor den Hebel, den er bedient: in dieser Reihenfolge bleibt der nächste frei. | „Jeder Hebel ist ein Flag, jede Lampe eine Bedingung: UND, ODER, NICHT. Falsche Stellung, also kommt der `else`-Zweig mit einem Hinweis je dunkler Lampe.“ | Flags, `all`/`any`/`not`, `if`/`else` |
| 6:45 | Maschinenraum | „Benutzen“ auf Hebel C (zurück), Hebel A, Hauptschalter. Countdown abwarten. Rechtsklick auf den Schacht, „Nehmen“. | „Den Countdown kann man nicht vorspulen: normale Effektliste mit `wait`. Der Schacht war die ganze Zeit da, nur sein `visibleIf` war falsch.“ | `wait`, Hotspot-`visibleIf` live, Raumanimationen nur im Laufen |
| 7:45 | Bühne | Tür zur Rotunde, Tür zur Bühne (Maske). Kolbens Begrüßung abwarten. Rechtsklick auf den Scheinwerfer, „Benutzen“. Rechtsklick auf Kolben, „Reden“, dann „Wie funktionieren Dialoge eigentlich?“. | „Der Knoten setzt ein Flag, und in der Auswahl taucht eine neue Antwort auf“ („Was kann die Engine noch?“). | Raumteil mit Bedingung, Dialog mit Bedingungen und Knoten-Effekten |
| 8:45 | Bühne | „Zeigen Sie mir ein Theaterstück.“ Zwei, drei Sätze laufen lassen, dann klicken. Danach „Bravo! Bekomme ich ein Siegel?“ und „Tschüss, Frau Kolben.“ | „Kolben steht hinter der Brüstung, unten verdeckt. Ein Klick spult die Sequenz vor, das Ergebnis ist dasselbe: Vorhang zu, Kolben zurück, Flag gesetzt.“ | Zwischensequenz mit `walkTo`, `playAnimation`, verschachtelter Sequenz, Vorspulen |
| 9:30 | Fehlerraum live | Lio steht noch auf der Bühne. Im Editor in `demo/rooms/buehne/room.json` `"schemaVersion": 1` auf `2` setzen, speichern. Zu sehen: „Dieser Raum lässt sich nicht anzeigen“ mit `content.schema` und `content/rooms/buehne/room.json`, unten das Overlay „5 Fehler im Inhalt“ (dazu vier Folgefehler `content.ref-missing`: Foyer-Tür und Kolbens Dialog zeigen auf die Bühne). Zurück auf `1`, speichern. | „Ein Fehler stürzt nichts ab: Fehlerraum und Overlay zeigen Code und Datei.“ – „Korrigiert, und Raum und Spielstand sind wieder da, alle vier Siegel noch im Inventar.“ | `content.schema`, Fehlerraum, FA-DEV-07, FA-DEV-08 |
| 10:15 | Figuren-Vorschau | Zweiter Tab `/?dev=figuren`. Bei Kolben unter „verbeugen side“ und bei Hubert unter „fegen side“ auf „Abspielen“. | „Jede Animation in jeder Ansicht. Kolbens Rock bleibt stehen, Huberts Besen bleibt am Boden.“ | FA-DEV-15 |
| 11:00 | Finale | Zurück ins Spiel, Tür zur Rotunde. Kolben zeigt aufs Tor (etwa 2 s) und drängelt (etwa 4,5 s), beides abwarten, vorher öffnet sich kein Menü. Rechtsklick auf einen Torflügel (nicht unten in der Mitte, dort ist der Brunnen), „Benutzen“. Dann nicht mehr klicken: Das Finale dauert etwa 30 s bis „Ende“. | „Vier Siegel, ein Tor. Mit Funkenpulver gibt’s das große Feuerwerk.“ | `if` mit `all`, Raumteile, `hasItem`, `endGame` |
| 11:45 | Produktions-Build | Vorher gebaut: `npm run demo:preview` öffnen. | „Dasselbe Spiel ohne Overlay, ohne Figuren-Vorschau, ohne `window.__engine`.“ | FA-DEV-06 |

Die Zeiten sind eine Schätzung. Beim Durchlauf am Stück mit echten Klicks (6. 12. 2026, Chromium, 1600 × 900) dauerte das Spiel selbst knapp 8 Minuten: Intro und gesperrte Tür 36 s, Galerie 58 s Begrüßung und Rundgang, Siegel und Gemälde 19 s, Raum-Overlay 6 s, Werkstatt 82 s Fass und Spender, 40 s Ölkanne bis Hubert, Maschinenraum 43 s falsch und 43 s richtig, Bühne 53 s bis zur neuen Antwort, 37 s Stück bis Siegel, Fehlerraum 3 s, Figuren-Vorschau 3 s, Finale 43 s (davon 30 s vom Tor bis „Ende“). Etwa 4 Minuten kommen für Editor, Konsole und Erklären dazu. Wird es knapp, lass die falsche Hebelstellung im Maschinenraum weg (gleich A und B hoch, etwa 30 s gespart).

Danach [aufräumen](#aufräumen-nach-einer-vorführung).

Hinweis: Ein Klick während des Finales spult direkt bis zum Endbildschirm vor. Für die Vorführung also nicht klicken, bis „Ende“ erscheint.

## Abkürzungen über die Konsole

Nur im Entwicklungs-Build. `window.__engine` (Datei `src/engine/dev/testHandle.ts`) bietet `getState()`, `setFlag(flag, on)`, `runEffects(liste)`, `dispatch(befehl)`, `errors()`, `ended()`, `speak(akteur, ms)` und `getRecording()` (Lösungsweg-Rekorder, FA-DEV-11).

| Ziel | Eingabe |
|---|---|
| Zustand ansehen | `window.__engine.getState()` |
| Flag setzen, löschen | `window.__engine.setFlag("buehne.scheinwerfer-an")`, `window.__engine.setFlag("buehne.scheinwerfer-an", false)` |
| Gegenstand geben | `window.__engine.runEffects([{ type: "addItem", item: "funkenpulver" }])` |
| Raum wechseln | `window.__engine.runEffects([{ type: "changeRoom", room: "buehne", spawn: "von-foyer" }])` |
| Fehler ansehen | `window.__engine.errors()` |

Rezepte, jeweils eine Zeile mit dem Raumwechsel zuletzt. Erst die Flags, dann der Raum: Figuren und Gegenstände mit `visibleIf` prüft die Engine nur beim Betreten. Ohne `galerie.besucht` startet beim Betreten der Galerie der Hubert-Rundgang. Läuft noch das Intro, wartet `runEffects`, bis es vorbei ist (etwa 22 s nach dem Laden), `setFlag` wirkt sofort.

- **Zur Werkstatt:** `window.__engine.runEffects(["foyer.intro-gesehen", "galerie.besucht", "hubert.in-werkstatt", "item.galerie.siegel.taken"].map(f => ({ type: "setFlag", flag: f })).concat([{ type: "addItem", item: "siegel" }, { type: "changeRoom", room: "werkstatt", spawn: "von-foyer" }]))`
- **Zum Maschinenraum:** `window.__engine.runEffects(["foyer.intro-gesehen", "galerie.besucht", "hubert.in-werkstatt", "item.galerie.siegel.taken", "werkstatt.besucht", "werkstatt.presse-repariert", "siegel.werkstatt", "hubert.erlaubnis"].map(f => ({ type: "setFlag", flag: f })).concat([{ type: "addItem", item: "siegel" }, { type: "addItem", item: "siegel" }, { type: "changeRoom", room: "maschinenraum", spawn: "von-foyer" }]))`
- **Zum Finale:** `window.__engine.runEffects(["foyer.intro-gesehen", "item.galerie.siegel.taken", "siegel.werkstatt", "siegel.buehne", "siegel.maschinenraum"].map(f => ({ type: "setFlag", flag: f })).concat([1, 2, 3, 4].map(() => ({ type: "addItem", item: "siegel" })), [{ type: "addItem", item: "funkenpulver" }, { type: "changeRoom", room: "foyer", spawn: "von-buehne" }]))`. Kolben drängelt, dann Tor „Benutzen“.

## Lösungsweg in Kurzform

1. **Foyer:** Intro ansehen. Kolben gibt im Dialog Hinweise („Wo geht’s weiter?“) und bringt einen auf Wunsch zur Bühne. Die Siegeltafel zeigt, welche Siegel fehlen. Die Maschinenraum-Tür bleibt bis zur Erlaubnis in Schritt 3 gesperrt.
2. **Galerie:** Hubert fegt und zieht in die Werkstatt um. Siegel hinten im Lichtkegel nehmen (1).
3. **Werkstatt:** Funkenpulver aus dem Fass nehmen (für das große Feuerwerk). Spender benutzen: Zahnrad. Ölkanne nehmen, mit dem Zahnrad kombinieren: geöltes Zahnrad. Geöltes Zahnrad mit der Siegelpresse benutzen: Siegel (2). Ölkanne an Hubert geben: Erlaubnis. Hubert nimmt sie erst, wenn das Zahnrad geölt oder die Presse repariert ist.
4. **Maschinenraum:** Hebel A und B hoch, C unten, Hauptschalter: Countdown, die Maschine läuft, der Schacht öffnet sich. Siegel aus dem Schacht nehmen (3).
5. **Bühne** (jederzeit): Kolben ansprechen, „Zeigen Sie mir ein Theaterstück.“, danach „Bravo! Bekomme ich ein Siegel?“ (4).
6. **Foyer:** Mit allen vier Siegeln glänzt die Tafel, und Kolben drängelt. Tor „Benutzen“ oder „Öffnen“: Finale. Das Tor geht auf, es wird Nacht. Mit Funkenpulver großes Feuerwerk (vier Funkensterne), ohne nur Wunderkerzen (einer). Ende.

Wer die Werkstatt vor der Galerie betritt, findet weder Hubert noch Ölkanne. Kolben schickt einen dann in die Galerie. Den vollständigen Lösungsweg mit Abstechern (Schild, gesperrte Tür, Dialoge, Brunnen) hält `demo/walkthrough.json` in 44 Schritten fest. Der Test spielt ihn ab und erwartet am Ende `endGame`.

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
