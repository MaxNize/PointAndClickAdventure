# Licht im Wachgang

Ergänzt [Licht und Bild](licht-und-bild.md) um den Bogengang am Incendium aus Kapitel 2. Es ist immer Nacht. **Zwei Lichter teilen das Bild:** hinten der ruhige Schein aus den Rissen, vorn vier warme Fackeln.

## Lampen

| Lampe | Schicht | Aufgabe |
|---|---|---|
| `rissschein` | keine, Echtzeit | Hauptlicht. Es fällt durch die Bögen und legt lange Schatten von Pfeilern, Fackeln und Figuren auf den Boden |
| `rissglut-1` bis `-4` | `rissschein` | derselbe Schein, gebacken: leuchtende Laibungen und der Boden in den Öffnungen |
| `fackel-1` bis `-4` | je eine | Lichtkreis einer Fackel, gebacken |
| `nachtluft` | keine | wenig kühles Licht, damit die Mauer nicht ins Schwarze fällt. Sie steht rechts der Mitte, damit man dort Bank und Korb ahnt |
| `erinnerung` | `erinnerung` | goldenes, weiches Licht von links oben |
| `saum-riss`, `schein-links`, `schein-rechts` | nur Figuren | Lichtkante von hinten und das Flackern der Fackeln auf den Figuren |

- **Vier Fackeln sind gebacken, nicht in Echtzeit.** Ein Raum hat nur zwei Plätze für Lampen ohne Schatten. Jede Fackel hat deshalb eine eigene Schicht und hängt in `licht.json` am selben Flag wie ihr Raumteil. Sie geht in 250 ms aus und in 700 ms an.
- **Im Korb glüht nur, was in `part:fackel-N-brennt` liegt.** Korb, schwarzes Holz und Asche stehen immer da, gelöscht bleibt also ein dunkler Korb. Alles im Korb und er selbst sind gemalt (`bild`) und nehmen kein Licht an: Die Lampe schwebt nur 30 cm davor, `leuchten-glut` würde dort rosa und schwarzes Holz hell. Steckte sie im Korb, bräche das Backen mit `bake.lamp-in-wall` ab.
- **Die Lücke ist dunkel, weil nichts durchkommt.** Der Bretterschirm (`assets-src/wachgang-luecke`) hält den Schein der Risse ab, der Vorhang links die Fackel 4. Die Bretter überlappen, sonst fiele das Licht in Streifen hindurch. Die Decken sind gemalt wie der Korb der Fackel, denn deren Lampe schwebt nur 40 cm daneben. Beim Backen geht Licht durch Gemaltes hindurch, deshalb hat der Vorhang innen ein Futter aus `stoff`. `luecke.test.ts` prüft beides an den Lampen und Kameras des Raums.
- **Die Schichten flackern nicht.** Jede Änderung mischt das ganze Licht neu, vier flackernde Schichten wären zu teuer. Flackern dürfen nur Flammen und die Figurenlampen. Der `light`-Antrieb einer Fackel steht deshalb in einem eigenen Signal ohne `glow`, sonst übernähme die Schicht dessen Flackern.
- **Der Schein der Risse bleibt gleich:** kein Flackern, kein Antrieb, kein Klang, auch nicht in der Erinnerung. Er hat keine Rolle und bleibt in jeder Farbwelt, wie er ist. Der Fels ist fertig gemalt.
- **`rissschein` steht bei x 12,4, nicht in der Mitte.** So liegen Reginas Platz und beide Verstecke im Schatten der Pfeiler, und der erste Wächter wirft einen langen Schatten. Die Lampe steht hinter dem Fels, `near` 7,2 lässt ihn in der Schattenkarte weg. Beim Verschieben beides prüfen.
- **`rissschein` hält 1,4 m Abstand zur Glut der Risse.** Der Fels selbst ist gemalt, seine Glut (`leuchten-flamme`) nimmt aber Licht an. Stand die Lampe 30 cm dahinter, leuchtete eine Bruchfläche im dritten Bogen reinweiß. `fels.test.ts` rechnet das nach.
- **Keine der Fackeln wirft in Echtzeit Schatten.** Eine Lampe nur für Fackel 2 machte die vier ungleich und kostete den zweiten Schattenplatz. Die Schatten der Figuren kommen vom Schein der Risse.
- **Der Boden ist `stein`, die Mauer `putz`.** Im flachen Gegenlicht glänzen die Kellenzüge von `putz` und werden auf dem Boden zu hellen Flecken.

## Flammen und Klang

- **Flamme, Glut, Licht und Klang einer Fackel hängen am selben Flag.** Die Knoten `emit:flamme-N` liegen außerhalb der Raumteile, deshalb hat jede Flamme in `emitters.json` ein eigenes Signal. `wachgangFackeln.test.ts` hält alle vier zusammen.
- **Jede Flamme ist ein wehendes Feuer (`flame`) mit drei hellen Zungen (`candle`).** Das Feuer allein ist dünn: Vor dem dunklen Fels sieht man es, vor einem glühenden Riss nicht, dort schien die Fackel aus zu sein. Die Zungen `emit:zunge-N-links`, `-mitte` und `-rechts` sitzen zwischen den Scheiten, so sieht man ihren blauen Fuß nicht.
- **Jede Fackel knackt für sich:** vier verschiedene Feuer (`feuer` bis `feuer-4`), sehr leise, dazu `flamme-erlischt`, wenn eine ausgeht. Geht eine Wache von ihrem Posten, setzt sie die Lanze auf.
- **Am Fels gibt es keinen Klang.** Der Raumton ist Nachtwind mit etwas Hall.

## Stimmungen und Kameras

`wachgang-nacht` und `wachgang-erinnerung` ändern nur Belichtung und Kontrast, sie tönen nicht. Die Kamera beim Gespräch der Wächter steht in `szenen.json`: Ohne Marke zeigt sie die Wächter an der Lücke, mit der Marke `erinnerung` die am ersten Bogen. `r05-wachwechsel` beginnt in der Standardkamera, solange Regina spricht, und schneidet mit dem ersten Satz der Wache auf beide Wächter.

## Beim Ändern

`src/world/wachgang.test.ts` prüft den Schein der Risse, Schichten und Flags der Fackeln, die Kreise der Wächter und die Schatten auf den Verstecken, `wachgangFackeln.test.ts` Flammen und Klang und dass in den dunklen Bögen und in der Lücke höchstens ein Drittel vom Licht der Kreise ankommt. Nach jeder Änderung an Lampen, Hülle oder Standardkamera neu backen.
