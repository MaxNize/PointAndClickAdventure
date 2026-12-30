# Licht im Versteck

Ergänzt [Licht und Bild](licht-und-bild.md) um den Raum `druckerei` aus Kapitel 3: ein niedriger Ziegelkeller ohne Fenster mit einer einzigen Lichtquelle.

**Die Laterne steht hinter den Figuren.** Alle sind dunkle Umrisse mit einer Lichtkante auf der Laternenseite. Hell ist vor allem die gekalkte Rückwand, davor zeichnen sie sich ab. Eine Klappe an der Laterne schirmt die Kameraseite ab, deshalb bleibt vorn alles dunkel.

## Zustände

Geschaltet wird in `licht.json`. In jedem Spielstand gilt genau einer, `src/world/versteckLicht.test.ts` zählt nach. Beide liegen als Schichten in einer Lichtdatei.

| Signal | Quelle | Schichten | Stimmung |
|---|---|---|---|
| `brennt` | `laterne` an der rechten Wand, dazu die Flamme `part:flamme` | `laterne`, `laterne-luft` | – |
| `aus` | `treppe`, ein Streifen unter der Tür | `treppe` | `versteck-dunkel` |

- **Die Laterne** (`laterne`) wirft ihre Schatten flach durch den ganzen Raum auf die linke Wand. Sie flackert nicht: Bei Schatten dieser Größe wäre jede Regung unruhig.
- **Die zwei Leute** hinter der Presse stehen in deren Schatten. Eine eigene Lampe haben sie mit Absicht nicht.
- **`treppe`** liegt knapp über dem Boden an der Schwelle und läuft flach über die Ziegel. Sie sitzt mit `seat` auf dem Platz der Laterne und wirft echte Schatten. **Mit `seat` übernimmt sie auch den Dunst der Laterne** in ihrer Farbe und Stärke. Ohne `seat` ginge der Dunst mit der Laterne aus ([Lichtbahnen](lichtbahnen.md)). `treppenschein` hellt nur die Schwelle auf. Das leuchtende Teil unter den Bohlen (`part:spalt`) ist immer da und kupfern wie der Streifen auf dem Boden. Leuchtendes färbt die Farbwelt nicht mit, die Farbe steht deshalb im Modell. Es ist so schwach, dass es neben der Laterne kaum auffällt.
- **`versteck-dunkel`** hebt langsam die Belichtung, wie Augen, die sich gewöhnen. Sie tönt nicht. Hier regelst du nach, wie dunkel es ist, ohne neu zu backen.
- **`kellerluft`** ist das schwache Grundlicht in beiden Zuständen. Sie hat keine Schicht. Eine Schicht darf nicht `ruhe` oder `grund` heißen: So heißen die festen Teile des gebackenen Lichts, und die [Farbwelt](vertrag/farbwelten.md) griffe dort nicht.

## Figuren

| Lampe | Wofür |
|---|---|
| `saum-laterne`, `saum-treppe` | Lichtkante, je Zustand eine |
| `gesichtsschein` | zwischen den Plätzen des Gesprächs, zur Kamera hin. Er hilft nur bei Figuren, die man schon kennt: Fremde sind glatte dunkle Umrisse, auch bei sechsfacher Stärke bleibt ihr Gesicht schwarz |
| `figurenschein` | hält immer etwas Zeichnung in den Umrissen |

Figuren haben drei Plätze für `point`, alle sind belegt. `laternenschein` und `treppenschein` sind deshalb `roomOnly`.

## Kameras

| Ansicht | Wann |
|---|---|
| `standard` | folgt nur schwach (`factor` 0,4), damit die Laterne möglichst im Bild bleibt |
| `tuerseite`, `presse`, `wand` | [nahe Ansichten](vertrag/kamera.md#nahe-ansicht). `presse` und `wand` liegen nah beieinander, sonst dauert die Fahrt dazwischen zu lang (`room3d.near-jerky`) |
| `gespraech-…-player` | bei acht Antworten beide im Profil, die Köpfe über der Auswahl |
| `gespraech-…-knoten-…` | über die Schulter auf die Spielfigur, hinter ihr beide Schatten |

**Zwei Gespräche stehen in `szenen.json`:** `s5w1-ankunft` beginnt beim Betreten, `s6w4-aufbruch` an einem Gegenstand. Ansichten mit `gespraech-…` gelten nur, wenn man eine Figur anspricht, sonst bliebe die normale Kamera.

## Fallen

- `base.json`, `lights.json` und `licht.json` zählen zum gebackenen Licht, `cameras.json`, `szenen.json` und die Stimmungen nicht.
- Das Laufziel vor den Zetteln liegt links von ihnen. Weiter rechts verdeckt die Spielfigur sie, und bald fällt auch ihr Schatten darauf. Den Schatten rechnet ein Test nach.
