# Styleguide Figuren: Körper, Gesicht, Haare

Teil des [Figuren-Styleguides](README.md).

## 4. Proportionen und Körperbau

### 4.1 Grundraster (Standardfigur)

| Bereich | y-Wert |
|---|---|
| Hut-/Mützenoberkante | ca. 30–70 |
| Kopf (Stirn bis Kinn) | ca. 100–200 |
| Schulterlinie | 222–232 |
| Taille / Gürtel | 310–340 |
| Hüftgelenk | **352** |
| Knie | **550** |
| Stiefelschaft | ca. 700–730 |
| Fußsohle | **773** |

- Etwa 7 Kopfhöhen, Beine etwa 60 % der Figur: Anime-Proportionen.
- Die Figur wirkt durch **Körperform und Größe** unterschiedlich, nicht durch ein anderes Rig.

### 4.2 Körpertypen (Beispiele aus dem Projekt)

| Typ | Umsetzung |
|---|---|
| Zierlich (Alchemistin) | schmale Schultern, enge Taille, lange schlanke Beine mit Lücke zwischen den Oberschenkeln |
| Jugendlich (Lehrling) | schmal, gerade, langer Mantel verlängert die Silhouette |
| Kräftig (Meister) | breite Schulterplatten mit Stacheln, dicke Beine, **gerader, breiter Stand** |
| Gebrechlich (Erzalchemist) | schmale Schultern, dünne Beine, Buckel, Kopf nach vorn versetzt, stützt sich auf Stab |
| Hüne (Schmied) | Skalierung 1,28, Fassbauch, Keulen-Unterarme, Fäuste auf Kniehöhe, **kleiner Kopf** (scale 0,84), Kopf ohne Hals tief zwischen den Schultern |

### 4.3 Regeln

- **Seiten- und Frontansicht müssen gleich massiv sein.** Beine und Arme im Profil sind mindestens so dick wie von vorn. Häufigster Fehler: Profil zu dünn.
- **Beine nicht nach innen laufen lassen.** Von vorn und hinten stehen die Beine gerade, mit sichtbarer Lücke, die auch in der Silhouette erhalten bleibt.
- **Arme vom Körper lösen**, wo der Umriss sonst verschmilzt, z. B. Fäuste leicht abgespreizt (`rotate(12–16°)` an der Schulter).
- **Kleiner Kopf = mächtiger Körper, großer Kopf = jünger/niedlicher.** Kopfgröße bewusst einsetzen.

---

## 5. Gesicht

### 5.1 Frontansicht

- Breites, weiches Gesicht mit rundem Kinn.
- **Augen:** rund bis leicht mandelförmig, mittelgroß (nicht Chibi). Iris füllt fast das ganze Auge, kleine runde Pupille, ein Glanzpunkt oben, optional ein zweiter kleiner unten. Feine, gleichmäßig gebogene Wimpernlinie ohne schräge „böse“ Kante.
- **Augenbrauen:** kurz und kräftig, über dem Pony gezeichnet, damit sie sichtbar bleiben.
- Nase als winziger Strich, Mund als kurzer Strich, Rouge als weiche Fläche.
- Alter oder Charakter über Details: Falten (`wrinkle`), Brille, Pausbacken, buschige Brauen, Bart.

### 5.2 Profil

Das abgestimmte Profil (Pfad `side_face` in `side.py`) wird von allen Figuren wiederverwendet:

- Stirn fast senkrecht, kleine Delle an der Nasenwurzel.
- Nasenspitze knapp unter Augenhöhe, Nase steht klar vor.
- Von der Nase schräg zurück über die Lippen. Das Kinn liegt hinter der Nasenspitze.
- Kurzer gerader Kiefer, der in einem Bogen zum Ohr hochläuft.
- **Auge im Profil:** schmales, hohes Oval **ohne sichtbares Augenweiß**, mit Glanzlicht oben, Wimpernbogen um das Auge und Unterlid nach hinten.
- **Hauptfiguren** (Alchemistin, Lehrling, Meister, Erzalchemist, Schmied) behalten ihre abgestimmten Profile.
- **NPCs und neue Nebenfiguren** bekommen ein eigenes Profil aus dem Generator `profile.py` (`profile(...)` bzw. `preset(name)`). Stirn, Hinterkopf und Halsanschluss sind bei allen gleich, deshalb passen Haare und Hüte weiter. Variiert werden:
  - `nose`: `pointy` (Anime-Standard), `straight`, `upturned` (Stupsnase), `button` (Knollennase), `hook` (Hakennase)
  - `L` Nasenlänge, `ty` Höhe der Nasenspitze, `lip` Lippenposition
  - `chin`, `cy` Kinnvorsprung und -höhe, `jaw` (`soft`, `round`, `square`), `jx` Kieferlänge, `double` Doppelkinn
- Faustregel: Junge Figuren haben kurze Stupsnasen und kleine runde Kinne. Kräftige Figuren haben gerade Nasen und kantige, tiefe Kinne. Alte oder gelehrte Figuren haben Hakennasen und fliehende Kinne. Die Silhouette soll das Profil allein am Umriss unterscheidbar machen.
- Den Mundstrich liefert der Generator passend mit (`["mouth"]`).

---

## 6. Haare: wichtigste Regel

> **Haare müssen in jeder Ansicht durchgängig sein.**

Dieser Fehler kam bei mehreren Figuren vor. Darauf achten:

1. **Seitenansicht:** Die Haare bedecken die **gesamte Kopfseite**: von der Kopfbedeckung über Schläfe und Hinterkopf bis zum Nacken bzw. zur Haarlänge. Es dürfen nicht nur Strähnen hinten heraushängen, während die Kopfseite nackte Haut bleibt.
2. **Keine Lücke zwischen Haaren und Hals.** Das Nackenhaar läuft bis an den Hals heran oder liegt über ihm.
3. **Bartträger:** Haar → Koteletten → Bart ist eine geschlossene Fläche ohne Hautstreifen dazwischen.
4. Das Ohr liegt **über** dem Haar (bei kurzen Haaren) oder wird ganz verdeckt (bei langen Haaren).
5. **Rückansicht:** Bei kurzen Haaren muss der Nacken sichtbar bleiben (Hals einzeichnen). Er darf nicht vom Rucksack verdeckt werden.
6. **Frisuren unterscheiden:** Jede Figur braucht eine eigene Haarform: Länge, Scheitel, Pony über einem Auge, abstehende Strähnen. „Immer gleiche Haare“ war ein Kritikpunkt.
7. **Pony unter Hutkrempen** muss sichtbar bleiben. Notfalls den Hut anheben (`translate(0 -12)`).
8. Bei Scherenschnitt-Problemen (gezackter Pony ergibt eine unruhige Stirnkante) können im Dunkelstil einzelne Gruppen ausgeblendet werden (`#side_bangs{display:none}`). Die farbige Version behält sie.

**Haarelemente:** Basisfläche (`hair`), helle Glanzsträhne (`hairshine`), dunkle Strähnenlinien (`hairline`), Cel-Schatten unter dem Pony (`cel`), Zacken an den Spitzen.

