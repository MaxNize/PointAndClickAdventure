# Eröffnung des Hauptspiels

Vom Klick auf „Beginnen“ bis zu dem Bild, in dem man spielt: 54 Sekunden, eine einzige Einstellung ohne Schnitt. Sie läuft in Echtzeit in der Engine, nie als Video. Stand: Entwurf in Grau. Er zeigt Rhythmus, Kamera und Umrisse. Oberflächen und Klang fehlen noch.

**Code:** `src/hauptspiel/`, geladen über `@game` ([Welches Spiel](inhalt-und-raeume.md#welches-spiel)). Der Raum selbst besteht nur aus JSON: `hauptspiel/content/rooms/vorplatz` und `hauptspiel/world3d/vorplatz`.

| Datei | Inhalt |
|---|---|
| `opening/ride.ts` | alle Werte der Fahrt als Daten (`Cut`), dazu die Rechnung `lookAt` |
| `opening/{spline,calm}.ts` | Kurve mit stetiger Beschleunigung, Messung von Ruck und Schwenk |
| `opening/index.ts` | Ablauf: Titel, Gefährt, Kamera, Übergabe |
| `opening/steer.ts` | Zeit, Überspringen, „Bewegung verringern“, Blick zur Maus |
| `opening/card.ts` | Zitat, Linie, Ortsschild, Hinweis und Blende über dem Bild |
| `opening/seated.ts` | Cura und Vita im Gefährt, Abzüge der echten Figuren |
| `opening/tread.ts` | Stoß im Bild, wenn ein Fuß nahe der Linse aufsetzt |
| `title/` | Titel ohne Namen, seine Linie ist der Ladebalken |
| `forecourt/` | Kulisse: Gelände, Himmel, Gras, Incendium, Akademie, Licht |

## Ablauf

| Zeit | Was man sieht |
|---|---|
| Titel | Dunkel und eine Linie aus Licht. Sie wächst mit dem Ladestand auf 60 % der Bildbreite |
| 0 bis 12,5 s | Zitat in 2,6 : 1. Auf der Linie läuft ein Käfer auf einen Kiesel zu |
| 12,5 bis 17 s | Aus Violett wird Abend, die Balken gehen auf |
| 14 bis 26 s | gerade nach vorn durchs Gras, der Blick schwenkt langsam nach rechts: Der Käfer ist das Gefährt, der Kiesel das Incendium |
| 26 bis 32 s | unter dem Bauch hindurch, die Akademie steht zwischen den Beinen |
| 32 bis 40 s | an der Laterne vorbei hinauf zum Fenster |
| 40 bis 45 s | Ankunft, Ortsschild, das Gefährt kniet sich hin |
| 45 bis 54 s | am Panzer entlang, dahinter stehen Cura und Vita, dann die Standardansicht |

## Werte ändern

**Regel: ruhige Bewegung oder ein bewusster Schnitt, nie ruckartig.** Die Kamera fährt in langen Bögen, nimmt eine Bewegung erst auf, wenn die vorige ausgelaufen ist, und schwenkt nie kurz hin und zurück. Bis jetzt braucht die Fahrt keinen Schnitt.

Ein Stützpunkt in `path` hat Zeit, Ort, Blickrichtung (`yaw`, `pitch` in Grad), Bildwinkel, Unschärfe und Abstand der Schärfe. Mit `with: 1` zählt der Ort vom Boden unter der Mitte des Gefährts. `lookAt` rechnet zuerst alle Punkte in den Raum um und legt dann eine einzige Kurve hindurch, deren Beschleunigung stetig ist. Wenige Punkte mit 2 bis 5 s Abstand laufen am ruhigsten. Die Anfahrt (`approach`) ist eine Gerade mit einem einzigen Bogen im Tempo. `open`, `letterbox` und `exposure` sind Kurven über die Zeit, `marks` die Zeitpunkte für Text, Glut, Halt und Ende.

- **Zwei Fassungen:** `lang` (54 s) und `kurz` (38 s, kürzeres Zitat, ohne das Bild am Fenster), umschaltbar mit `?eroeffnung=kurz`.
- **Weitere Fassung:** ein neuer Eintrag in `CUTS`. Die Tests prüfen jede Fassung von selbst.
- **Letzter Punkt** ist die Standardansicht aus `base.json`, sonst springt das Bild bei der Übergabe.
- **Linie:** Titel, Zitat und Horizont liegen auf 74,5 % der Bildhöhe (`LINE`, dieselben Werte in `title.css`).
- **Halt:** Das Gefährt wird so gestellt, dass es bei `marks.halt` steht. Seinen Weg nennt `gefaehrt.json`. `cartAt` rechnet ihn nach. Ändert sich dessen Ende oder Tempo, zieht `CART` nach.

`ride.test.ts` prüft: 25 cm über dem Boden, Abstand zu Rumpf und Beinen, höchstens 9 m/s² in der Anfahrt und 4 am Gefährt, Schwenk unter 14° je Sekunde ohne Richtungswechsel binnen 2 s, Horizont auf der Linie, Ende auf der Standardansicht, Überspringen und die stehenden Bilder.

## Eingaben

- Im Zitat springt ein Klick oder eine Taste zur Fahrt. Danach zeigt der erste Klick 2 s lang den Hinweis, der zweite blendet ins Spiel. `Esc` springt sofort.
- Ab der Fahrt folgt der Blick der Maus um höchstens 1,5°.
- „Bewegung verringern“ zeigt vier stehende Bilder mit Blende, rund 24 s.

## Abschied

Der Abschied besteht nur aus JSON, mit den Kameras der Gespräche. Eine eigene Inszenierung fehlt noch.

1. Ein Klick auf Cura startet `cura-abschied`, `box-geben`, `cura-box`, `cura-antwort`, `gutta-kommt` und `gutta-abholung`. Gespräche geht man Zeile für Zeile durch, Zwischensequenzen überspringt ein Klick ganz. Danach liegt `box-der-mutter` in der Tasche.
2. Der Satz zur Box ist die erste Zeile von `cura-box.json` und lässt sich dort allein tauschen.
3. Ein Klick auf Professor Gutta oder den Weg startet `erster-schnitt` (Cura fragt „Hast du alles?“, beide winken) und danach mit einem Schnitt das Zimmer.
4. Im Zimmer läuft einmal `ankunft`: Gutta wartet draußen. Am Abend steht die Box dort, deshalb verlässt sie dann die Tasche.

## Ansehen

`npm run dev` mit `GAME=hauptspiel`. Als Bogen oder Film, Bild für Bild und damit ohne Ruckeln:

```bash
node tools/shots/eroeffnung.mjs --film eroeffnung.webm --bogen bogen.jpg
node tools/shots/eroeffnung.mjs --at 24.4,30.2,54.5 --spalten 3
```

## Kulisse

Räume kennen noch keinen Himmel, keine Weite und kein Gras. Deshalb baut `forecourt/` sie im Code des Spiels und hängt sie an den Raum `vorplatz`. Solange dieser Raum gilt, reicht die Kamera 1200 m weit, die Verdeckung ist aus und Figuren stehen im Gegenlicht. Sobald Räume das als Daten können, entfällt der Ordner.
