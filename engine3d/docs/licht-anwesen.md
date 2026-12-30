# Licht im Salon

Ergänzt [Licht und Bild](licht-und-bild.md) um den Salon der Gründerfamilie aus Kapitel 2 (`kapitel2/world3d/anwesen/`). Es ist immer derselbe Winterabend. **Gegenlicht trägt das Bild:** Der Leuchter hängt hinter der Familie, sie sitzt als dunkle Reihe vor hellem Leinen. Blau kommt nur durch die Ritzen neben den Vorhängen.

## Lampen

| Lampe | Schicht | Aufgabe |
|---|---|---|
| `leuchter` | `leuchter` | Hauptlicht mit Schatten in Echtzeit, gebacken nur sein Rückwurf. Trifft Tafel, Schultern und Scheitel von hinten |
| `leuchterkranz` | `leuchter` | Schein der Kerzen auf Decke und Wänden |
| `kerze-1`, `kerze-2` | `leuchter` | Kerzen auf der Tafel |
| `bilderschein` | `leuchter` | warm auf die mittleren drei Porträts |
| `wandschein-tuer` | `leuchter` | warm auf die Tür, damit ihre Silberfäden zu lesen sind |
| `wandschein-ost` | `leuchter` | warm auf die rechte Wand, davor stehen in der Fahrt die Profile |
| `ritze-1` bis `-4` | `ritzen` | Abendlicht durch die Spalte neben dem Samt, als blaue Streifen auf dem Boden |
| `streif-2`, `streif-3` | `ritzen` | blauer Rand am äußersten Porträt links und rechts |
| `kopfende` | keine, Echtzeit | Gesicht am Kopfende der Tafel, mit stehendem Schatten |
| `grundfuell` | keine | wenig Grundlicht, damit die Ecken Zeichnung behalten |
| `kerze-1-figur`, `kerze-2-figur`, `saum-leuchter`, `figurenschein` | nur Figuren | Kerzenschein, Lichtkante von hinten und etwas Licht von vorn |

- **Die beiden Schichten schaltet niemand.** Der Raum hat einen einzigen Zustand, `lights.json` kennt weder `states` noch `moods`.
- **Alle Flammen stehen still, nur `kerze-1-figur` flackert leicht.** Sie wirkt nur auf Figuren. Eine flackernde Schicht mischte jedes Mal das ganze Licht neu.
- **`leuchter` hängt hinter der Familie** und zielt nach vorn. `angle` ist der halbe Öffnungswinkel: Über 65 Grad trifft er auch die Rückwand, und das Gegenlicht ist weg.
- **Die Familie ist ein Asset, keine Figur.** Sie bekommt weder `saum-leuchter` noch Kerzenschein der Figuren, ihre helle Kante kommt allein vom `leuchter`.
- **Zwei Lampen mit Schatten** sind das Höchste. `leuchter` und `kopfende` belegen beide Plätze.

## Fassade

`anwesen-fassade` steht im selben Raum, 30 m hinter der Rückwand. Sie ist gemalt (`bild`) und rechnet ihr Licht beim Bauen selbst (`assets-src/anwesen-fassade/light.ts`): Weder die Lampen des Salons noch das gebackene Licht erreichen sie. Das Signal `aussen` zeigt sie nur in der Sequenz `s3w20-fassade`. Die Kamera steht dabei schon hinter der Rückwand, sonst wäre der Salon im Bild. Es gibt sie nur in der Farbwelt `citrinitas`.

## Fahrt an der Tafel

`s3w20-tafel` folgt direkt auf die Fassade: 45 cm in 5 s die Tafel entlang, Blick zum Kopfende, 1,47 m hoch.

- **Seitlich bei z 3,54:** So steht die Kerze neben dem Gesicht am Kopfende, ihre Flammen bleiben unter den Augen. Bei 1,35 m Höhe und z 3,57 berühren sie das Auge.
- **Mindestens 25 cm Abstand** hält die Kamera zu allem im Raum, hier zum Kopf der vordersten Figur. Wer näher an die Familie rückt, muss höher fahren. `scenes.data.test.ts` prüft es.
- **Beginn bei x 3,55:** Weiter hinten schneidet der linke Bildrand einen Kopf an.
- **Dauer doppelt:** Die 5 s stehen in `szenen.json` und als `wait` in `content/cutscenes/s3w20-tafel.json`.

## Material und Licht

- **Olivton auf dem Parkett:** Er kommt nicht von den Lampen, sondern vom gelbgrünen Saum der Farbwelt, der auf flach gesehenem Boden voll wirkt. `matt` in `assets-src/anwesen-huelle/floor.ts` malt mehr Verdeckung auf die Stäbe und nimmt ihn zurück. Den Saum teilen sich alle Räume, er bleibt.
- **Metall ist Silber, kein Gold.** `anwesen.test.ts` liest dafür die Berichte aller Modelle.
- **Haar der Familie und der Porträts:** `bare` in `assets-src/anwesen-familie/head.ts` schneidet die Haut unter dem Haar aus. Endet eine Strähne mehr als 4,5 cm vor der Haarkante, sieht man in den Kopf.

## Beim Ändern

- `src/world/anwesen.test.ts` prüft Vorhänge, Ritzen, Laufwege und Material, `anwesenSicht.test.ts` Klickziele, Köpfe, Kamerafahrten und Lampen, `anwesenKlang.test.ts` den [Klang](partikel-physik-klang.md).
- Wer Hülle, Familie, ein anderes Modell des Raums oder eine Lampe ändert, backt neu: `npm run -s licht -- anwesen`. Kamera, Belichtung und Vignette brauchen das nicht.
