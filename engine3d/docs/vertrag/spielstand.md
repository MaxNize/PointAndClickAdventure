# Spielstand

Das Spiel sichert von selbst im Speicher des Browsers (`localStorage`). Nichts davon verlässt den Rechner, persönliche Daten stehen nicht darin. Der Code liegt in `src/app/saving/`.

## Aufbau

Den Zustand selbst bestimmt der Spielkern ([Zustandsformat](../../../docs/architektur/asset-vertrag/ablauf.md)). In 3D steckt er in einer Hülle, `record.ts` ist die verbindliche Fassung:

```json spielstand
{
  "format": 1,
  "game": "hauptspiel",
  "run": "k3v9x0q2ma",
  "figure": "vita",
  "savedAt": "2026-12-27T20:14:05.000Z",
  "build": "d377c6ad",
  "playedMs": 843000,
  "sinceLoadMs": 843000,
  "label": { "chapter": "Prolog", "place": "Zimmer" },
  "state": { "schemaVersion": 1, "room": "zimmer", "player": { "x": 640, "y": 520, "facing": "left" }, "inventory": [], "flags": [] }
}
```

| Feld | Bedeutung |
|---|---|
| `format` | Fassung der Hülle. Steigt nur, wenn ein älteres Spiel den Stand sonst falsch verstünde |
| `game`, `figure` | Spiel und gewählte Spielfigur. Texte und Flags passen nur zu ihr |
| `run` | Nummer des Durchgangs. Sie entsteht zufällig mit jedem neuen Spiel und bleibt beim Fortsetzen gleich. Auch beim Laden eines Platzes bleibt sie gleich: Wer von demselben Platz zweimal losspielt, hat zwei verschiedene Verläufe mit derselben Nummer. Sie sagt also, ob ein Stand etwa in `raum` noch zum Spiel davor gehört, nicht aber, ob er weiter ist. Kein Bezug zu Person oder Gerät. Fehlt sie, lädt der Stand trotzdem und bekommt beim nächsten Sichern eine |
| `savedAt`, `playedMs` | Zeitpunkt und gespielte Zeit |
| `sinceLoadMs` | Teil von `playedMs`, der nur in diesem Stand steckt: gespielt seit dem Laden. „Fortsetzen“ zählt weiter. Lädt man einen anderen Platz oder beginnt neu, zählt es ab 0. Freiwillig: Fehlt es, gilt `playedMs` |
| `build` | Codestand, der geschrieben hat. Ein `+` heißt: mit Änderungen, die nicht eingecheckt waren |
| `label` | Kapitel und Ort für die Anzeige. `label.chapter` ist der Kapitelname, nicht der Name des Spiels (`chapter` in `tools/lib/games.mjs`, sonst dessen `title`). Im durchgehenden Spiel bestimmen ihn die Flags des Stands. Beides steht auch dann noch da, wenn es den Raum nicht mehr gibt |
| `opens` | Nur `true`: Der Stand ist ein Kapitelanfang, `onEnter` des Raums steht noch aus ([Kapitelwechsel](kapitelwechsel.md)). Fehlt sonst. Jeder andere Wert macht den Stand unlesbar |
| `state` | Zustand des Spielkerns |

Beim Lesen zählen zuerst `format` und `state.schemaVersion`. Unbekannte Felder der Hülle stören nicht: Beim Lesen bleiben sie im Ergebnis, und ein Stand, der als Ganzes nach `vorher` oder `raum` wandert, behält sie. Sichert das Spiel danach selbst, schreibt es nur die Felder von oben (`wrap` in `session.ts`). Fehlt etwas, das nur der Anzeige dient, lädt der Stand trotzdem.

**Wer eine Fassung erhöht, liest die alten weiter.** `readRecord` in `record.ts` hebt sie dann auf die neue. Ohne das meldet das Spiel für jeden alten Stand `stand.older`. Er gilt nicht als beschädigt und behält seinen Schutz in `vorher`, lädt aber nicht.

- **Hülle:** Ein neues Feld braucht keine neue Fassung, wenn es beim Lesen fehlen darf.
- **`state`:** Der Kern lehnt unbekannte Felder ab. Jedes neue Feld dort braucht deshalb eine höhere `schemaVersion`.

## Plätze

