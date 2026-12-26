# Planetenwerk

Das Lehrgerät unter dem Deckenbalken des Lehrsaals (`assets-src/planetenwerk`): eine goldene Sonne, darum sechs geteilte Ringe, fünf davon mit einer Kugel aus Blei, Zinn, Eisen, Kupfer oder Silber. Eine Halterung ist leer. Alles hängt schräg zur Klasse hin, damit man die Ringe von den Bänken und aus der Standardkamera als Ellipsen sieht.

## Aufbau

| Datei | Inhalt |
|---|---|
| `measures.ts` | Neigung, Ringe, Schichten, Zahnzahlen. **Hier** änderst du Größe, Lage und Tempo |
| `works.ts` | Platinen, Zahnräder, Welle, Windfang |
| `rings.ts` | Ringe mit Skala, Speichen, fester Teilkreis und seine Bögen |
| `seats.ts`, `balls.ts` | Halterungen und Kugeln |
| `hanging.ts` | Schuh am Balken, Stange, Gabel mit Gradbogen |

- **Schichten:** Jeder Ring liegt in seiner eigenen, 2,2 cm hohen Schicht. Hängende Kugeln sitzen an den unteren Ringen, stehende an den oberen. Nur so läuft keine Speiche durch einen Fuß. Der Test `planetenwerk.test.ts` rechnet das für jede Stellung nach.
- **Getriebe:** Sechs Räder an der Achse kämmen mit sechs Rädern einer Welle. Jedes Paar hat zusammen 64 Zähne, also überall denselben Achsabstand. Aus den Zähnen folgt das Tempo, die inneren Ringe laufen schneller.
- **Metalle** unterscheiden sich in Form und Oberfläche: Blei verbeult mit Gussnaht, Zinn gedreht mit Rillen, Eisen gehämmert, rostig, mit genietetem Band, Kupfer aus gelöteten Bahnen mit Grünspan, Silber halb blank, halb angelaufen.

## Bewegung (`kapitel1/world3d/lehrsaal/planetenwerk.json`)

- **An** im Unterricht (Signal `unterricht`): erste Vorlesung, Alchemie-Techniken, Projekt in Woche 2. Sonst steht es. Es läuft in 11 s an und in 16 s aus, die Welle macht 1,3 Umdrehungen in der Minute. Der Klang `planetenwerk` folgt derselben `phase`.
- **Übersetzungen:** Ändert sich eine Zahnzahl, passt `ratio` nicht mehr. Der Test nennt den richtigen Wert.
- **Glimmen:** Um Blei, Zinn und Gold liegen feine Fäden (`pivot:planetenwerk-schein-<metall>`), sonst dunkel. Sie glimmen, wenn in der Szene von diesem Metall die Rede ist, geschaltet über Marken in `szenen.json`. Braucht eine Szene ein weiteres Metall, bekommt dessen Kugel in `balls.ts` ein `glow`.
- **Schwanken:** Alles Hängende steckt in `pivot:planetenwerk-gehaenge` mit dem Drehpunkt am Balken. Für eine spätere Szene genügt eine Bewegung `sway` auf diesen Knoten und ein Signal, das sie einschaltet. Ohne Signal liefe sie immer, deshalb steht sie noch nicht in den Daten.
