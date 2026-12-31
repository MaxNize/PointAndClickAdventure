# Die 3D-Engine auf einen Blick, Teil 2

Hier stehen die Kapitel 7 bis 12. Spielstart, Überblick, Aufbau, Räume, Figuren und Kamera stehen in [Teil 1](handbuch.md).

## 7. Rätsel, Dialoge, Inventar und Rezeptbuch

![Ein Gespräch in der Demo](bilder/dialog.jpg "Ein Gespräch in der Demo: Antworten zur Wahl, links oben das Inventar.")

- **Rätsel** beruhen auf Bedingungen: Eine Tür öffnet sich erst, wenn etwas gesagt, gefunden oder erledigt ist. Zu jedem Kapitel gehört ein Lösungsweg als Datei. Der Rechner spielt ihn durch und merkt, wenn das Ende nicht mehr erreichbar ist.
- **Dialoge** verzweigen sich. Antworten wählst du mit Klick oder den Tasten `1` bis `9`. Eine gesperrte Antwort trägt ein Schloss, der Grund steht nicht dabei.
- **Inventar:** Gegenstände drehen sich als kleine 3D-Modelle in ihrem Fach. Du kannst sie groß ansehen, in die Hand nehmen und miteinander kombinieren.
- **Rezeptbuch:** Es liegt als 3D-Buch vor der Kamera. Ein bekanntes Rezept zeigt Zutaten und ein Gefäß, das sich beim Herstellen füllt. Seiten mit unbekannten Rezepten bleiben leer und verraten nichts.

![Das Rezeptbuch schlägt auf](bilder/rezeptbuch.jpg "Das Rezeptbuch schlägt auf.")

## 8. Klang und Effekte

**Alle Klänge rechnet der Code selbst**, es gibt keine einzige Tondatei. Das gilt für Schritte, Türen, Brunnen, Regen und Musik.

- Viele Klänge haben einen Ort im Raum, etwa ein Brunnen oder eine Uhr.
- Der Nachbarraum ist dumpf zu hören, bei offener Tür heller.
- Ein Raum bekommt seinen eigenen Hall, und Schritte passen zum Boden.

![Ein Putto wird zu Gold](bilder/verwandlung.jpg "Verwandlung in der Demo: Eine glühende Linie läuft über die Figur, dahinter ist alles aus Gold.")

**Effekte** schaltet ein Raum über seine Textdateien: Funken, Dampf, Flammen, Flüssigkeiten, flimmernde Hitze und Stimmungen, die das ganze Bild einfärben. Mehr: [Effekte](effekte.md), [Partikel, Physik und Klang](partikel-physik-klang.md).

## 9. Grafikstufen und Leistung

Taste `G` öffnet das Grafikmenü. Was du dort wählst, wirkt sofort und bleibt gespeichert. Nur ein Wechsel der Figurenmodelle gilt erst ab dem nächsten Start.

| Voreinstellung | Für wen | Was sie ausmacht |
|---|---|---|
| Niedrig | schwächere Rechner, Vorgabe ohne WebGPU | ohne Spiegelungen, Lichtbahnen und Tiefenschärfe, in 1920 × 1080 |
| Mittel | Laptops, Vorgabe ohne eigene Grafikkarte | alle Effekte, sparsamer gerechnet, in 1920 × 1080 |
| Hoch | Vorgabe mit eigener Grafikkarte | alle Effekte. Das Bild wird kleiner gerechnet und dann scharf vergrößert |
| Ultra | starke Grafikkarten | alle Effekte in voller Auflösung, feinere Figuren, auf 30 Bilder je Sekunde begrenzt |

Beim ersten Start wählt das Spiel die Stufe nach der Grafik des Rechners. Hast du selbst eine gewählt, gilt deine.

Das Vergrößern heißt **FSR**, im Menü „FSR 3.1 Upscaling“. Bei „Balanced“ rechnet die Karte nur 57 Prozent der Breite und Höhe, das spart viel Zeit. Unser Ziel in Hoch: stabile 30 Bilder je Sekunde bei einer Ausgabe von 2560 × 1440 auf unserem Referenz-Laptop.

Das Spiel nutzt **WebGPU**, den neuen Weg des Browsers zur Grafikkarte. Fehlt er, startet es mit dem älteren WebGL2, dann in Niedrig. Mehr: [Grafikstufen](grafikstufen.md), [Leistung](vertrag/leistung.md), [Bildkette](bildkette.md).

## 10. Inhalte selbst bauen

![Die Werkstatt der Demo](bilder/werkstatt.jpg "Die Werkstatt der Demo, ein fertiger Raum zum Abschauen.")

