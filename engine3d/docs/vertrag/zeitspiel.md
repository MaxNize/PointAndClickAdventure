# Zeitspiele im Raum

Ein Zeitspiel ist „im Takt rühren“ (FA-E-63), „zuschauen und rufen“ (FA-E-64) oder „brauen“ (FA-E-66). Regeln, Zeiten und Texte gehören zum Inhalt des Spiels. Hier steht nur, wo und womit man es sieht: im Abschnitt `timings` der `szenen.json` des Raums, unter der Kennung des Zeitspiels. Ein neues Zeitspiel am Kessel braucht keinen Code.

```json fragment
{ "schemaVersion": 1,
  "timings": {
    "klopfen": {
      "view": "topf-nah", "wide": 15, "sec": 4.5, "exposure": 0.7, "lagMs": 50,
      "talk": { "position": [2, 1.7, 4], "target": [2, 1.2, 2.5], "fov": 50 },
      "thin": { "dampf": 0.35 }, "look": "kettle",
      "nodes": { "skin": "pivot:haut", "streaks": "pivot:schlieren", "foam": "part:schaum", "paddleMaterial": "holz" },
      "rounds": [{ "phase": "blubbern", "bubbles": ["pivot:blase-1"] }],
      "keys": { "blase-1": [[0, -0.09], [0.075, -0.09], [0.25, 0.006, "out"], [0.262, -0.09, "in"], [1, -0.09]] } },
    "zusehen": {
      "view": "topf-nah", "wide": 15, "sec": 4.5, "lagMs": 50, "hide": ["player"], "quiet": ["blubbern"], "look": "kettle",
      "nodes": { "skin": "pivot:haut", "streaks": "pivot:schlieren", "foam": "part:schaum", "paddleMaterial": "holz" },
      "stir": { "turnSec": 1.6, "startSec": 0.36, "swapSec": 0.9 },
      "acts": { "zu-langsam": { "turnSec": 4 }, "anderer-loeffel": { "turnSec": 1.6, "tool": "tin" } } },
    "leim": {
      "view": "topf-nah", "wide": 20, "sec": 4.5, "hide": ["player"], "look": "kettle",
      "nodes": { "skin": "pivot:haut", "streaks": "pivot:schlieren", "foam": "part:schaum", "paddleMaterial": "holz" },
      "brew": {
        "fires": ["feuer"], "embers": ["pivot:glut"], "sizes": [0.3, 0.9, 1.6, 2.4], "steam": "dampf", "warn": 0.85,
        "unseen": ["pivot:saum"], "drops": { "salz": "dew", "mehl": "stream" } } } } }
```

| Feld | Bedeutung |
|---|---|
| `view` | Nahe Ansicht aus `cameras`. Die Kamera schneidet zur ersten Runde dorthin, mit `wide` Grad Bildwinkel, und fährt in `sec` Sekunden heran. Bei „Bewegung verringern“ bleibt es beim Schnitt |
| `exposure` | Freiwillig: Belichtung der nahen Ansicht, Vorgabe 1 |
| `talk` | Freiwillig: Bild für die Sätze vor der ersten Runde, in Metern des Raums wie in `cameras` |
| `lagMs` | Nicht beim Brauen, sonst Pflicht: So lange braucht das Bild auf den Schirm, 0 bis 50 ms. Um so viel zählt ein Klick früher |
| `thin` | Freiwillig: Emitter, die in der nahen Ansicht dünner sind, Anteil 0 bis 1. Steht einer auch in `brew.fires` oder `brew.steam`, gilt dort die Stärke |
| `hide` | Freiwillig: Figuren, die in der nahen Ansicht fehlen, `player` oder die ID aus `characters` |
| `quiet` | Freiwillig: Phasen, die schweigen, solange das Spiel offen ist |
| `look`, `nodes` | Aussehen und seine Knoten. Bisher nur `kettle`: Haut und Schlieren des Suds, Schaum, und unter `paddleMaterial` der Name des Materials am Rührholz (es hat keinen eigenen Knoten) |
| `rounds` | Nur im Takt: je Runde ihre Phase und je Schlag eines Durchgangs eine Blase |
| `keys` | Freiwillig, gedacht für den Takt: Bewegung vom Typ `cycle` und die Kurve, die statt ihrer eigenen gilt, solange das Spiel offen ist. Ihre Phase steht unter `rounds` oder `quiet`, sonst wirkt die Kurve nie |
| `stir` | Nur beim Zuschauen: Sekunden je Runde um den Kessel, zum Anziehen und für einen Löffeltausch |
| `acts` | Nur beim Zuschauen: was bei jedem Fehler anders ist. Negatives `turnSec` rührt anders herum, `tool` nimmt einen anderen Löffel |
| `brew` | Nur beim Brauen, siehe unten |

Jedes Zeitspiel hat genau eins von `rounds`, `stir` und `brew`.

