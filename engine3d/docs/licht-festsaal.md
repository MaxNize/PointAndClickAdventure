# Licht im Festsaal

Ergänzt [Licht und Bild](licht-und-bild.md). Farben und Stil folgen dem [Lehrsaal](licht-lehrsaal.md): kühles Silberblau, dunkel, starke Kontraste. Warm sind nur Lampen und Kerzen.

**Jeder Name ist ein Licht.** Sechzehn Lampen hängen in vier Reihen über den Tafeln und laufen auf das Fenster zu. In das Blech jeder Lampe ist ein Name geschnitten. Unter ihr liegt eine eigene Insel aus Licht auf Tisch, Bank und Boden, und darin steht derselbe Name noch einmal auf dem Holz.

| Schicht | Lampen | Wann |
|---|---|---|
| `regen` | `fenster-regen` (Hauptlicht mit Schatten), `himmel-regen`, `dach-regen` | Woche 6 |
| `sommernacht` | `fenster-nacht` (weiterer Stand derselben Sonne), `himmel-nacht`, `dach-nacht` | am Fest |
| `ruhe` | `schein-*` und `balken-*` von sieben Lampen, `gang-unten` (Treppe) | immer |
| `lampe-<id>` | je ein `schein` und ein `balken` | neun Lampen, einzeln schaltbar |

- **Inseln, die sich nicht berühren:** Jeder `schein` ist ein enger Kegel, der auf der Tischplatte einen Kreis von 50 cm Halbmesser trifft. Die Reihen sind 1,2 m auseinander, dazwischen bleibt es dunkel. Hinten hängen die Lampen tiefer, deshalb ist dort der Winkel größer und die Stärke kleiner. Ein Test wacht darüber.
- **Leicht zur Tafel geneigt:** Die Lampen hängen über der Kante zwischen Tisch und Bank. Jeder Kegel zielt 22 cm weiter zur Tischmitte, so liegt der Name in der Insel und die Bank bekommt noch ihren Rand.
- **`balken-*`** leuchtet aus dem Dach der Lampe nach oben. So hängt das Licht sichtbar am Balken, und mit der Lampe geht auch dieser Fleck.
- **Kein warmes Licht über alles:** Eine gemeinsame Lampe über den Tafeln füllt die Lücken zwischen den Inseln und färbt Wände und Boden rötlich. Figuren bekommen ihr warmes Licht aus den Messpunkten der Inseln und von `figuren-lampen`.
- **`saum-rechts`** leuchtet nur am Fest und nur auf Figuren, kühl von hinten rechts. `saum-fenster` allein zeichnet rechts im Saal nur die Seite zum Fenster. Stärke 4 genügt, ab 7 glänzen ganze Mantelbahnen. **Mit Spielstand prüfen:** Fremde haben keine Lichtkante, ohne die Flags `<name>.vorgestellt` steht der halbe Saal als schwarzer Umriss da.
- **Eine Schicht je Lampe** macht die Lichtdatei größer, im Bild kostet sie nichts: Gemischt wird nur beim Umschalten.

## Silber auf rötlichem Putz

`putz` ist im Baukasten rötlich, blaues Licht wird darauf violett. Der Festsaal malt ihn deshalb in der dunklen, kühlen Hälfte seiner Tönung (`tone` um −0,7), und das Licht hat deutlich mehr Grün als Rot. Dasselbe gilt für die Vorhänge aus `samt` (−0,95). Mehr Blau allein hilft nicht, es macht das Violett nur satter.

## Schrift

- Die Buchstaben sind echte Löcher im Blech mit Stegen (`assets-src/festsaal-lampen/letters.ts`), dahinter leuchtet `leuchten-gold`. Gleich dicke Striche sehen nach Leuchtreklame aus.
- Aus der Standardkamera ist die kleinste Schrift in Full HD mindestens 16 Bildpunkte hoch. Der Kasten darf nicht höher als 0,38 m werden, sonst verdeckt er die Reihe dahinter. Beides prüft `src/world/festsaal.test.ts`.
- Die Namen auf dem Tisch (`festsaal-tischnamen`) liegen in vier Lagen übereinander, damit der Rand weich ausläuft. Was auf den Tafeln steht, lässt sie frei.

## Was es nicht gibt

- **Keinen spiegelnden Boden:** Er zeichnete alle Gäste des Fests ein zweites Mal.
- **Keine Verdeckung im Festschmuck** (`kit.ambient(false)` in `festsaal-fest`): Tücher und Schnüre berühren sich überall, das gäbe dunkle Flecken.

**Ankunft** (`festsaal-ankunft`): Die zweite Einstellung beginnt auf Vitas Lampe und senkt sich dem Licht nach auf ihren Namen am Tisch. Das Neigen bleibt unter 6° je Sekunde, deshalb dauert die Fahrt gut 7 s und die letzte Pause im Ablauf 6 s.
