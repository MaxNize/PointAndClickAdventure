# Brett im Raum

Ein [Brett](../../../docs/architektur/asset-vertrag/brett.md) zeigt das Spiel als Papierstreifen über dem Raum. Mit einem Eintrag unter `boards` in `world3d/<raum>/szenen.json` liegt es stattdessen als echte Dinge auf einem Tisch (FA-E-62). Regeln, Befehle und Flags bleiben die des Kerns, hier steht nur das Bild. Die Datei zählt nicht zum gebackenen Licht.

## Beispiel

```json szenen
{
  "schemaVersion": 1,
  "boards": {
    "ablage": {
      "asset": "ablage-stuecke",
      "position": [2, 0.8, 1.5],
      "camera": "tisch-nah",
      "when": { "hasItem": "zettel" },
      "mat": { "node": "part:unterlage", "size": [0.49, 0.32], "round": 0.03, "thick": 0.0095 },
      "column": { "foot": 0.05, "empty": 0.046, "wide": 0.037 },
      "pieces": {
        "links": { "node": "part:stueck-links", "long": 0.046, "at": [-0.13, 0], "turned": 3, "outline": [[0, -0.013, 0, 0.013, 0.01]] },
        "rechts": { "node": "part:stueck-rechts", "long": 0.046, "at": [0.13, 0], "outline": [[0, -0.013, 0, 0.013, 0.01]] }
      },
      "glue": { "seams": ["part:naht-1"] }
    }
  }
}
```