## Brauen

Der Sud zeigt seine Hitze ohne Zahl. Passt sie, schließt sich ein Ring aus Bläschen am Rand. Zu kalt hat er Lücken, zu heiß löst er sich, Perlen steigen auf und wandern zur Mitte, dann wallt der Sud. Kurz vor dem Überkochen steigt Schaum. Alles folgt `state.timing.heat` aus dem Kern ([Brauen](../../../docs/architektur/asset-vertrag/brauen.md)). Nach der letzten Runde klart der Sud auf und der Ring sinkt weg.

| Feld in `brew` | Bedeutung |
|---|---|
| `fires` | Emitter der Flamme |
| `embers` | Freiwillig: Knoten der Glut, die mit der Flamme heller wird. Leuchten müssen sie schon im Raum |
| `sizes` | Je Flammenstufe die Stärke des Feuers, bis 4. 1 ist wie im Raum |
| `steam` | Freiwillig: Emitter des Dampfs, er wird mit der Hitze dichter |
| `warn` | Ab diesem Anteil von `max` steigt Schaum als Warnung |
| `unseen` | Freiwillig: Knoten, die in der nahen Ansicht fehlen, etwa feste Bläschen am Rand |
| `drops` | Je Zutat die Form, in der sie fällt: `stream` (Strahl), `mushrooms` (fünf Pilze), `dew` (sieben Tropfen) oder `sprig` (Zweig) |

Eine richtige Zutat taucht ein, treibt und vergeht, wenn sie gezogen hat. Das Rührholz dreht dazu eine Runde. Eine falsche schwebt wieder hinaus. Ist das Spiel zu, steht im selben Bild alles wieder wie im Raum.

## Phase

Im Takt führt das Spiel die Phase der Runde: Ein Durchgang des Musters ist eine Umdrehung, Blase und Schlag stehen an denselben Stellen (`keys`, `at` in `sounds.json`). Außerhalb der Runden bringt die Phase ihren Durchgang zu Ende und schweigt. Beginnt eine Runde vorher, springt sie auf den nächsten vollen Durchgang. Ein Sprung lässt nichts schlagen und keine Funken fliegen.

## Fehler und Pause

Der Schaum steigt mit jedem Fehler, beim Brauen auch mit zu viel Hitze. Kocht es über, läuft er sofort über den Rand und sinkt nach 2,3 s, auch wenn die Liste `boiled` leer ist. Sollen Sätze danach nicht in den Schaum reden, beginnt sie mit einem `wait` von 2300 ms. Im Menü steht alles still: Fahrt, Schaum, Holz und Ringe laufen auf der Spieluhr.

## Klang

Einmalige Klänge stehen als Zuruf in `sounds.json`: `<zeitspiel>-hit`, `-miss`, `-boiled` und `-solved` (Runde geschafft), dazu `<zeitspiel>-<act>`, sobald der Fehler zu sehen ist. Beim Brauen kommen `<zeitspiel>-flame-up`, `-flame-down` und je Zutat `-drop-<gegenstand>` dazu. Eine Zutat fällt eine halbe Sekunde, so viel später kommen `-drop-<gegenstand>` und `-miss`. Was fehlt, bleibt still. Schleifen und alles andere hängen an Flags `szene.<zeitspiel>.<marke>`. Marken sind `before`, `play`, `solved`, `boiled` und der Name des Fehlers, den man gerade sieht. Beim Brauen kommt `perlt` dazu, wenn der Sud zu heiß ist, und stattdessen `wallt`, wenn er noch heißer wird. Sie stehen nie im Spielstand.

## Regeln

| Regel | Code |
|---|---|
| Ansichten, Phasen, Emitter und Bewegungen gibt es im Raum | `room3d.ref-missing` |
| Die Phase jeder Bewegung unter `keys` steht unter `rounds` oder `quiet` | `room3d.ref-missing` |
| Die Fahrt an `view` bleibt in `sec` Sekunden ruhig, auch der Bildwinkel ändert sich langsam. `sec` 0 ist ein Schnitt | `room3d.timing-jerky` |
| Figuren in `hide` stehen im Raum | `room3d.actor-unknown` |
| Knoten gibt es in den Assets | `room3d.node-missing` |
| Unter jedem Knoten liegt ein Netz, und neben der Haut eines mit dem Material aus `paddleMaterial`. Das meldet erst der Browser, und es erscheint die schlichte Ansicht | `room3d.timing-node` |
| `timings` steht nur in `szenen.json` | `room3d.scenes-only` |
| Das Zeitspiel gibt es | `room3d.timing-unknown` |
| Runden, Blasen und Art passen zum Zeitspiel, beim Brauen auch die Zahl der `sizes` und die Zutaten in `drops` | `room3d.timing-rounds` |
| Jeder Fehler des Zeitspiels steht unter `acts` | `room3d.timing-act` |