Neue Räume, Gespräche und Szenen brauchen in der Regel keine Änderung an der Engine. Creative liefert Bild und Beschreibung, die Entwicklung baut danach in 3D.

| Du willst … | So beginnt es | Anleitung |
|---|---|---|
| eine Vorlage liefern | ein Bild des Raums und eine Liste der Dinge zum Anklicken | [Vorlagen liefern](handbuch/03-vorlagen-liefern.md) |
| einen Raum anlegen | `npm run neu -- raum <name> --groesse 6x4.5x3.2` legt einen grauen, spielbaren Raum an | [Gerüst](handbuch/11-geruest.md), [Einen Raum bauen](handbuch/10-raum-bauen.md) |
| ein Gespräch schreiben | eine Skizze der Sätze und Antworten, daraus wird eine Dialogdatei | [Dialog](../../docs/architektur/asset-vertrag/aktionen.md#dialog) |
| eine Szene inszenieren | in Worten: Was ist im Bild, wann wechselt es, wer geht wohin? | [Eine Szene bauen](szene-bauen.md) |
| ein Rezept anlegen | Zutaten, Ergebnis und Seite im Buch | [Ein Rezept anlegen](handbuch/12-rezept.md) |
| eine Figur einbringen | fertiges Modell im Figurenraum prüfen, dann übernehmen | [Figuren-Import](figuren-import.md) |

Bewährt hat sich die Reihenfolge **erst grau und spielbar, dann schön**. Wege und Rätsel prüft man am besten, bevor jemand Möbel baut.

## 11. Was die Prüfungen fangen

Bevor eine Änderung ins Projekt kommt, prüft GitHub sie automatisch. Ist eine Prüfung rot, kommt sie nicht hinein.

| Prüfung | Fängt zum Beispiel |
|---|---|
| Inhalt | Ein Rätsel ist nicht mehr lösbar, ein Dialog verweist auf etwas, das es nicht gibt |
| Räume | Eine Tür passt nicht zum Nachbarraum, ein Ding lässt sich nicht anklicken |
| Modelle und Figuren | Falsche Maße, rutschende Füße, Figuren mit zu vielen Dreiecken |
| Licht | Eine Lampe wurde verschoben, das gebackene Licht ist veraltet |
| Kamera | Eine Fahrt ruckt oder streift eine Wand |
| Code | Tippfehler, unübersichtliche Funktionen, Tests, die nicht mehr stimmen |

Was eine Grafikkarte braucht, läuft von Hand auf einem unserer Rechner, zum Beispiel ein Durchlauf mit echten Mausklicks oder die Zählung der Dreiecke im Bild.

**Was keine Prüfung kann:** sagen, ob ein Raum stimmungsvoll ist, ein Rätsel Spaß macht oder ein Satz natürlich klingt. Dafür braucht es euch. Wie eine gute Rückmeldung aussieht, steht unter [Spielen und prüfen](handbuch/02-spielen-und-pruefen.md#eine-brauchbare-rückmeldung).

## 12. Wo steht was

| Ort | Was du dort findest |
|---|---|
| [`engine3d/README.md`](../README.md) | alle Befehle und alle Fachseiten |
| [`engine3d/docs/handbuch/`](handbuch/README.md) | Anleitungen: spielen und prüfen, Vorlagen liefern, Räume bauen |
| [`engine3d/docs/vertrag/`](vertrag/README.md) | jede Regel für Räume, Modelle, Figuren und Licht |
| `engine3d/hauptspiel/`, `engine3d/kapitel1/`, `engine3d/kapitel2/`, `engine3d/kapitel3/` | Räume, Dialoge und Rätsel von Prolog und Kapitel 1 bis 3 |
| `engine3d/assets-src/` | Bauanleitungen aller 3D-Modelle |
| `src/engine/core/` | der Spielkern |
| [`docs/creative/`](../../docs/creative/README.md) | Geschichte, Figuren, Stil. Achtung: verrät die Handlung |

### Glossar

| Wort | Bedeutung |
|---|---|
| Asset | ein 3D-Modell, etwa eine Tür oder ein Bett |
| Dreiecke | daraus besteht jede Oberfläche in 3D. Mehr davon sieht runder aus und kostet Rechenzeit |
| FSR | rechnet ein kleineres Bild scharf auf volle Größe hoch |
| Gebackenes Licht | vorher berechnetes, gespeichertes Licht |
| Graukasten | grauer Platzhalter, bis das Modell da ist |
| Hotspot | etwas im Raum, das man anklicken kann |
| Repository | der gemeinsame Projektordner auf GitHub |
| WebGPU, WebGL2 | zwei Wege des Browsers zur Grafikkarte, der neue und der ältere |

Mehr Begriffe erklärt der [Überblick](handbuch/01-ueberblick.md#begriffe).
