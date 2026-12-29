# Asset-Vertrag: Zeitspiel

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Der Effekt `startTiming` steht auch in der Liste der [Effekte](aktionen.md#effekte).

## Aufbau

`content/timings/<id>.json` (FA-E-63, FA-E-64). In einem Zeitspiel zählt, wann der Spieler etwas tut. `kind` wählt die Art:

- **`beat`, Takt:** Ein Muster aus Schlägen läuft, erst zum Zuhören, dann klickt der Spieler mit.
- **`call`, Rufen:** Eine Figur macht erst alles richtig, dann einen Fehler. Der Spieler ruft rechtzeitig das Passende.

Beide zählen Fehler. Beim `foam`-ten kocht es über, und die Runde beginnt neu. Zu beiden Arten gehört eine **ruhige Fassung**: ein Gespräch, das dasselbe ohne Zeitdruck erzählt (FA-E-85).

| Feld | Art | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | beide | ja | – |
| `foam` | beide | ja | 1 bis 9. Beim so vielten Fehler kocht es über. Eine geschaffte Runde setzt die Zählung auf 0 |
| `easy` | beide | ja | `after` (1 bis 9): ab so vielen Malen Überkochen, über alle Runden gezählt, gelten leichtere Regeln bis zum Ende. Bei `beat` dazu `pace` (0,1 bis 1, kleiner ist langsamer) und `windowMs`, bei `call` `deadlineMs`. Nie schwerer als die normalen Werte |
| `calm` | beide | ja | Dialog-ID der ruhigen Fassung |
| `restart` | beide | nein | Was nach dem Überkochen neu beginnt: `round` (Vorgabe) oder `all`, dann sind auch die geschafften Runden wieder offen |
| `boiled`, `solved` | beide | ja, auch leer | Effekte nach jedem Überkochen und am Ende |
| `rounds` | beide | ja | 1 bis 9 Runden, siehe unten |
| `windowMs` | `beat` | ja | ab 50. So weit darf ein Klick vor oder nach dem Schlag liegen. Höchstens ein halber Platz, für `easy` mit `slotMs` geteilt durch `pace` |
| `deadlineMs` | `call` | ja | ab 500. Frist, ab der Fehler zu sehen ist |
| `stayMs`, `againMs` | `call` | ja | Nach einem falschen oder verpassten Ruf bleibt der Fehler `stayMs`, dann ist `againMs` (ab 300) alles richtig, dann kommt derselbe Fehler |
| `calls` | `call` | ja | 1 bis 9 Rufe mit `id` und `text`, daraus wählt der Spieler |

| Feld einer Runde | Art | Pflicht | Bedeutung |
|---|---|---|---|
| `calm` | beide | ja | Knoten im ruhigen Gespräch, an dem diese Runde beginnt |
| `before`, `solved`, `boiled` | beide | nein | Effekte vor dem ersten Versuch, nach dem Erfolg, nach dem Überkochen |
| `slots`, `slotMs` | `beat` | ja | 2 bis 16 Plätze aus `x` (Schlag) und `-` (Pause), zuerst `-`, dazu ihre Dauer ab 200 |
| `listen`, `times` | `beat` | ja | 1 bis 9 Durchgänge zum Zuhören, dann 1 bis 9, die zählen |
| `act` | `call` | ja | Name dessen, was die Figur falsch macht. Nur das Bild kennt ihn. Nicht `before`, `play`, `hit`, `miss`, `boiled`, `solved` |
| `seen` | `call` | nein | Was man dabei sieht, höchstens 80 Zeichen, für die schlichte Ansicht |
| `call` | `call` | ja | der passende Ruf aus `calls` |
| `leadMs`, `showMs` | `call` | ja | So lange ist zuerst alles richtig, so lange dauert der Übergang zum Fehler. Zusammen mindestens 300 |

```json
{
  "schemaVersion": 1,
  "id": "klopfen",
  "kind": "beat",
  "foam": 3,
  "windowMs": 300,
  "easy": { "after": 2, "pace": 0.7, "windowMs": 400 },
  "calm": "klopfen-ruhig",
  "rounds": [
    {
      "slotMs": 1000, "slots": "-xx-", "listen": 1, "times": 2, "calm": "start",
      "before": [{ "type": "say", "text": "Hör zu." }],
      "boiled": [{ "type": "say", "text": "Noch einmal." }]
    }
  ],
  "boiled": [{ "type": "wait", "ms": 2300 }],
  "solved": [{ "type": "setFlag", "flag": "klopfen.fertig" }]
}
```

```json
{
  "schemaVersion": 1,
  "id": "zusehen",
  "kind": "call",
  "foam": 3,
  "deadlineMs": 4000,
  "stayMs": 1000,
  "againMs": 3000,
  "easy": { "after": 2, "deadlineMs": 7000 },
  "calm": "zusehen-ruhig",
  "calls": [{ "id": "halt", "text": "Halt!" }, { "id": "leiser", "text": "Leiser!" }],
  "rounds": [
    {
      "act": "zu-laut", "seen": "Er wird immer lauter.", "call": "leiser", "leadMs": 3000, "showMs": 150, "calm": "start",
      "solved": [{ "type": "say", "text": "Na gut." }]
    }
  ],
  "boiled": [],
  "solved": []
}
```

## Ablauf

1. `startTiming` öffnet das Spiel bei der ersten offenen Runde und hält die Effektliste an. Ein geschafftes öffnet nicht mehr.
2. `before` läuft, dann beginnt die Runde. Solange eine Liste läuft, ruht die Wertung.
3. **Übergekocht:** erst `boiled` ganz oben, dann `boiled` der Runde. Danach beginnt die Runde neu, ohne `before`. Eine Zeile für das zweite Mal steht hinter `if` auf `timing.<id>.boiled.2`.
4. **Runde geschafft:** ihr `solved`, dann die nächste.
5. **Letzte Runde geschafft:** ihr `solved`, dann schließt das Spiel, erst danach läuft `solved` ganz oben. Dort ist deshalb jeder Effekt erlaubt, auch ein Raumwechsel oder ein Gespräch.

**Schließt das Spiel ungelöst,** weil eine [Sanduhr](sanduhr.md) abläuft oder seine Datei fehlt, läuft die Liste hinter `startTiming` trotzdem weiter. Folgen, die den Erfolg brauchen, gehören in `solved` ganz oben oder hinter `if` auf `timing.<id>.solved`. Beim nächsten `startTiming` geht es bei der ersten offenen Runde weiter.

**Was zählt beim Takt:** Ein Klick gehört dem nächsten Platz. Er trifft, wenn dort ein Schlag liegt und er im Fenster ist, sonst ist er ein Fehler. Jeder Platz kostet höchstens einen. Beim Zuhören kostet kein Klick etwas. Zwei Klicks innerhalb von 150 ms sind einer.

**Was zählt beim Rufen:** Ein Ruf, bevor der Fehler zu sehen ist, zählt nicht. Danach ist ein falscher Ruf ein Fehler, eine verstrichene Frist auch.

## Ohne Zeitdruck

Der Befehl `calmTiming` wechselt jederzeit in die ruhige Fassung, auch während einer Liste. Die laufende Liste kommt zu Ende, das Spiel schließt, und das Gespräch `calm` beginnt am Knoten der Runde. Danach gelten alle Runden und das Spiel als geschafft, und `solved` ganz oben läuft wie sonst.

- **Die Listen der übersprungenen Runden laufen nicht.** Was sie setzen, setzt auch das ruhige Gespräch.
- Der Knoten einer Runde führt weiter bis zur letzten Runde. Sonst fehlt der Rest der Erzählung.
- Das Gespräch braucht von jedem dieser Knoten aus einen Ausweg. Die Prüfung dafür ([Gespräch ohne Ausweg](aktionen.md#dialog)) beginnt auch dort.

## Zur Laufzeit

**Der Stand sind Flags,** die nur der Kern setzt. Bedingungen lesen sie wie jedes andere Flag, das Format des Spielstands bleibt gleich.

| Flag | gilt |
|---|---|
| `timing.<id>.round.<n>` | Runde n geschafft, ab 1. `restart: "all"` löscht sie beim Überkochen |
| `timing.<id>.boiled.<n>` | mindestens n-mal übergekocht, n bis `easy.after`. Gilt schon in der Liste `boiled` |
| `timing.<id>.solved` | geschafft, auch über die ruhige Fassung |

- **Zeit** kommt nur aus `tick`. `hit(after)` und `call(call, after)` sagen, wie viele Millisekunden nach dem letzten `tick` der Klick kam. So wertet der Kern bei jeder Bildrate gleich.
- **Unterbrechung:** Nach Pause, verdecktem Fenster, verlorenem Fensterfokus oder Ruckler schickt die Darstellung `recueTiming`. Beim Takt hört man einmal zu, dann folgen der angefangene und die übrigen Durchgänge. Beim Rufen ist `againMs` lang alles richtig, dann beginnt die Frist neu. Fehler bleiben, neue kostet das nicht.
- **Speichern** geht bei offenem Spiel nicht (`save.busy`).
- **Eine [Sanduhr](sanduhr.md#wann-zeit-vergeht)** läuft bei offenem Spiel weiter. Ohne Fensterfokus steht sie wie das Spiel, und von einem Bild über 250 ms zählen für beide nur 50 ms.
- **Bild und Klang** lesen `state.timing` jedes Bild neu: `kind`, `round`, `phase`, `at`, `faults`, `easy`, `beat`, `call`. Dazu kommen die Ereignisse `timingOpened`, `timingJudged` und `timingClosed`.
- **Nach einer Veröffentlichung** bleiben die Kennung des Spiels und die Reihenfolge seiner Runden gleich, beide stecken in den Flags.

## Im Lösungsweg

Ein Schritt spielt das ganze offene Spiel, jeder Schlag und jeder Ruf sitzt:

```json
{ "do": "timing", "boil": [0, 1], "rounds": 1 }
```

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `boil` | nein | So oft kocht jede Runde über, bevor sie gelingt, in der Reihenfolge der Runden. Mit `restart: "all"` beginnt danach alles von vorn |
| `rounds` | nein | anhalten, sobald so viele Runden geschafft sind und nichts aus `boil` mehr fehlt. Ohne Angabe läuft das Spiel bis zum Ende |

`{ "do": "calmTiming" }` geht dort in der ruhigen Fassung weiter, danach folgen `choose` und die übrigen Schritte. Ein offenes Zeitspiel gilt als Ruhe: Zwischen zwei Schritten vergeht keine Zeit, und nichts kocht von selbst über.

Der Rekorder schreibt denselben Schritt, sobald das Spiel zu ist. Mit `restart: "all"` hält er fest, wie oft jede Runde überkochte, nicht in welcher Reihenfolge.

## Prüfungen

| Code | Wann |
|---|---|
| `content.schema` | Ein Wert liegt außerhalb der Grenzen oben |
| `content.ref-missing` | Zeitspiel, ruhiges Gespräch oder ein Ziel in seinen Listen gibt es nicht |
| `timing.effect-inside` | `before`, `solved` oder `boiled` einer Runde oder `boiled` ganz oben enthält etwas anderes als `say`, `wait`, `setFlag`, `clearFlag`, `face`, `playAnimation` und `if` |
| `timing.in-scene` | `startTiming` läuft mitten in einem Gespräch oder einer Zwischensequenz. Es gehört in die Liste dahinter |
| `timing.calm-missing` | Der Knoten einer Runde fehlt im ruhigen Gespräch |
| `timing.call-unknown` | Der Ruf einer Runde steht nicht in `calls`, oder eine Kennung kommt dort doppelt vor |
| `dialog.end-conditional` | Ab dem Knoten einer Runde kommt man in einem Spielstand nicht mehr aus dem Gespräch |
| `content.flag-reserved` | Ein Effekt setzt oder löscht ein Flag, das mit `timing.` beginnt |
| `content.flag-never-set` | Gelesen wird ein Flag, das es in diesem Spiel nie gibt, z. B. eine vierte Runde bei dreien |

## Fehler zur Laufzeit

| Code | Wann |
|---|---|
| `effect.timing-missing` | `startTiming` mit einem Zeitspiel, das es nicht gibt |
| `effect.timing-open` | `startTiming`, solange schon eines offen ist |
| `command.timing-closed` | `hit`, `call`, `calmTiming` oder `recueTiming` ohne offenes Zeitspiel |
| `timing.kind-mismatch` | `hit` beim Rufen oder `call` beim Takt |
| `timing.call-unknown` | `call` mit einem Ruf, den das Spiel nicht hat |
