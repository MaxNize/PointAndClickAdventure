# Leistung

**Die gemessene Leistung zählt.** Dreiecke, Zeichenaufrufe und Dateigrößen sind bei Räumen, Möbeln und Requisiten Richtwerte. Sie helfen beim Suchen, wenn etwas zu langsam ist. **Figuren haben feste Grenzen** je [Rolle](figur.md#dreiecke-und-rolle).

## Ziele

| Ziel | Wert | Prüfung |
|---|---|---|
| Bildrate auf dem Referenz-Laptop, 1440p, FSR Balanced (Faktor 0,57), Stufe Hoch | stabile 30 Bilder je Sekunde | `npm run bench` |
| Zeit der Grafikkarte je Bild, gleiche Einstellung | höchstens 28 ms | `npm run bench` |
| Neue Grafikprogramme beim Raumwechsel | 0, sonst ruckelt es | `npm run e2e` |
| Dreiecke je Asset | Richtwert `budget.triangles` | Hinweis `asset.heavy` |
| Dreiecke je Figur | feste Grenze nach `role` | Fehler `figure.triangles` |
| Dreiecke im Blickfeld, samt Figuren der Stufe `normal` | höchstens 2,0 Mio., ab 1,5 Mio. ein Hinweis | Fehler `room3d.triangles`, `npm run check -- szenengrenze` |
| Gebackenes Licht je Raum | Richtwert 10 MB | Hinweis `light.large` |

`npm run bench` ist kein Teil von `npm run check`. Es braucht einen ruhigen Rechner mit Grafikkarte. Läuft nebenbei etwas anderes, sind die Zahlen wertlos.

Wie viele Dreiecke die Assets eines Raums zusammen haben, nennt `npm run check -- assets`. Türen zählen in beiden Räumen, Figuren zählen nicht mit.

## Dreiecke im Blickfeld

`npm run check -- szenengrenze` startet beide Spiele im Browser und zählt in jedem Raum, was die Kamera zeichnet: in jedem Spielstand, den der Lösungsweg erreicht, aus der Standardkamera, aus jeder Kamera in `cameras.json` und entlang jeder Kamerafahrt in `szenen.json`. Dazu kommt die Eröffnung des Hauptspiels, jede Sekunde einmal. Neue Räume, Flags und Kameras zählen von selbst mit.

- **Je Raum gilt der Blick mit den meisten Dreiecken.** Über der Grenze nennt die Meldung ihn und die fünf größten Posten.
- **Schatten und Spiegelungen zählen nicht.** Die Zeile je Raum nennt die Dreiecke in den Schattenkarten daneben, und die Zahl mit feinen Figuren, wo eine im Bild steht.
- **Die Grenze steht nur in `tools/check/sceneLimits.json`.** Wer sie dort ändert, ändert die Zahlen in der Tabelle oben mit, ein Test vergleicht beide.
- Der Schritt braucht gebaute Assets (`npm run assets`), eine Grafikkarte und bis zu 10 Minuten. Er läuft in `npm run check`, nicht in der CI. Wie schnell der Rechner ist, spielt keine Rolle.
- Nicht gezählt sind Verwandlungen und Türfahrten, in denen kurz zwei Fassungen oder zwei Räume zugleich stehen.

Wer mehr Bilder je Sekunde will, wählt im Grafikmenü eine kleinere Stufe.

## Was viel kostet

| Teuer | Besser |
|---|---|
| Lampen, die in Echtzeit rechnen, vor allem mit Schatten | im [Licht](licht.md) backen (`"bake": "full"`) |
| ein neues Material | eins aus der [Liste](material.md#alle-materialien), mit anderer Tönung |
| viele kleine `part:` und `pivot:` | nur, was sich wirklich bewegt oder verschwindet |
| viele durchsichtige Flächen hintereinander | höchstens drei |
| viele gleiche Teile als eigene Netze | Kit-Funktion `instances`, bei unbewegten Teilen verschmilzt der Baukasten sie selbst |

## Vorgehen, wenn ein Raum zu langsam ist

1. Messen, nicht raten: `npm run bench` in diesem Raum.
2. Den größten Posten suchen: Schatten, Spiegelungen, Durchsichtiges, Figuren.
3. Eine Sache ändern, wieder messen.
4. Erst zuletzt Modelle vereinfachen. Danach neu backen.

## Kommt noch

- Zeichenaufrufe und Dateigröße je Raum.
- Grenzen für den Download. Vorschlag: erster Raum mit Titel höchstens 25 MB, jeder weitere 20 MB.