Der Schlüssel heißt `kabinett3d.stand.<spiel>.<platz>`. Alle Spiele laufen auf derselben Adresse, deshalb hat jedes seine eigenen.

| Platz | Inhalt |
|---|---|
| `auto` | der laufende Stand |
| `vorher` | der automatische Stand des Spiels davor, mit der Ausnahme für kurze Spiele unten |
| `raum` | der letzte Stand vor dem letzten Raumwechsel, nach einem Kapitelwechsel das Ende des Kapitels davor |
| `anfang` | Anfang des laufenden Kapitels, nur im [durchgehenden Spiel](kapitelwechsel.md) |
| `1`, `2`, `3` | Plätze des Spielers. Nur er belegt sie ([Pausenmenü](#pausenmenü-und-plätze)) |

**Nichts geht verloren, was noch zu brauchen ist:**

- Bevor ein anderes Spiel `auto` ersetzt, wandert der alte Text unverändert nach `vorher`. Klappt das nicht, bleibt `auto`, wie es ist, und das Spiel meldet `stand.storage`.
- Ein beschädigter Stand verdrängt keinen brauchbaren aus `vorher` oder `raum`.
- Liegt in `auto` beim Ersetzen etwas anderes, als die Seite beim Öffnen fand oder zuletzt schrieb, hat ein anderer Tab gesichert. Auch dieser Stand wandert zuerst nach `vorher`, siehe [Zwei Tabs](#zwei-tabs). Nach `raum` kommt nur, was die Seite selbst kennt.
- `raum` und `anfang` sind Zugaben. Fehlt für sie der Platz, sichert das Spiel ohne diese Kopie. Der nächste Kapitelwechsel ersetzt `anfang`, auch den eines anderen Durchgangs.
- `vorher` hält genau ein Spiel, und zwar das letzte. **Ausnahme:** Ein Spiel mit weniger als 5 Minuten seit dem Laden (`sinceLoadMs`, `SHORT_GAME_MS` in `slots.ts`) verdrängt dort kein längeres. Zweimal „Neues Spiel“ kurz nacheinander oder ein kurzer Blick in zwei Plätze kostet also nicht das lange Spiel davor. Was ein geladener Stand schon vorher an Spielzeit hatte, zählt nicht: Es liegt noch auf seinem Platz.
- Ein Stand, dessen `run` mit `test-` beginnt, verdrängt nie einen anderen aus `vorher`: So beginnt die Nummer, wenn ein Tester an einer Szene oder mit einer Datei anfängt ([Stand ohne Platz](#stand-ohne-platz)).

**Was dabei verloren geht:** Der kurze Stand. Er liegt in `auto`, bis das nächste Spiel zum ersten Mal sichert, danach gibt es ihn nicht mehr. Das gilt auch beim Laden aus `vorher`: Der lange Stand spielt in `auto` weiter und bleibt zugleich in `vorher` liegen, wie er war.

## Wenn sich der Inhalt geändert hat

`fit.ts` passt den Stand beim Laden an. Der gespeicherte Text bleibt dabei stehen, bis das Spiel das nächste Mal sichert.

| Fall | Was geschieht | Code |
|---|---|---|
| Standort nicht mehr begehbar | nächster begehbarer Punkt | keiner |
| Gegenstand unbekannt oder über der Höchstmenge | fällt weg oder sinkt auf die Höchstmenge, der Titel nennt ihn. Der alte Stand geht nach `vorher` | `stand.changed` |
| Flag, das niemand mehr setzt | bleibt stehen, Hinweis in der Konsole | keiner |
| [Handlungszähler](../../../docs/architektur/asset-vertrag/handlungszaehler.md) mit weniger Stationen | wie ein Flag, das niemand mehr setzt. Der Zähler steht an seiner letzten Station | keiner |
| [Waage](../../../docs/architektur/asset-vertrag/waage.md) mit anderen Werten | der Kern rechnet Gleichstand und zu viel neu, ohne Effekte auszulösen | keiner |
| [Sanduhr](../../../docs/architektur/asset-vertrag/sanduhr.md) mit anderer Zeit | der Kern rechnet den Rest aus den gespeicherten Zehnteln, der Anteil bleibt | keiner |
| Raum unbekannt | lädt nicht | `stand.room-gone` |
| kein JSON, falsches Schema | lädt nicht | `stand.unreadable` |
| neuere Fassung | lädt nicht | `stand.newer` |
| ältere Fassung, die das Spiel nicht mehr liest | lädt nicht | `stand.older` |
| anderes Spiel | lädt nicht | `stand.other-game` |

**Ein umbenanntes Flag erkennt niemand.** Der alte Name bleibt im Stand, der neue fehlt, und an dieser Stelle geht es vielleicht nicht weiter. Solange es keine Umbenennung je Flag gibt, behältst du Namen bei oder nimmst in Kauf, dass alte Stände dort hängen.

## Wann das Spiel sichert

- **Sobald es ruht:** kein Gespräch, keine Zwischensequenz, die Figur steht. Höchstens einmal je Sekunde und nur, wenn sich etwas geändert hat, auch der Standort. Das Zeichen am Rand kommt nicht, wenn sich nur der Standort oder der Sand einer Sanduhr geändert hat.
- **Beim Verlassen oder Verdecken der Seite** sofort, falls es gerade ruht.
- **Mitten in einer Szene nie.** Wer dort aufhört, erlebt sie beim Fortsetzen noch einmal ganz.
- **Titel und Eröffnung** sichern nichts. Ersetzt ein Spiel einen anderen Stand in `auto`, wartet es damit, bis der Spieler darin etwas tut: gehen, ansehen, nehmen, antworten. Eine Szene am Anfang läuft von selbst und zählt nicht, einen Satz wegklicken auch nicht. Liegt in `auto` nichts, sichert es gleich.
- **Nach dem Spielende** bleibt der Stand vor der letzten Szene. Folgt ein weiteres Kapitel, sichert das Spiel sofort dessen Anfang ([Kapitelwechsel](kapitelwechsel.md)).

Rechts unten leuchtet kurz eine Linie, wenn sich mehr als der Standort geändert hat. Geht das Sichern nicht, sagt es ein Satz, einmal je Sitzung.

### Zwei Tabs

- **Ein Tab stand im Titel, während im anderen gespielt wurde:** `resume()` vergleicht `auto` mit dem Text vom Öffnen. Weicht er ab, gibt es den Auftrag `auto` und lädt die Seite neu, höchstens einmal je Klick. Bis dahin sichert sie nichts mehr. Ist `auto` leer oder gesperrt, geht es ohne Neuladen weiter.
- **Beide spielen:** In `auto` gewinnt der letzte Schreiber. Den Stand des anderen Tabs hebt er vorher in `vorher` auf, mit den Regeln von oben und einer dazu: Liegt dort schon ein Stand desselben Durchgangs (`run`), ersetzt ihn der andere erst, wenn er mindestens 5 Minuten Spielzeit weiter ist (`SHORT_GAME_MS`). Sonst schrieben beide `vorher` bei jedem Sichern neu.

**Was das heißt:** Vom weitesten Stand eines Durchgangs fehlen in `vorher` höchstens 5 Minuten. Der Tab mit weniger Spielzeit hat keine eigene Kopie. Spielen die Tabs verschiedene Durchgänge, liegt in `vorher` immer der jeweils andere, dann wechselt der Inhalt mit jedem Wechsel des Tabs.

## Pausenmenü und Plätze

`src/app/saving/shelf.ts` sagt, was es zu laden gibt und was geht, `src/ui/pause/` zeichnet es. Solange das Menü offen ist, steht die Uhr des Kerns. Beim Öffnen sichert das Spiel noch einmal nach `auto`, falls es ruht.

| Punkt | Was geschieht |
|---|---|
| Speichern | schreibt genau den jetzigen Zustand auf einen der drei Plätze. Ein belegter fragt nach, auch wenn das Spiel ihn nicht lesen kann oder ein anderer Tab ihn gerade erst belegt hat: Der Klick liest neu. Ohne Ruhe ist der Punkt grau und nennt den Grund (`whyNot`) |
| Laden | gibt den Auftrag für den Platz und lädt die Seite neu. Die Liste zeigt `auto`, `raum`, `anfang`, `vorher` und die Plätze, leere als leer. Ein Stand, der nicht lädt, steht mit seinem Grund da und tut nichts. Mit der Tastatur bleibt er erreichbar (`aria-disabled`) |
| Zum Hauptmenü | lädt die Seite ohne Auftrag neu. Ist nicht alles gesichert, etwa bei vollem Speicher, fragt das Menü nach |

- **`raum` steht nur in der Liste, wenn er dieselbe `run` hat wie `auto`.** Sonst gehört er zum Spiel davor. Fehlt die Nummer, bleibt er weg. Er fehlt auch, wenn er mehr `playedMs` hat als `auto`: Dann wurde seither ein früherer Stand geladen, und `raum` stammt aus dem Verlauf danach. Für `anfang` („Anfang des Kapitels“) gilt dasselbe, dazu muss er zum selben Kapitel gehören wie `auto`. Wer Handplätze aus verschiedenen Verläufen desselben Durchgangs lädt, kann dort den Kapitelanfang des anderen Verlaufs finden. Verloren geht dabei nichts.
- **`Esc` öffnet die Pause erst, wenn sonst nichts offen ist.** Fenster, Kontextmenü, Tafel für den Ton, Rezeptbuch und der Gegenstand in der Hand gehen vor, die Liste steht in `BEFORE_PAUSE` (`src/ui/pause/open.ts`). Hält schon jemand die Uhr an, etwa auf dem Weg durch eine Tür, geht die Pause nicht auf. Eine neue Tafel, die `Esc` schließt, trägst du dort ein.
- **Im Titel** öffnet „Laden“ dieselbe Liste. Den Punkt gibt es, sobald außer `auto` ein Stand da ist, der lädt.
- **Was aus dem jetzigen Stand wird,** sagt das Menü vorher: Er bleibt als `vorher`, ersetzt dabei ein anderes Spiel, ist dafür zu kurz oder ist nicht ganz gesichert (`fate`). Nicht gesichert heißt: In Ruhe weicht die Welt vom gesicherten Stand ab, oder ohne Ruhe ist das letzte Sichern gescheitert. Nach dem Laden eines Platzes sagt das Menü nichts, bis das Spiel darin zum ersten Mal sichert: Der Stand liegt noch dort. Die Rückfrage vor „Neues Spiel“ unterscheidet ebenso (`isShort`, `replaces`).
- **Eigene Schrift:** Ein Spiel kann die Wörter mit `MenuWord` (`src/world/gameExtras.ts`) selbst zeichnen. Hauptspiel und Kapitel 1 nehmen den Schriftzug des Hauptmenüs.

## Womit eine Seite beginnt

1. Mit `room`, `flags`, `items`, `title=0` oder `ui=0` in der Adresse liest und schreibt das Spiel keinen Stand. Bilder, Tests und Links überschreiben also nie einen echten.
2. Liegt in `sessionStorage` ein Auftrag (`kabinett3d.auftrag.<spiel>`), gilt er genau einmal: `neu` beginnt von vorn, der Name eines Platzes lädt diesen Stand.
3. Im Entwicklungsserver kann ein Tester eine Szene oder Datei gewählt haben, siehe [Stand ohne Platz](#stand-ohne-platz).
4. Sonst gilt `auto`. Die Welt entsteht gleich in dessen Raum, noch bevor man „Fortsetzen“ klickt.
5. Ohne brauchbaren Stand beginnt das Spiel am Anfang.

**Lädt der gewählte Stand nicht oder ist sein Platz leer** (`stand.empty`), gilt `auto`. Der Titel nennt den Grund, bietet „Fortsetzen“ an und öffnet sich nicht von selbst (`setback` in `start.ts`). Ohne brauchbaren Stand in `auto` bleibt „Neues Spiel“.

**Laden heißt immer: Auftrag geben und die Seite neu laden.** So gibt es nur einen Weg, und nichts baut sich vor den Augen um. Der Kernbefehl `load` bleibt der 2D-Fassung.

Mit einem Stand läuft kein `onEnter`, außer er ist ein Kapitelanfang (`opens`), und die Eröffnung entsteht gar nicht erst (`resumed` in `src/world/context.ts`). Eigene Bausteine eines Spiels müssen deshalb allein aus Raum und Flags richtig stehen. Nebenfiguren stehen an ihrem Platz, auch wenn eine Szene sie vorher weggeführt hat. `src/world/spielstand.test.ts` prüft das Fortsetzen an jeder Ruhestelle aller Wege und nennt die Figuren, für die das gilt. Die Spielfigur blickt nach links oder rechts, wie der Kern es speichert: Hatte sie sich beim Greifen schräg zu einem Ding gedreht, steht sie danach gerade.

### Stand ohne Platz

`createSession` nimmt mit `given` einen Stand entgegen, der auf keinem Platz liegt. Nur die [Hilfen für Tester](../handbuch/02-spielen-und-pruefen.md#hilfen-für-tester) (`src/dev/`) nutzen das, der Build enthält sie nicht.

- Er zählt als neues Spiel: eigene Nummer (`run`, beginnt mit `test-`), und der bisherige Stand geht vor dem ersten Sichern nach `vorher`, mit den Regeln für [Plätze](#plätze).
- Eine **Datei** enthält genau die Hülle von oben. Das Fenster prüft sie, bevor die Seite neu lädt. Ist sie ungültig, ändert sich kein Stand. Der Text wartet in `sessionStorage` (`kabinett3d.datei.<spiel>`) auf genau ein Neuladen.
- Eine **Szene** steht als `?szene=<id>` in der Adresse. Ihr Stand entsteht beim Laden aus dem Lösungsweg und den Wegen mit `marks`. Jedes Neuladen beginnt wieder dort, bis ein Auftrag den Zusatz aus der Adresse nimmt.

## Was der Titel bekommt

`saved` in `TitleProps` (`src/world/gameExtras.ts`):

| Fall | Felder | Was der Titel zeigt |
|---|---|---|
| Stand da | `chapter`, `place`, `resume`, `fresh`, dazu `note`, wenn etwas fehlt, `isShort`, wenn der Stand unter 5 Minuten seit dem Laden hat und deshalb nicht nach `vorher` käme, und `replaces`, wenn er dort ein anderes Spiel ersetzt | „Fortsetzen“ mit Kapitel und Ort, am Anfang eines Kapitels nur mit dessen Namen, dahinter „Neues Spiel“ mit Rückfrage. Fortsetzen ruft `resume()`, dann `gate.enter()` |
| Stand lädt nicht | `problem`, `fresh` | den Grund und „Neues Spiel“ |
| kein Stand | `saved` fehlt | wie ohne Speichern |

- „Neues Spiel“ ruft `fresh()`, nie `gate.enter()`. Auch die Ansicht nach einer Störung und das Fenster zur Grafikkarte bieten es an. Sonst säße man fest, wenn der Start gerade an diesem Stand scheitert.
- `load` öffnet die Liste zum Laden. Fehlt es, zeigt der Titel den Punkt nicht.
- `chosen` heißt, die Wahl fiel schon vor dem Neuladen. Der Titel zeigt nur noch „Beginnen“ (Demo: „Eintreten“). Erlaubt der Browser den Ton ohne Klick, öffnet er sich von selbst. Er bleibt zu, wenn noch Spielfiguren zu wählen sind oder der gewählte Stand nicht lädt (`opensItself` in `start.ts`), sonst läse niemand den Grund.

## Stände und Schichten

Jedes Kapitel, das als [Schicht](schicht.md) läuft, ist ein eigenes Spiel mit eigenen Schlüsseln. Ein Stand aus einem Spiel darunter lädt in ihm nicht (`stand.other-game`), auch wenn dessen Räume dort alle vorkommen. Es beginnt stattdessen mit `start` aus seiner `schicht.json`. Umgekehrt ändert eine neue Schicht nichts an den Ständen der Spiele darunter. Auch das durchgehende Spiel `gesamt` hat eigene Schlüssel und liest die Stände der Einzelspiele nicht ([Kapitelwechsel](kapitelwechsel.md)).

## Wenn Kapitel 1 ins Hauptspiel umzieht

Räume, Flags und Gegenstände behalten ihre Namen, und `since` steht schon im Stand ([Schicht](schicht.md)). Ein Stand von `kapitel1` ist dann ein gültiger Stand des Hauptspiels. Der Umzug muss nur ergänzen, dass das Hauptspiel auch dessen Schlüssel und `game: "kapitel1"` annimmt. Zwei Dinge gehören dazu:

- **Haben beide Spiele einen Stand in `auto`,** gilt der mit dem neuesten `savedAt`. Der andere geht nach `vorher`.
- **`label.chapter` ist heute je Spiel fest.** Im Hauptspiel („Prolog“) stimmt er für Kapitel 1 nicht mehr, der Umzug bestimmt ihn neu.
