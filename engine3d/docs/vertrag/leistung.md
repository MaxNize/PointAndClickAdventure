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
| Gebackenes Licht je Raum | Richtwert 10 MB | Hinweis `light.large` |

`npm run bench` ist kein Teil von `npm run check`. Es braucht einen ruhigen Rechner mit Grafikkarte. Läuft nebenbei etwas anderes, sind die Zahlen wertlos.

Wie viele Dreiecke die Assets eines Raums zusammen haben, nennt `npm run check -- assets`. Türen zählen in beiden Räumen, Figuren zählen nicht mit.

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
