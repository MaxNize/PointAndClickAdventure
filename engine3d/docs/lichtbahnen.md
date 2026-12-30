# Lichtbahnen

Ergänzt die [Bildkette](bildkette.md) um das Licht, das im Dunst eines Raums steht.

`src/render/shafts.ts` geht je Bildpunkt durch die Schattenkarte des Hauptlichts und sammelt Licht im Dunst. `src/app/lightShafts.ts` setzt die Quelle je Raum: `mainLight(raum)` und den Kasten um den Grundriss. Außerhalb des Kastens gibt es keinen Dunst, deshalb braucht es kein unsichtbares Dach vor der Bühne und keine Scheibe, die Tiefe schreibt. Die Schattenkarte gehört der Lampe, sie wird nicht noch einmal gezeichnet.

Räume ohne Hauptlicht zeichnen keinen der drei Durchgänge. Sobald ein Raum ein `look` und eine Lampe mit `shadow` hat, hat er Bahnen, Sonne und Kegel gehen beide. Stärke und Farbe: `picture.godrays`, `picture.haze`. Schaltet der Raum sein Hauptlicht und löst es keine andere Lampe mit `with` oder `seat` ab, geht der Dunst mit ihm aus.

## Fenster

Steht der Raum in `WINDOWS` (`lightShafts.ts`), sammelt der Dunst nur in einem dünnen Blatt mitten in der Bahn, geteilt durch die Sprossen. Über die ganze Dicke gerechnet kreuzt jeder Blick mehrere Scheiben, dann bleibt ein gleichmäßiger Schleier ohne Kante, egal wie stark. `strength` und `color` gelten dort statt der Werte aus `picture`. Die Farbe muss gelber und heller sein als die Wand dahinter. Läuft der Blick am Seitenrand des Blatts entlang, wenn eine Sonne am Fenster vorbeizieht, läuft er weich aus (`alongSide`, `paneLight`). Sonst steht eine senkrechte Kante im Raum.

## Buntes Glas

Nennt das Hauptlicht mit `glass` eine Scheibe ([Vertrag](vertrag/licht.md#buntes-glas)), gilt für jeden Punkt im Raum die Farbe dort, wo die Linie zur Lampe die Scheibe trifft. `src/render/glassLight.ts` rechnet das mit einer Matrix und einem Griff in ein kleines Farbbild, je Schritt im Dunst und einmal je Bildpunkt am Hauptlicht (`light.colorNode` am Platz `haupt`).

- **Kein neues Programm an der Tür:** Ohne Glas liegt ein weißer Punkt an, gewechselt wird nur die Bindung. Dafür hat jedes Material eine Textur mehr.
- **Dichterer Dunst (`HAZE.blades` in `shaftHaze.ts`):** Jeder Blick kreuzt mehrere farbige Strahlen. Mit der Dichte der anderen Räume bliebe davon ein grauer Schleier. Die Dichte ist deshalb höher, und wo viel Licht liegt, zählt es mehr. So bleiben die Schatten der Nähte als dunkle Blätter stehen.
- **Weicher Anschlag:** Dichter Dunst nähert sich `MOST` an. Abgeschnitten hätten alle Farben denselben Wert, und jeder dichte Strahl wäre grau.
- **Nur im Fächer:** Gerechnet wird nur, wo die Linie zur Lampe durch die Scheibe geht oder darunter. Die Schritte liegen damit enger.
- **Ohne Glas ändert sich nichts:** Die Werte sind dann 1, 0 oder die alte Dichte.