Der Name ist die `id` des Bretts. Maße in Metern um die Mitte der Unterlage: `x` nach rechts, `z` zum Betrachter.

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `asset` | ja | Modell mit Stücken, Unterlage und Leim. Es steht nicht unter `assets` in `base.json`. Jedes Stück liegt flach auf 0, mit dem Ursprung in seiner Mitte. Alle Stücke liegen auf derselben Höhe, unter ihnen ist die Unterlage also eben. Die Materialien heißen `messing` (Stücke) und `leder` (Unterlage), auf einem Brett aus Papier sind sie frei |
| `material` | nein | `messing` (Vorgabe) oder `papier`, siehe [Papier](#papier) |
| `position` | ja | Mitte der Unterlage im Raum |
| `tilt` | nein | So schräg steht die Unterlage, 0 bis 60 Grad: hinten angehoben, gedreht um `position`, also um ihre Mitte. Die vordere Kante sinkt dabei, setz `position` um die halbe Tiefe mal Sinus höher. Ohne Angabe liegt sie flach. Die Lampen des Bretts drehen sich mit |
| `camera` | ja | Ansicht aus `cameras`, steil auf die Unterlage. Unter 3 Grad zu ihr trifft die Maus nichts |
| `when` | ja | Weggelegte Stücke bleiben auf dem Tisch, solange diese Bedingung gilt. Die Unterlage liegt immer da, außer sie hat ein eigenes `when` |
| `mat` | ja | `node`, `size` (Breite, Tiefe), `round` (Radius der Ecken), `thick` (Dicke). Freiwillig `carries`: Teile des Raums, die auf der Unterlage liegen und um die Dicke höher rücken. Freiwillig `when`: Nur solange diese Bedingung gilt, ist die Unterlage zu sehen, mit allem darauf und ihren Lampen. Am offenen Brett liegt sie immer da. Ohne Angabe ist sie immer da |
| `column` | ja | Die Plätze bilden eine Säule, der erste liegt oben. `foot`: Unterkante des letzten, `empty`: Länge eines leeren Platzes, `wide`: Breite. Ein belegter Platz ist so lang wie sein Stück |
| `pieces.<stück>` | je Stück | `node`, `long` (Länge auf dem Platz), `at` (Ort am Anfang), `outline` (1 bis 6 Strecken `[x1, y1, x2, y2, radius]` für den Schatten, `y` zeigt vom Betrachter weg) |
| `pieces.<stück>.wide` | nein | Breite eines flachen Streifens, siehe [Papier](#papier). Ohne Angabe zählt beim Greifen und Ablegen ein Kreis |
| `pieces.<stück>.turned` | nein | Um so viele Drehschritte liegt das Stück verdreht, wenn das Brett 0 zählt |
| `glue` | nein | Nach dem Bestätigen klebt alles zusammen, `seams`: Leim je Fuge, von oben nach unten |

**Verdreht beginnen:** Im Kern beginnt jedes Stück mit 0 Drehschritten. Soll es am Anfang verdreht liegen, nimm `turned`, und in `solution` des Bretts so viele Schritte, dass beides zusammen eine volle Umdrehung ergibt.

**Reihenfolge der Stücke:** `Tab` und die Papierstreifen gehen die Stücke so durch, wie `pieces` im Brett sie nennt. Diese Reihenfolge darf nicht die der Plätze sein, auch nicht rückwärts. Ein Test prüft das für alle Bretter.

**Karte zum Wegplanen:** Ein Brett mit [`rule: "plan"`](../../../docs/architektur/asset-vertrag/brett.md#karte-zum-wegplanen) liegt genauso im Raum (FA-E-74). `pieces` nennt alle Stücke, auch die mit Bedingung: Wer nicht zur Wahl steht, fehlt samt Schatten. `Tab` geht die Stücke nach ihrem Namen durch. Ihre Orte (`at`) wählst du selbst, sie dürfen nicht zeigen, wer wohin gehört. `glue` und `turned` gibt es hier nicht. Namen der Stationen (`places[].text`) sieht man auf dem Tisch nicht. Eine Karte mit Namen bleibt deshalb bei den Papierstreifen, ein Eintrag hier ist ein Fehler. Nach dem Losgehen bleiben die Stücke liegen, solange `when` gilt.

## Papier

Mit `"material": "papier"` sind Stücke und Unterlage matt und behalten die Farben aus dem Asset. Die Lampe des Bretts ist kühler und schwächer, die Plätze sind feine Bleistiftlinien. Schrift ist ein eigenes Netz (`tafel`) unter dem Knoten ihres Stücks oder der Unterlage und bekommt dieselben Schatten.

- **Breite:** Gib jedem Streifen `wide`. Dann trifft man ihn bis 6 mm neben dem Rand. Hat ein Stück eine Breite, zählen am ganzen Brett Rechtecke: Lose Streifen liegen mindestens 4 mm auseinander, neben den Plätzen und ganz auf der Unterlage. Neben der Säule muss links und rechts Platz für einen Streifen sein, `at` liegt dort. Kein Streifen ist breiter als `column.wide`, bei einem drehbaren zählt der Kreis um ihn.
- **Anzahl:** Alle Streifen müssen zugleich lose Platz finden, auch ungünstig abgelegt. Bei gleicher Länge sind höchstens `2 · (⌊z / (long + 0,004)⌋ + 1)` erlaubt, `z` = halbe Tiefe der Unterlage − 0,004 − `long` / 2. Auf 0,24 Tiefe sind das sechs Streifen mit 0,034, aber nur vier mit 0,046. Liegen links und rechts mehrere nebeneinander, sind es mehr. Bei verschiedenen Längen rechnet die Prüfung mit der größten.
- **Aufgemalte Zeilen:** Die Plätze stapeln sich nach `long`. Zeilen auf der Unterlage passen nur, wenn `long` jedes Streifens gleich `empty` ist.
- **Verdreht liegen** kann ein Streifen nur, wenn das Brett `turns` hat. Sonst nennt auch die Hilfe das Drehen nicht.

## Leim

**Zeit für den Leim:** Er braucht 4 Sekunden, dann schneidet die Kamera zurück. So lange wartet der Kern: `solved` beginnt mit `{ "type": "wait", "ms": 4000 }`, bei `after: "end"` auch `wrong`, und mit `limit` immer `limit.effects`. Danach nehmen die Effekte die Stücke weg, und der Raum zeigt sein Ergebnis. Lag etwas falsch, zieht der Leim es krumm.

## Bedienung

| Handlung | Maus | Tasten |
|---|---|---|
| Nehmen und ablegen | ziehen, oder klicken und noch einmal klicken | `Tab` wählt, Eingabe nimmt und legt ab |
| Führen | Maus | Pfeile, über die Plätze und zur Seite |
| Drehen | Mausrad oder Rechtsklick | `Q` und `E` |
| Bestätigen, weglegen | Knöpfe | `Tab` zum Knopf, `Esc` legt weg |

- Der Knopf zum Bestätigen heißt wie `confirm` des Bretts und ist gesperrt, solange ein Stück fehlt. Auf einer Karte heißt er wie `go` und ist nie gesperrt.
- Passt ein Stück auf einer Karte nicht, kehrt es zurück, und sein Satz steht mit dem Namen davor über den Knöpfen, bis man wieder eines nimmt.
- Sätze am offenen Brett stehen als Zeile über den Knöpfen, Klick oder Eingabe beendet sie. Auch auf einem Knopf beendet die Eingabe zuerst den Satz, erst die nächste drückt den Knopf.
- Alles rastet gleich ein. Weder Bild noch Klang noch der Text für Vorleser sagt, ob es stimmt.
- Wo ein loses Stück liegt, merkt sich das Spiel nur bis zum Laden. Plätze und Drehungen stehen im Spielstand.
- Lädt das Modell nicht, erscheinen die Papierstreifen.

## Regeln

| Regel | Code |
|---|---|
| Brett, Ansicht und Knoten gibt es, `pieces` nennt genau die Stücke des Bretts, `turned` ist kleiner als `turns`, `seams` hat eine Fuge weniger als das Brett Plätze, und die Effekte warten auf den Leim. Streifen mit `wide` sind nicht breiter als die Plätze, passen alle zugleich daneben und liegen am Anfang dort. `mat.carries` steht nicht neben `mat.when` oder `tilt`: Diese Teile rücken nur gerade nach oben und schwebten sonst oder steckten in der Unterlage. Eine Karte hat kein `glue` und keine Namen (`text`) an ihren Plätzen | `room3d.board-look` |
| `boards` steht nur in `szenen.json` | `room3d.scenes-only` |
