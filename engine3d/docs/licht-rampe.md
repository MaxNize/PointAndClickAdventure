# Licht im Ausgang

Ergänzt [Licht und Bild](licht-und-bild.md) um den Raum `rampe` aus Kapitel 3. Der Ausgang ist eine niedrige Ladehalle ohne Fenster: Links brennt eine einzige Fackel, nach rechts läuft alles ins Dunkel. Die Farben kommen aus der blassen Vorlage und werden in Kapitel 3 kupfern ([Farbwelten](vertrag/farbwelten.md)).

## Lampen

| Lampe | Aufgabe | Schicht |
|---|---|---|
| `fackel` | Hauptlicht mit Schatten, gebacken und in Echtzeit | `fackel` |
| `fackelschein` | kleiner Schein an der Wand um die Flamme, ganz gebacken, der Echtzeitplatz gehört `steinschein` | `fackelschein` |
| `raumschein`, `gang` | schwacher Rest, damit Karren und Seitengang lesbar bleiben | `schatten` |
| `aussenluft` | Nachthimmel auf Fassade und Erdrampe | `aussenluft` |
| `torschein` | warmes Licht hinter der Spielfigur, nur im Bild von draußen | – |
| `stein-blendet` | Leuchtstein, der die Wache blendet, mit eigenem Schatten | – |
| `steinschein` | kleiner Schein um den Leuchtstein in Vitas Hand, nur solange er blendet | – |
| `saum-fackel`, `saum-kuehl`, `figurenschein` | nur auf Figuren: warme Kante links, kühle rechts, etwas Licht von vorn | – |

`stein-blendet` und `steinschein` haben keine Rolle: Leuchtfarben färbt keine Farbwelt mit. Alle anderen Lampen haben eine. Den Stein dazu hält Vita während der Begegnung in der Hand und hebt ihn, wenn er blendet (`gives` in `szenen.json`). `steinschein` hängt mit `carried` an ihm. `stein-blendet` nicht, die Lampe steht dort, wo ihre Hand dann ist.

**Die Blendung ist kein Blitz.** Das Licht geht in 300 ms auf, steht ruhig und geht in 600 ms wieder aus. Es flackert nicht, aus Rücksicht auf lichtempfindliche Menschen. Die Lampe hat einen festen Ort, denn in dieser Szene steht die Spielfigur immer am selben Platz.

Die Stimmung `rampe-nacht` regelt nur Belichtung und Kontrast. Farbe darf sie nicht haben, das verbietet die Prüfung `palette.mood-tint`.

## Tor

Der rechte Flügel hat zwei Drehpunkte ineinander, ihre Winkel zählen zusammen. Geschaltet wird in `licht.json`.

| Lage | Signale | Wann |
|---|---|---|
| zu | – | bis zum Ende der Begegnung |
| angelehnt | `tor-angelehnt` | danach |
| offen | `tor-angelehnt` und `tor-offen` | ab `k3.r03.geloest` |

Beide Wechsel liegen in einem Schnitt, niemand sieht den Flügel springen.

## Das Bild von draußen

Nach der Lösung schneidet das Bild nach draußen und schaut zurück. Die Einstellung steht in `szenen.json` an `k3-r03-draussen` und gilt auch, wenn eine andere Szene diese startet. Gestartet wird sie immer über `k3-r03-hinaus`. Diese Sequenz wechselt gleich danach in die Druckerei, die Blende beginnt auf dem Bild von draußen. `k3-r03-blick` zeigt dasselbe Bild noch einmal, wenn man das offene Tor ansieht. Das geht nur noch in Spielständen, die nach der Lösung drinnen stehen; dort führt auch der Klick aufs Tor weiter.

- **Licht:** Die Marke `aussen` beider Szenen schaltet `torschein` an und `fackelschein` aus. So steht die Spielfigur als Umriss im warmen Tor.
- **Fassade:** `assets-src/rampe-aussen`, Maße in `rampe-huelle/plan.ts`. Sie füllt das Bild auch in 21:9, deshalb gibt es keinen Himmel. Genau ein Fenster ist hell.

## Prüfen

- `src/world/ausgangSicht.test.ts` baut die Modelle und schickt Strahlen aus den Kameras: Klickziele, glatte Wände, Fassade ohne Loch, freier Blick auf die Spielfigur.
- `src/world/ausgang.test.ts` spielt die Szenen: Lagen des Tors, Blendung, Kamera.
- `src/world/lampLayers.test.ts` gilt für alle Räume, siehe unten.

## Fallen

- **Eine Schicht darf nicht `ruhe` oder `grund` heißen.** Beide Namen benutzt die Engine selbst. Das Licht landet sonst im Grundlicht, und die Farbwelt färbt es nicht richtig um.
- **`base.json`, `lights.json` und `licht.json` gehören zum gebackenen Licht,** auch bei Lampen mit `"bake": "none"`. Wer dort etwas ändert, backt neu. `sounds.json`, `szenen.json` und `effekte.json` nicht.
- **Die Graukästen in `base.json` bleiben,** `kapitelKamera.test.ts` und `kapitelVerdeckung.test.ts` rechnen mit ihnen.
