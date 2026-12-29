# Nahe Ansicht

Solange die Bedingung einer Ansicht mit `near` gilt ([Vertrag](vertrag/kamera.md#nahe-ansicht)), fährt die [Folgekamera](kamera.md) dorthin, etwa an den Prüfungstisch (4,5 s), danach zurück. Der Code liegt in `src/features/director/`: `nearPlace.ts` sagt, welche gilt, `nearView.ts` fährt, `nearCheck.ts` prüft.

- **Rang:** Sie liegt unter der Drehung des Spielers und unter dem Pult: Drehen und Zoomen gehen weiter, Gespräche und Szenen gehen vor, und keine Eingabe ist gesperrt.
- **Dauer:** die kürzeste, die 85 % der Grenzen aus `scenes/calm.ts` und 30 % Größenänderung je s durch den Bildwinkel einhält. Wer unterwegs umkehrt, löst einen neuen Weg aus der laufenden Bewegung aus, Ort, Tempo und Beschleunigung bleiben stetig. Eine neue Richtung gilt erst nach 0,3 s, so pendelt nichts.
- **Pult:** Verdeckt ein Platz am Pult die Folgekamera ganz (`desk.covered`), springt sie ungesehen mit, und die Rückfahrt endet gleich auf dem richtigen Bild. Scheint sie noch durch oder läuft schon eine Rückfahrt (`desk.returning`), wartet sie.
- **Ohne Fahrt:** Nach dem Laden steht sie sofort da, nach dem Überspringen einer Sequenz mit eigenem Bild auch. Hatte die Sequenz keins, fährt sie. Lädt der Raum hinter einer Tür noch, bleibt das Bild, wie es ist. Nach einer Türfahrt steht erst die Standardansicht, dann fährt sie. Im Anbau gibt es sie nicht.
- **„Bewegung verringern“:** ein Schnitt, der nächste frühestens nach 1 s.
