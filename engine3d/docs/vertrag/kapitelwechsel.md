# Kapitelwechsel

`gesamt` ist das durchgehende Spiel: Prolog und drei Kapitel in einem Stück. Es hat keinen eigenen Inhalt. Geladen wird derselbe Stapel aus [Schichten](schicht.md) wie bei `kapitel3`, er beginnt aber vorn, im Prolog. Die Einzelspiele bleiben, wie sie sind, zum Bauen und Prüfen eines Kapitels.

**Stand:** `npm run spiel -- gesamt` startet den Prolog. Der Übergang im Browser fehlt noch: Am Ende des Prologs steht „Ende“. Wie ein Kapitel aus dem Endstand des vorigen beginnt, ist gebaut und ohne Browser geprüft (FA-E-92, FA-E-93). `gesamt` ist vorläufig (`draft`) und wird nicht ausgeliefert.

## Einrichten

Durchgehende Spiele stehen in [`tools/lib/games.mjs`](../../tools/lib/games.mjs) in einer eigenen Liste `CHAINS`, nicht in `GAMES`. Sonst sähe jede Prüfung über alle Spiele die Räume des letzten Kapitels doppelt.

- `chapters` nennt die Spiele, das erste zuerst. Es ist genau der Stapel des letzten: jedes Spiel, das `over` dort nennt, in derselben Reihenfolge (`game.chain-broken`).
- Ordner und Schichten kommen vom letzten Kapitel. `title`, `page`, `icon`, `help`, `extras` und `draft` gibt `CHAINS` selbst an.
- `CONTENT_DIR` oder `WORLD_DIR` auf andere Ordner: Dann hat das Spiel keine Kapitel.

## Was anders ist als beim letzten Kapitel

| | `kapitel3` | `gesamt` |
|---|---|---|
| `game.json` und Lösungsweg | von Kapitel 3 | vom Prolog |
| Anfang | `start` aus `schicht.json` | leer, im Startraum des Prologs |
| Räume, Figuren, Regeln, Licht | der ganze Stapel | dieselben |

## Vom Ende zum Anfang

`nextStart` in [`src/world/chapters.ts`](../../src/world/chapters.ts) macht aus dem Endstand eines Kapitels den Anfang des nächsten:

1. Welches Kapitel läuft, sagen die Flags: das höchste, dessen `since` gesetzt ist, sonst das erste.
2. Alle Flags und das ganze Inventar kommen mit, in ihrer Reihenfolge. Neu ist nur das `since` des nächsten Kapitels. Es steht vor dem Betreten des Raums im Stand, deshalb gilt `start` aus dessen `schicht.json` nicht.
3. Raum und Platz stehen in der `game.json` des nächsten Kapitels.
4. Danach läuft `onEnter` des Startraums wie beim Einzelspiel. Beim Fortsetzen eines Spielstands läuft es nicht.

Passt der Endstand nicht zum Inhalt oder gibt es Raum oder Platz nicht, meldet sich `stand.chapter-start` mit dem Grund. Nach dem letzten Kapitel kommt keines.

## Regeln für Kapitel

- **Flags aus früheren Kapiteln nie umbenennen.** Alte Stände kennen nur den alten Namen, und ein späteres Kapitel liest ihn vielleicht.
- **Jeder Weg endet mit genau einem `endGame`,** und `game.json` nennt einen Startraum, der nur diesem Kapitel gehört.
- **Keine Sanduhr läuft über das Kapitelende hinaus,** sie liefe im nächsten weiter.
- **Solange `gesamt` vorläufig ist, hält kein Stand auf Dauer.** Ältere Fassungen kennen spätere Felder des Spielstands nicht.
- **Beim Übergang wird nichts gelöscht.** Was im neuen Kapitel stört, etwa eine alte Zeit, räumt das Kapitel an seinem Anfang selbst ab.
- **Ein Kapitel liest nur Flags, die der Spieler wirklich setzen kann,** nicht welche, die nur in `start` stehen.
- **`schicht.json` bleibt nötig** für den Start des Einzelspiels und für Tests einzelner Szenen.

## Prüfen

`src/world/durchgehend.test.ts` und `durchgehendKapitel1.test.ts` bis `durchgehendKapitel3.test.ts` spielen das durchgehende Spiel ohne Browser. Jeder Weg in `kapitel…/wege/` ohne `from` und mit `ended: true` zählt von selbst mit.

- **Nach dem Laden** fehlt kein Flag und kein Gegenstand des Endstands.
- **Jeder ganze Weg durch Kapitel 1 und 2** geht nach jedem Endstand davor. Ausnahme: Ohne Splitter im Gepäck darf ein Weg daran scheitern, dass er einen benutzt.
- **Kapitel 3** sperrt vieles nach früheren Entscheidungen. Scheitert ein Weg dort, muss derselbe Anfang mit den Entscheidungen eines anderen Durchgangs bis zum Ende führen. So bleibt ein Tippfehler rot. Ein Schluss ist von jedem Endstand aus zu erreichen.
- **Zu sehen und zu hören** ist auf den Lösungswegen dasselbe wie im Einzelspiel und wie mit dem festen Anfang.
- **An jeder Ruhestelle** der vier Lösungswege geht es nach dem Fortsetzen genauso weiter.
