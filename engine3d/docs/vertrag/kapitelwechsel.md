# Kapitelwechsel

`gesamt` ist das durchgehende Spiel: Prolog und drei Kapitel in einem Stück. Es hat keinen eigenen Inhalt. Geladen wird derselbe Stapel aus [Schichten](schicht.md) wie bei `kapitel3`, er beginnt aber vorn, im Prolog. Die Einzelspiele bleiben, wie sie sind, zum Bauen und Prüfen eines Kapitels.

**Stand:** `npm run spiel -- gesamt` startet den Prolog. Am Kapitelende sichert das Spiel den Anfang des nächsten und lädt die Seite neu (FA-E-92 bis FA-E-95). Ladebild, Karte und „Fortsetzen“ folgen dem Kapitel des Stands, Kapitel 2 und 3 laden vorerst mit den Bildern von Kapitel 1. `gesamt` ist vorläufig (`draft`) und wird nicht ausgeliefert.

## Einrichten

Durchgehende Spiele stehen in [`tools/lib/games.mjs`](../../tools/lib/games.mjs) in einer eigenen Liste `CHAINS`, nicht in `GAMES`. Sonst sähe jede Prüfung über alle Spiele die Räume des letzten Kapitels doppelt.

- `chapters` nennt die Spiele, das erste zuerst. Es ist genau der Stapel des letzten: jedes Spiel, das `over` dort nennt, in derselben Reihenfolge (`game.chain-broken`).
- Ordner und Schichten kommen vom letzten Kapitel. `title`, `page`, `icon`, `help`, `extras` und `draft` gibt `CHAINS` selbst an.
- [`src/gesamt/index.ts`](../../src/gesamt/index.ts) sammelt den eigenen Code aller Kapitel: Szenen, Bausteine und die Eröffnung. Was ein Kapitel neu anmeldet, hat auch `gesamt`. Ladebild und Karte je Kapitel stehen daneben in `loading.ts`, in der Reihenfolge von `chapters`.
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
4. Danach läuft `onEnter` des Startraums wie beim Einzelspiel. Beim Fortsetzen eines anderen Spielstands läuft es nicht.

Passt der Endstand nicht zum Inhalt oder gibt es Raum oder Platz nicht, meldet sich `stand.chapter-start` mit dem Grund. Nach dem letzten Kapitel kommt keines.

## Übergang im Browser

[`src/app/saving/handOver.ts`](../../src/app/saving/handOver.ts) hört auf `gameEnded`:

1. **Sofort sichern.** Der neue Anfang kommt nach `auto`: derselbe Durchgang (`run`), die Spielzeit läuft weiter, dazu `opens: true` ([Spielstand](spielstand.md#aufbau)). Als Ort steht dort der Name des Kapitels, denn der Startraum ist oft nur ein Vorspann. „Fortsetzen“ und die Ladeliste nennen ihn einmal. Der bisherige `auto`, die letzte Ruhe vor dem Ende, geht nach `raum`. Hat dieses Spiel `auto` nicht selbst geschrieben oder fortgesetzt, gehört der Stand einem anderen und geht nach `vorher`, mit den Regeln für [Plätze](spielstand.md#plätze).
2. **Kopie nach `anfang`.** Die Ladeliste zeigt sie als „Anfang des Kapitels“ (FA-E-95).
3. **Schleier.** Statt „Ende“ wird es 0,8 s lang schwarz, bei „Bewegung verringern“ sofort.
4. **Neu laden** mit dem Auftrag `auto`. Hat der Spieler im Schleier selbst einen Stand gewählt, gilt der. Bis der Ladebildschirm steht, bleibt die Seite schwarz (`index.html` und `theme.css`).
5. **`onEnter` läuft,** weil der Stand `opens` trägt. Beim ersten Sichern in Ruhe fällt die Angabe weg. Dieses Sichern lässt `raum` stehen, dort liegt bis zum nächsten Raumwechsel das Kapitelende.

Der Übergang wirkt genau einmal. Ohne Sichern (`title=0`, `flags=` und die anderen [Adressen mit eigenem Anfang](spielstand.md#womit-eine-seite-beginnt)), nach dem letzten Kapitel und in jedem Einzelspiel steht „Ende“ wie bisher.

| Fall | Was geschieht |
|---|---|
| Absturz vor dem Sichern | `auto` ist die letzte Ruhe vor dem Ende, die Schlussszene läuft noch einmal |
| Absturz im Schleier, beim Laden oder im Vorspann | „Fortsetzen“ beginnt das Kapitel mit seinem Vorspann |
| Speicher voll oder gesperrt (`stand.storage`), Endstand passt nicht (`stand.chapter-start`) | kein Neuladen. Eine Karte nennt den Grund und bietet „Noch einmal versuchen“ an, alle Stände bleiben |
| Browser ohne Speicher | Der Titel sagt vorher, dass es nach dem Kapitel nicht weitergeht |
| Ein zweiter Tab hat weitergespielt | dessen Stand geht nach `vorher` ([Zwei Tabs](spielstand.md#zwei-tabs)) |
| `opens` ist kaputt | Der Stand lädt nicht (`stand.unreadable`) |
| `opens` fehlt, und der Raum hat weder Hotspot noch Figur | `onEnter` läuft trotzdem, sonst säße man im Vorspannraum fest. Nur im durchgehenden Spiel |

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
- **Der Übergang selbst:** `src/app/saving/handOver.test.ts` prüft jede Zeile der Tabelle oben, `src/world/kapitelanfang.test.ts` alle Übergänge mit dem echten Inhalt.
- **Titel:** `src/gesamt/gesamt.test.ts` vergleicht Code, Ladebilder und Karten mit denen der Einzelspiele.
- **Im Browser:** `npm run e2e:uebergang -- --kapitel 0` (auch `1` und `2`) spielt das Ende eines Kapitels, wartet auf die Karte des nächsten, lädt im Vorspann neu und setzt fort. `--bilder <ordner>` und `--film <ordner>` nehmen es auf.
- **Auslieferung:** `tools/auslieferung/auslieferung.test.mjs` sucht im Build des Prologs nach Texten, Namen und Karten aller späteren Kapitel.
- **An jeder Ruhestelle** der vier Lösungswege geht es nach dem Fortsetzen genauso weiter.
