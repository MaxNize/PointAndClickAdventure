# Styleguide Figuren

Mit diesem Dokument lässt sich der Stil der bisherigen Figuren (Alchemistin, Lehrling, Meister, Erzalchemist, Schmied) auf beliebige neue Charaktere übertragen, von Hand oder mit Claude. Es beschreibt Format, Rig, Proportionen, Farben, Silhouette, Animation und die Fehler, die bei den bisherigen Figuren korrigiert werden mussten.

> **Kurzfassung:** Jede Figur besteht aus **SVG-Vektorformen** mit **CSS-Klassen statt fester Farben**. Sie hat **drei Ansichten** (Front, Seite, Rücken) mit **identischen Gruppen-IDs und Gelenkpunkten**. Im Spiel erscheint sie als **Scherenschnitt**: fast schwarz, ohne Außenlinien, mit **eigener Leuchtfarbe**. Erkennbar muss sie **am Umriss** sein.

Der Styleguide gilt für Figuren. Für Räume, Gegenstände, Palette und Oberfläche gilt der [Artstyle](../../artstyle.md). Wie die Dateien technisch für die Engine aussehen müssen, steht im [Asset-Vertrag](../../../architektur/asset-vertrag/figur.md). Den Weg vom Generator dahin beschreibt der [Export](../../figuren/_export/README.md).

| Datei | Abschnitte |
|---|---|
| diese Datei | 1 Grundprinzipien, 2 Technisches Format |
| [rig.md](rig.md) | 3 Rig: Pflicht-IDs und Drehpunkte |
| [koerper.md](koerper.md) | 4 Proportionen, 5 Gesicht, 6 Haare |
| [farbe.md](farbe.md) | 7 Farbsystem, 8 Scherenschnitt, 9 Leuchten, Glas, Effekte |
| [animation.md](animation.md) | 10 Laufanimation und Laufstil |
| [arbeitsablauf.md](arbeitsablauf.md) | 11 Arbeitsablauf, 12 Checkliste, 13 Bekannte Fehler, 14 Referenzbilder, 15 Prompt-Vorlage, 16 Dateiübersicht |

---

## 1. Grundprinzipien

1. **Scherenschnitt ist der Spielstil.** Die farbige Version ist die Entwurfs- und Referenzfassung. Im Spiel sind alle Figuren dunkle Silhouetten (Stil „Außenlinien: Aus“).
2. **Die Figur ist immer das Dunkelste im Bild.** Kein Hintergrund und kein Objekt darf so dunkel sein wie die Figur.
3. **Die Silhouette muss sprechen.** Jede Figur muss allein am Umriss erkennbar sein, zum Beispiel an Hut, Haaren, Werkzeug, Körperform oder Stab. Innere Farbstufen sind Bonus, nicht Basis.
4. **Jede Figur hat eine eigene Leuchtfarbe.** Augen, Gläser, Tränke und Kerne leuchten in dieser Farbe und unterscheiden die Figuren auch im Dunkeln.
5. **Eine Geometrie, zwei Stile.** Farbe und Scherenschnitt teilen exakt dieselben Pfade. Nur der `<style>`-Block ist ein anderer.
6. **Gleiches Rig für alle.** Gruppen-IDs und Drehpunkte sind bei allen Figuren gleich. Dadurch läuft jede neue Figur sofort mit der bestehenden Laufanimation.
7. **Stilisiert, nicht realistisch.** Proportionen dürfen und sollen übertrieben sein, wenn das die Figur stärker macht, zum Beispiel beim Hünen-Schmied oder beim gebeugten Greis.

---

## 2. Technisches Format

| Eigenschaft | Wert |
|---|---|
| Format | SVG, eine Datei pro Ansicht und Stil |
| Koordinatensystem | `viewBox="0 0 400 800"` |
| Mittelachse | x = 200 |
| Bodenlinie (Fußsohle) | y = 773 |
| Filter | **keine** (`feGaussianBlur` usw. sind zu teuer). Leuchten **nur** über `radialGradient` |
| Farben | **nur über CSS-Klassen**, nie als `fill="#…"` direkt am Pfad (Ausnahme: Hilfslinien) |
| Dateinamen | `<figur>_<front|seite|rueck>_<farbe|scherenschnitt>.svg` |

Größere Figuren (z. B. der Schmied) werden **nicht neu gezeichnet**. Die Wurzelgruppe wird um den Fußpunkt skaliert:

```svg
<g id="character" transform="translate(200 773) scale(1.28) translate(-200 -773)">
```

Dann muss die `viewBox` der Einzeldateien vergrößert werden, z. B. `-60 -130 520 920`.

