# Zwischensequenz

Eine Szene hat zwei Hälften:

| Hälfte | Wo | Wer sie liest |
|---|---|---|
| **Ablauf:** wer sagt was, welches Flag fällt, wie lange es dauert | `cutscenes/<id>.json` oder `dialogs/<id>.json` im Inhalt | Spielkern |
| **Bild:** Kamera, Schrift, Türen, Wege | `world3d/<raum>/szenen.json` | 3D-Engine |

Ohne Bild läuft die Sequenz in der Kamera des Raums. Dafür musst du nichts tun.

## Stand

Das Spiel zeigt alles, was hier steht. Abschied und Ankunft des Prologs sind so gebaut ([Eröffnung und Abschied](../eroeffnung.md#abschied)). Die Szenen der Demo stehen noch in TypeScript ([Kamera](../kamera.md#eigene-kamerafahrten-auffaltung-reparatur-hochfahren-theaterstück-finale)). Die Eröffnung bleibt Code.

Schritt für Schritt, mit einem ganzen Beispiel: [Eine Szene bauen](../szene-bauen.md).

## Beispiel zum Abschreiben

Die Sequenz heißt im Inhalt `box-geben` und dauert mindestens 9 Sekunden. Die Kamera gleitet zu den beiden, rückt langsam näher und geht mit dem ersten Satz der Mutter in ihr Gesicht. Dazu kommt eine Zeile Schrift.

```json szenen
{ "schemaVersion": 1,
  "scenes": {
    "box-geben": {
      "on": "cutscene",
      "ui": false,
      "marks": { "satz": { "when": { "says": "cura-lana-adoptivmutter" } } },
      "shots": [
        { "path": [
          { "t": 0, "position": [3.3, 1.2, 6.6], "target": [2.6, 1.2, 2.2], "fov": 25 },
          { "t": 5, "position": [3.2, 1.2, 6], "target": [2.6, 1.2, 2.2], "fov": 25 }
        ] },
        { "mark": "satz", "path": [
          { "t": 0, "position": [2.9, 1.3, 5.3], "target": [2.6, 1.3, 2.2], "fov": 23, "blur": 0.4 }
        ] }
      ],
      "look": { "letterbox": [[0, 0], [2, 1]] },
      "plays": [ { "do": "text", "lines": ["Am Morgen"], "at": [1], "until": 4 } ]
    }
  } }
```

Orte sind Meter des Raums `[x, y, z]`, Zeiten Sekunden. Du schreibst sie nicht selbst? Dann beschreib in Worten, was man sieht, bei welchem Satz es wechselt und was am Ende im Bild steht.

## Felder einer Szene

| Feld | Bedeutung |
|---|---|
| `on` | `cutscene` oder `dialog`. Der Name der Szene ist die ID der Sequenz oder des Gesprächs. Die Szene eines Gesprächs ersetzt dessen Ansichten `gespraech-*` |
| `marks` | benannte Zeitpunkte, siehe [Marken](#marken) |
| `shots` | Kameraeinstellungen der Reihe nach, mindestens eine |
| `look` | `exposure` (Helligkeit, 1 ist normal) und `letterbox` (Balken, 0 keine, 1,44 ist Kinoformat), je eine [Kurve](#kurven) |
| `plays` | [Bausteine](#bausteine): Schrift, Tür, Figur, eigener Code |
| `ui` | `false`: Knöpfe und Inventar sind weg, Sprechblasen bleiben. Überspringen geht wie in jeder Sequenz durch [Gedrückthalten](../kamera.md#überspringen) |
| `back` | Sekunden zurück zur normalen Kamera, `0` schneidet. Ohne Angabe dauert es mindestens 2 s und so lange, dass die Kamera ruhig bleibt. Bräuchte sie dafür länger als 6 s, bremst zuerst die laufende Bewegung. Reicht das nicht, schneidet sie, aber nie auf ein Bild, das fast dasselbe zeigt: Dorthin fährt sie bis zu 15 s. `"stay"`: Endet damit das Spiel, bleibt das letzte Bild stehen, und statt der Endkarte erscheint nur der Knopf „Noch einmal von vorn“ am unteren Rand |

## Einstellungen

- `path` mit **einem** Punkt steht, mit **zwei** zieht sie langsam vom ersten zum zweiten, **ab drei** läuft eine ruhige Kurve hindurch. Statt der Punkte geht der Name einer Ansicht aus `cameras`. `"standard"` ist die normale Kamera.
- Ein Punkt hat `t` (Sekunden ab Beginn der Einstellung, der erste 0), `position`, `target` (dort ist es scharf), `fov` und `blur`.
- `how`: `"gleiten"` (Vorgabe) oder `"schnitt"`. `sec`: Dauer des Gleitens. Ohne Angabe rechnet die Engine sie aus Weg und Drehung, mindestens 2,8 s.
- `mark` und `after`: Beginn, `after` Sekunden nach der Marke. Ohne Marke zählt `after` ab Beginn der vorigen Einstellung.
- Es gilt immer die **letzte** Einstellung, deren Beginn erreicht ist. Klickt jemand schnell weiter, entfallen überholte.

## Zeit und Raumwechsel

- Im Menü steht die Szene. Folgt die nächste innerhalb von 0,25 s, wächst ihr Bild über das alte, `exposure` und `letterbox` bleiben, bis sie eine eigene Kurve hat.
- Beginnt im neuen Raum gleich eine Szene, nimm für den Übergang `schnitt`: Das erste Bild gehört dann ihr. Bei einer Blende ist zuerst die normale Kamera zu sehen.
- **Endet eine Szene mit einer Abblende** (letzter Wert von `exposure` höchstens 0,2) und geht es danach durch eine Tür, fährt die Kamera nicht: Man sähe die Fahrt nicht. Sie schneidet im Dunkeln in den neuen Raum, und der blendet in 1,4 s auf. Hat die Szene dort eine eigene Kurve, die langsamer hell wird, gilt die Kurve. Anzugeben ist nichts. Ist das Bild nur gedämpft, fährt sie, und es wird unterwegs hell. Mit „Bewegung verringern“ bleibt es bei der Blende.
- **Ein Zeitsprung** (`zeit-*`) sagt die neue Woche vor schwarzem Bild als Schrift an, nie als Sprechblase. Die Sequenz beginnt mit `{ "type": "wait", "ms": 5000 }`, danach kommen die Flags. Beginnt sie schon im Schwarzen (`zeit-s5ferien` nach dem Vorspann), darf das `wait` zuletzt stehen. Ihre Szene im selben Raum heißt immer gleich: `"ui": false`, `"shots": [{ "sec": 0.4, "path": "standard" }]`, `"exposure": [[0, 1], [0.4, 0]]`, `"back": 1.4`, dazu `"plays": [{ "do": "text", "lines": ["Semester 4, Woche 7", "Nachts"], "at": [1.1, 1.9], "until": 4.9 }]`. Die erste Zeile nennt Semester und Woche, eine zweite braucht es nicht (dann `"at": [1.1]`). Beginnt die Sequenz in mehreren Räumen, braucht jeder diese Szene. Ist das Bild davor schon schwarz, steht dort `[[0, 0]]`. Führt danach keine Tür in den neuen Raum, nimm in `passages` eine `blende`: Ein `schnitt` spränge aus dem Schwarz ins Helle.
- **Beginnt die erste Szene im neuen Raum dunkel** (erster Wert von `exposure` unter 1) und fährt die Kamera durch die Tür, dunkelt das Bild in den letzten 1,4 s der Fahrt auf diesen Wert ab. Die Szene blendet von dort auf, ohne Sprung, und die Fahrt dauert nicht länger. Anzugeben ist nichts. Beginnt die Kurve erst an einer Marke, zählt 1. Wird die Szene schon auf der Fahrt übersprungen, bleibt es hell.
- Kommt die Spielfigur durch eine Tür ohne [`how`](raum.md#türen) und hat der Raum eine Ansicht `einfahrt`, endet die Türfahrt dort. Beginnt die erste Einstellung mit `schnitt` an genau diesem Punkt, geht die Fahrt ohne Naht in die Szene über, auch im Fenster schmaler als 16:9: Diese Einstellung hebt dort ihren Blick wie die Türfahrt. Müsste der Blick hinter der Tür dafür schneller als 20° je Sekunde drehen, rollt die Kamera stattdessen geradeaus aus und schneidet auf `einfahrt`. Die Fahrt dauert dadurch nicht länger. So macht es `korridor-ankunft`.
- Mit „Bewegung verringern“ steht jede Einstellung auf ihrem letzten Punkt, und jeder Übergang ist ein Schnitt. Läge der letzte Punkt fast auf dem Bild, das gerade steht (weniger als 0,5 m und 6° daneben und kaum anders vergrößert), bleibt das alte Bild: Ein Schnitt darauf wirkte wie ein Ruck. Das regelt die Engine, in `szenen.json` ist dafür nichts einzutragen. Eine Türfahrt gibt es dann nicht: Eine Blende endet gleich auf dem ersten Bild der Szene, die im neuen Raum wartet, auch wenn ihre erste Einstellung an der `einfahrt` beginnt. Schließt ein Gespräch direkt an eine Szene an und hat seine erste Einstellung ein `sec`, kommt ihr Schnitt erst nach dessen Hälfte: Sonst zeigte die Nahaufnahme die Hände, bevor sie etwas reichen. Ohne `sec` oder mit `schnitt` kommt er sofort. Ist vorher die nächste Einstellung dran, entfällt sie.

## Marken

| Form | Erreicht |
|---|---|
| `8.8` | so viele Sekunden nach Beginn |
| `{ "when": …, "after": 0.8 }` | so lange nach einem Auslöser |
| `{ "mark": "satz", "after": 0.8 }` | so lange nach einer Marke, die weiter oben steht |

- **Auslöser**, genau einer: eine Bedingung wie `{ "flag": "prolog.ende" }`, der n-te Satz einer Figur `{ "says": "<figur>", "nth": 2 }` oder etwas, das läuft: `{ "runs": "<sequenz oder gespräch>" }`. `player` ist die Spielfigur.
- Der **Wortlaut** eines Satzes ist nie ein Auslöser, sonst bräche jede Textkorrektur das Bild. Auch gezählte Schritte sind keiner.
- Einstellungen, Kurven und Bausteine nennen eine Marke mit `"mark"`. Dann zählen ihre Zeiten ab dort, sonst ab Beginn der Szene.
- Ab der Marke bis zum Ende der Szene gilt das Flag `szene.<id>.<marke>`, etwa für `signals`, `sounds` und `actors`. Es steht nicht im Spielstand. **Was bleiben soll**, etwa eine gelöschte Lampe, braucht ein Flag im Ablauf.

## Kurven

`[[Zeit, Wert], …]` oder `{ "mark": "satz", "keys": [[Zeit, Wert], …] }`. Die Zeiten wachsen, dazwischen läuft der Wert sanft.

## Bausteine

| `do` | Felder | Was er tut |
|---|---|---|
| `text` | `lines`, `at` (Beginn je Zeile), `until`, `line` | Schrift im Bild: eine Lichtlinie, die erste Zeile groß darüber, die weiteren kleiner darunter. Die Linie beginnt 0,7 s vor der ersten Zeile. Ohne `until` bleibt sie bis zum Ende. `"line": false` lässt Lichtlinie und Verlauf ins Dunkle weg, wenn im Bild schon eine Linie leuchtet. Dafür liegt ein dunkler Hof dicht um die Buchstaben. Ohne Linie und ab fünf Zeilen ist es ein Zitat: die Zeilen gleich groß in der Bildmitte, die letzte als Quelle kleiner und abgesetzt |
| `door` | `door` (Asset der Tür), `open` (Kurve, 0 zu, 1 offen) | bewegt eine Tür des Raums. Am Ende der Szene ist sie zu, also endet die Kurve bei 0 |
| `figure` | `who`, `points` (`[x, z]`, auf unebenem Boden `[x, z, Höhe]` in Metern), `speed` (m/s), `go` (`[von, bis]`), `faces` (Figur), `turn` ([Kurve](#kurven) in Grad), `clips` (`[Clip, von, bis]`) | führt eine Figur, auch neben dem Boden zum Laufen. Zwei Einträge für dieselbe Figur: Ab seinem ersten `go` gilt der spätere. Der erste Punkt gilt ab Beginn der Sequenz, auch vor der Marke und schon während des Raumwechsels davor. Nach dem Wechsel steht sie dort ab dem ersten Bild still. Beginnt die Sequenz ohne Raumwechsel, geht und dreht sie sich sichtbar dorthin, wenn der erste Punkt höchstens 0,25 m neben ihr liegt. Liegt er weiter weg, springt sie. Lass sie dann vorher im Ablauf hingehen (`walkTo`) oder beginne mit einem `schnitt`, der den Sprung verdeckt. Nur die Spielfigur geht durch eine Tür selbst hinein: Dort beginnt ihr Weg an der Tür. Lässt der Ablauf dieselbe Figur zugleich gehen (`walkTo`), sieht man nur den Weg der Szene. `turn` dreht sie im Stehen gegenüber der Richtung, in die sie sonst schaute: nach `faces`, ihrem Weg oder ihrem Platz. Positiv heißt gegen den Uhrzeigersinn, von oben gesehen. Mit `faces` bleibt der Kopf der anderen Figur zugewandt, so weit er reicht |
| `own` | `block`, `curves` | gibt eigenem Code des Spiels Zahlen, siehe unten |

**Rückwärts gehen:** Zeigt die Figur für „steht“ einen Clip, der rückwärts geht (`extras.stride` negativ, etwa `wischen` beim Hausmeister), blickt sie gegen ihren Weg. Wähl den Clip in `actors` mit einer Marke der Szene und geh genau mit dessen Tempo, sonst rutschen die Füße. Ihr Blick bleibt dabei stehen, auch wenn das Bild einmal ruckt.

**Eigener Baustein:** Das Spiel meldet ihn in `src/<spiel>/blocks.ts` an, mit Raum, Story und dem erlaubten Bereich je Kurve ([`blockSpec.ts`](../../src/world/blockSpec.ts)). Der Code dazu steht in den Extras des Spiels unter `blocks` ([`gameExtras.ts`](../../src/world/gameExtras.ts)). Er bekommt nur seine Gruppe im Raum und Zahlen: keine Kamera, keinen Kern, keine Figuren. Außerhalb der Szene ist er unsichtbar. Scheitert er, endet nur die Szene, und die Konsole nennt `scene.block-failed`. Jeder braucht eine eigene Story. Heute gibt es einen: `tuerlicht` im Zimmer des Prologs.

## Übergaben

Was jemand in der Hand hält, steht neben `scenes` unter `gives`. Es hängt an Flags und stimmt deshalb auch nach dem Laden.

```json szenen
{ "schemaVersion": 1,
  "gives": { "box": { "asset": "box-der-mutter", "from": "cura-lana-adoptivmutter", "to": "player", "hands": "beide",
    "held": { "flag": "vorplatz.box" }, "given": { "hasItem": "box-der-mutter" }, "stowed": 6 } } }
```

| Feld | Bedeutung |
|---|---|
| `asset` | Modell, der Ursprung ist die Mitte der Standfläche. Liegt er höher, wie die Mitte des Splitters, fasst die Hand trotzdem unten. Es steht **nicht** in `base.json`. Fehlt es, steht dort ein Graukasten |
| `from`, `to` | Geber und Nehmer. Ohne `to` und `given` trägt `from` ihn sichtbar vor sich her, solange `held` gilt |
| `held` | Bedingung: Ab hier hält ihn der Geber. Ohne Angabe holt er ihn erst mit `given` hervor |
| `offers` | Bedingung, freiwillig: Der Geber streckt ihn schon hin, bevor `given` gilt, etwa solange er darüber spricht (`{ "flag": "szene.<id>.<marke>" }`). Gilt sie nicht mehr, nimmt er ihn zurück. Braucht `held` und `to` |
| `given` | Bedingung: Er wandert zum Nehmer, einen Augenblick halten ihn beide |
| `stowed` | Bedingung oder Sekunden nach `given`: Er wird eingesteckt. Ohne Angabe bleibt er in der Hand |
| `raise` | freiwillig: `{ "when": …, "to": 1.45, "ms": 1200 }`. Wer ihn hält, hebt ihn, solange `when` gilt, den Ursprung auf `to` Meter über dem Boden (0,8 bis 1,8), so weit vor sich, wie der Arm reicht (Vita rund 0,35 m bei 1,45 m). Mit einer Hand liegt sie dabei unter ihm. `ms` dauert der Weg hinauf und wieder hinab |
| `hands` | `beide`, `links`, `rechts` oder ein Paar `["rechts", "links"]` für Geber und Nehmer, nur mit `to`. Links und rechts gelten, wenn man die Figur von vorn sieht, `links` ist das Gelenk `hand_l` |

- **Dauer:** mit beiden Händen 3,3 s hinüber und 1,7 s einstecken, mit einer Hand 1,7 s und 0,8 s. Gilt `stowed` schon, während er noch wandert, geht das gut doppelt so schnell.
- **Größe:** Eine Hand fasst Dinge bis etwa 12 cm Breite. Breitere, etwa eine Kiste oder einen großen Kolben, gibst du mit `beide`, sonst scheinen sie an der Hand zu kleben. Mit `beide` hält man Tiefes, etwa ein großes Buch, von selbst weiter von sich und fasst es näher an der Mitte.
- **Licht daran:** Eine Lampe mit `carried` wandert mit dem Gegenstand, siehe [Licht](licht.md#getragenes-licht).
- **Abstand:** Die beiden stehen 0,7 bis 0,8 m auseinander und sehen sich an. Weiter reichen Vitas Arme nicht: Bei 0,9 m greift eine Hand 4 bis 9 cm daneben, bei 1,1 m rund 25 cm. Über 0,85 m meldet die Prüfung `scene.give-far`, soweit beide Orte aus den Daten hervorgehen: aus `figure` in der Szene, sonst aus den Plätzen im Inhalt. In einem Gespräch genügt es, wenn der Weg irgendwo nah genug vorbeiführt.
- **Ohne Übergang** gilt der Stand beim Betreten des Raums, nach dem Laden und nach dem [Überspringen](#überspringen) einer Sequenz mit eigenem Bild. Im Menü ruht sie.
- Hängt `given` an einer Marke, gilt es nur bis zum Ende der Szene. Was bleiben soll, braucht ein Flag im Ablauf.
- Zu sehen ist er nur, solange man den sieht, der ihn hält. Trägt jemand ihn in den nächsten Raum, nennt ihn auch dessen `szenen.json` unter `gives`, mit demselben `asset`. Während der Türfahrt ist er nur einmal zu sehen.
- Was der Geber oder Nehmer sonst in der Hand hat, weicht aus: links auf den Unterarm, rechts an den Gürtel. Links hängt ein Korb unter dem Arm, etwas Flaches wie Guttas Klemmbrett liegt darauf, die Schrift nach unten. Was flach ist, erkennt die Engine an der Form. Mit `offers` hängt der Nehmer es selbst mit der Hand ein, das dauert 1,6 s. Greift die Hand nichts, bleibt es, wo der Clip es hält.
- Dasselbe Asset darf in einem anderen Raum unter `assets` stehen, wie die Box im Zimmer. Jeder Ort bekommt dann ein eigenes Exemplar mit dem Licht und den Materialien seines Raums, egal welcher Raum zuerst lädt.
- Eine Figur darf in mehreren Übergaben vorkommen, auch zugleich, wenn jede eine andere Hand braucht. Brauchen zwei dieselbe Hand, greift sie nach dem, was zuletzt kam, und der andere Gegenstand schwebt. Das meldet niemand.

## Überspringen

Wird eine Zwischensequenz übersprungen, steht der Spielstand sofort auf ihrem Ende. Für das Bild gilt eine Regel, ohne dass du etwas angibst:

> Hatte die Sequenz ein eigenes Bild, zeigt das nächste Bild den fertigen Raum: Alles steht am Ziel, und die Kamera schneidet auf die Endansicht. Steht sie schon dort, bleibt sie stehen.

| Was | im nächsten Bild |
|---|---|
| Türen, Klappen, Räder, Zeiger, Verwandlungen, Flüssigkeiten | am Ziel. Ein Rad dreht gleich mit voller Drehzahl |
| Clips mit `hold` und `once` | im Endbild |
| Clips mit `loop`, Puls und Flackern | laufen weiter, wo sie gerade sind |
| Lampen, Leuchten, Stimmungen | ganz an oder ganz aus. Abläufe mit `forMs` sind vorbei |
| Geräusche, die ein Drive schaltet | Seit Beginn der Sequenz begonnene enden in 0,6 s, neue beginnen nicht. Was davor begann, klingt aus |
| Teilchen aus `emit` | laufen weiter |
| Gegenstände einer [Übergabe](#übergaben) | beim Richtigen |
| Figuren | an ihrem Platz, in ihrer Richtung. Nur die Haltung blendet noch 0,18 s über |

Figuren und Modelle, die sich [auflösen](aufloesung.md#so-verhält-es-sich-im-spiel), stehen im nächsten Bild ebenfalls am Ziel.

- **Ein eigenes Bild** hat eine Sequenz, wenn ihre Szene mindestens eine Einstellung außer `"standard"` hat oder im Code steht (wie `finale` in der Demo). Es zählt auch, wenn die noch gar nicht dran war, und auch auf dem letzten Bild des Spiels (`endGame`).
- **Die Endansicht** ist die normale Kamera am Platz der Spielfigur. Schließt gleich die nächste Szene an, ist es deren erstes Bild, auch mit `gleiten`. `exposure` und `letterbox` stehen dann auf dem letzten Wert der übersprungenen Szene, bis die nächste eine eigene Kurve hat.
- **Ohne eigenes Bild** bleibt die Kamera, wo sie ist, und alles läuft in Ruhe zu Ende, etwa eine Tür. Schneidet die Kamera in diesem Bild trotzdem, etwa weil gleich eine Szene mit `schnitt` beginnt, steht der Raum auch dann am Ziel.
- **Führt die Sequenz mit Blende oder Schnitt in einen anderen Raum,** steht der alte bis dahin noch, wie er war. Am Ziel ist alles mit dem ersten Bild des neuen Raums. Geht es durch eine Tür, sieht man beide Räume, und beide stehen sofort am Ziel. Die Spielfigur geht dann von ihrem Platz im alten Raum durch die Tür. Lädt der neue Raum noch, wartet sie vor der Tür. Endet die Szene mit einer [Abblende](#zeit-und-raumwechsel), zeigt das nächste Bild gleich den neuen Raum, auch wenn sie beim Überspringen noch gar nicht begonnen hatte.
- **Führt sie mit `changeRoom` in denselben Raum zurück,** schneidet die Kamera auf den neuen Platz der Spielfigur, auch ohne eigenes Bild.
- **Was unmittelbar danach kommt,** steht ebenfalls sofort: Flags, die gleich hinter der Sequenz gesetzt werden, und was eine im selben Zug beginnende Sequenz als Erstes anstößt. Soll man es kommen sehen, setz ein kurzes `wait` davor.
- **Wartet in der Sequenz ein Gespräch auf eine Antwort,** hält das Überspringen dort an. Am Ziel steht der Raum erst, wenn die Sequenz ganz zu Ende ist, bei einer Sequenz in einer Sequenz also die äußere.
- **Spiegelungen** nimmt die Engine danach nach und nach neu auf. Sie zeigen noch kurz das alte Licht.

Wie es gebaut ist, steht unter [Kamera](../kamera.md#szenen-aus-szenenjson).

## Regeln

| Regel | Fehlercode |
|---|---|
| `szenen.json` enthält nur `scenes`, `gives`, `boards` ([Brett](brett.md)), `epilogs` ([Schattenbild](schattenbild.md)), [`timings`](zeitspiel.md) und `signals` mit `light` oder `glow`, und nur sie enthält Szenen. Sie zählt nicht zum gebackenen Licht | `room3d.scenes-only` |
| Sequenz, Gespräch, Ansicht, Tür, Clip, Figur und Marke gibt es | `scene.unknown`, `scene.camera-missing`, `scene.target-missing`, `scene.figure-missing`, `scene.mark-missing` |
| Die Figur sagt so viele Sätze, in irgendeinem Zweig | `scene.speaker-missing` |
| Jeder andere Auslöser kommt vor: Der Ablauf setzt das Flag, oder es kann schon vorher gelten. Im zweiten Fall prüft niemand, wann die Marke kommt. Mit `walkTo` oder Auswahl im Ablauf ist es nur ein Hinweis | `scene.never` |
| Jede Bedingung einer Übergabe (`held`, `offers`, `given`, `stowed`, `raise`) kann gelten: Irgendwo im Inhalt wird das Flag gesetzt oder der Gegenstand vergeben | `scene.never` |
| Solange eine Szene läuft, startet ihre Sequenz oder ihr Gespräch keine zweite | `scene.nested` |
| **Ruhige Kamera:** Beschleunigung bis 2 m/s², Schwenk bis 12 °/s, Neigen bis 6 °/s, Drehbeschleunigung bis 12 °/s², auch auf dem Rückweg. Zwei Schnitte liegen mindestens 1 s auseinander | `scene.jerky` |
| Alles ist fertig, bevor die Szene endet, eine Einstellung nach Gleiten **und** Weg. Geprüft für Sequenzen und `"stay"`. In der Szene eines Gesprächs zählen Sätze 0 s, weil man sie wegklicken kann, ebenso eine Sequenz darin. In einer Sequenz zählen Sätze voll, auch die eines Gesprächs darin: Ein Klick [blendet sie dort nur aus](../kamera.md#überspringen), Gedrückthalten beendet die ganze Szene. Mit `walkTo` oder Auswahl steht die Dauer nicht fest, dann prüft es niemand | `scene.too-long` |
| Eine Figur endet höchstens 10 cm neben einem Platz, an dem der Spielkern sie haben kann. Setzt die Szene das Flag für einen anderen ihrer [Plätze](../../../docs/architektur/asset-vertrag/raum.md) in `room.json`, zählt von diesen nur der neue. Kann eine Szene in einem [späteren Kapitel](schicht.md) an keiner Stelle mehr starten, zählen dessen Plätze nicht. Startet sie ein Handlungszähler, eine Waage, eine Sanduhr, ein Brett, eine Schrittrunde oder ein Zeitspiel, zählen sie immer. Die Regel gilt nicht, wenn die Figur weg ist oder der Raum wechselt | `scene.end-jump` |
| Eine Türkurve endet bei 0, sonst spränge die Tür zu. Offen bleiben darf sie nur, wenn die nächste Szene im selben Raum sie weiterführt, der Raum mit Blende oder Schnitt ohne Tür wechselt oder das Spiel endet. Im Gespräch muss sie auch dann zu sein, wenn jemand alle Sätze wegklickt (`scene.too-long`) | `scene.end-jump` |
| Bausteine und Kurven sind angemeldet, Werte im Bereich | `scene.block-unknown`, `scene.curve-unknown`, `scene.curve-range` |
| Der Gegenstand einer Übergabe steht nicht unter `assets` | `scene.give-twice` |
| Geber und Nehmer stehen bei der Übergabe höchstens 0,85 m auseinander | `scene.give-far` |
