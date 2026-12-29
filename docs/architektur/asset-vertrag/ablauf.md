# Asset-Vertrag: Lösungsweg und Zustand

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**.

## Lösungsweg

`content/walkthrough.json` beschreibt einen vollständigen Weg vom Start bis zum Ende mit semantischen Befehlen. Der Gate-Lauf spielt ihn ohne Browser ab (NF-V-02) und erzeugt daraus die Testzustände (FA-DEV-02).

| `do` | Felder |
|---|---|
| `interact` | `target`, `verb` |
| `exit` | `target` |
| `useItem` | `item`, `target` |
| `combine` | `a`, `b` |
| `craft` | `recipe` |
| `choose` | `option` (Options-ID, die der offene Dialog gerade anbietet, FA-E-19) |
| `walkTo` | `x`, `y` |
| `inspect` | `item` (Ansehen im Inventar) |
| `read` | `item` (Lesen im Inventar, FA-E-78). Blättern und Schließen sind keine Schritte, der Abspieler schließt das Buch selbst |
| `place` | `piece`, `place` (Platz oder `null` für daneben), am offenen Brett (FA-E-68). Auch ein Platz, der das Stück ablehnt, ist ein gültiger Schritt (FA-E-74) |
| `turnPiece` | `piece`, `by` (1 oder -1), am offenen Brett |
| `confirmBoard`, `closeBoard` | –, am offenen Brett bestätigen oder es weglegen. Der Abspieler schließt ein Brett nie selbst: Bleibt es offen, scheitert der nächste andere Schritt mit `command.busy` |
| `timing` | freiwillig `boil` und `rounds`, spielt das offene [Zeitspiel](zeitspiel.md#im-lösungsweg) (FA-E-63, FA-E-64, FA-E-66) |
| `calmTiming` | –, im offenen Zeitspiel ohne Zeitdruck weiter (FA-E-85) |
| `leaveTiming` | –, vom offenen Kessel [zurücktreten](brauen.md#ablauf) (FA-E-66) |
| `skip` | – (überspringt Sprechtext oder spult eine laufende Zwischensequenz vor) |
| `wait` | `ms`, ganze Zahl von 1 bis 3600000 (FA-E-65). So viel Spielzeit vergeht, ohne dass der Spieler etwas tut, z. B. bis eine [Sanduhr](sanduhr.md) abläuft |

`wait` und `timing` sind keine Befehle des Kerns. Zwischen zwei Schritten vergeht sonst nur so viel Zeit, wie Wege und Handlungen brauchen, Überlegen kostet nichts. In einem Gespräch oder einem Satz steht die Sanduhr auch hier.

Jeder Schritt kann `"checkpoint": "<id>"` tragen. Nach diesem Schritt wird `content/states/<id>.json` erzeugt.

```json
{
  "schemaVersion": 1,
  "steps": [
    { "do": "interact", "target": "hotspot-kiste", "verb": "open", "checkpoint": "kiste-offen" },
    { "do": "exit", "target": "hotspot-tuer" }
  ]
}
```

| Prüfung | Fehlercode |
|---|---|
| Jeder Schritt ist im jeweiligen Zustand ausführbar | `walkthrough.step-invalid` |
| Nach dem letzten Schritt ist das Spiel beendet (`endGame`) | `walkthrough.unsolvable` |
| Checkpoint-IDs sind eindeutig | `walkthrough.checkpoint-duplicate` |

Der Abspieler `tools/content/demoPlay.mjs` spielt einen Lösungsweg ohne Browser gegen den Kern ab (FA-DEV-16), bisher für das Demo-Paket unter `demo/`. `checkpoint` ignoriert er noch. Zusätzliche Fehlercodes des Abspielers: `walkthrough.missing`, `walkthrough.invalid`, `walkthrough.content-invalid`, `walkthrough.step-stuck`.

**Rekorder (FA-DEV-11):** Im Entwicklungs-Build zeichnet `src/engine/core/walkthrough/recorder.ts` ab dem Spielstart jeden angenommenen Befehl als Schritt auf. „Lösungsweg speichern“ im Rekorder (unten rechts) ersetzt `content/walkthrough.json` und legt sie an, falls sie fehlt. „Checkpoint“ setzt `checkpoint` am letzten Schritt. `toStep` und `toCommand` in `steps.ts` übersetzen Befehl und Schritt in beide Richtungen. Der Abspieler kommt zum aufgezeichneten Endzustand, dafür gelten diese Regeln:

| Fall im Spiel | Aufzeichnung |
|---|---|
| Befehl abgelehnt (`ok: false`), `skip` ohne laufendes Skript oder mit `line` | kein Schritt |
| Der Spieler wartet nur | kein Schritt. Hängt der Weg davon ab, trag `wait` von Hand ein |
| Befehl ohne Schritt: `save`, `turnPage`, `closeBook` | kein Schritt, ändert den Zustand nicht |
| `hit`, `call`, `flame`, `drop`, `recueTiming` und `skip` im offenen Zeitspiel | zusammen ein Schritt `timing`, sobald es zu ist, beim Brauen auch vor `calmTiming` und `leaveTiming`. Schließt es sonst ungelöst, Eintrag in `untracked`, ebenso bei Takt und Rufen `calmTiming` direkt nach einer geschafften Runde, wenn `before` der nächsten mehr tut als `say` und `wait`, und beim Brauen eine zu frühe Zutat, deren `early` mehr tut |
| anderer Befehl ohne Schritt (z. B. `load`), `setFlag` oder `runEffects` über den DEV-Testzugang, geänderter Inhalt per Hot Reload, Start an einer Stelle im Inhalt (`?cutscene=<id>&step=<n>`, FA-DEV-14, `?dialog=<id>&node=<knoten>`, FA-DEV-13, auch vor dem Anhängen des Rekorders) | kein Schritt, Eintrag in `untracked`, Speichern abgelehnt (`walkthrough.untracked`) |
| Befehl ohne eigenen Weg (z. B. `combine`), während die Figur noch läuft. Ausnahmen: `inspect`, das nur einen Text sagt, `read`, das nur ein Buch öffnet, `craft` und `skip` | Schritt und Eintrag in `untracked`, Speichern abgelehnt. Seine Effekte (`face`, `walkTo`, Dialog) treffen im Spiel die laufende Figur, beim Abspielen die stehende |
| `craft`, während die Figur noch läuft | Schritt vor dem laufenden Schritt. So findet dessen Aktion den Gegenstand auch beim Abspielen im Inventar |
| `craft` von unterwegs blendet das Ziel des laufenden Schritts aus (`visibleIf`) | Eintrag in `untracked`, Speichern abgelehnt. Beim Abspielen fände der Schritt sein Ziel nicht mehr |
| neuer Befehl, während die Figur noch läuft, der einen neuen Weg plant | der laufende Schritt wird `walkTo` auf die Position in diesem Moment. Die Aktion eines Anlaufwegs lief nie |
| neuer Befehl verwirft nur die Aktion, die Figur läuft weiter (z. B. `inspect`, auch ein gescheiterter Befehl) | der laufende Schritt wird `walkTo` auf den Punkt, an dem die Figur stehen bleibt |
| `walkTo` kommt am Ziel an, auch nach einem Klick außerhalb der Fläche | bleibt wie geklickt. Hält die Figur vorher an (z. B. `endGame`), wird er `walkTo` auf den Haltepunkt |
| Aktion lässt die Spielfigur laufen (Effekt `walkTo`) | bleibt, die Aktion lief schon |
| Speichern, während die Figur läuft oder ein Skript läuft, auch bei offenem Dialog | abgelehnt (`walkthrough.not-at-rest`), Zustand wäre nicht der Endzustand |

Grund: Der Abspieler gibt jeden Befehl erst in Ruhe, im Spiel kommt er auch während des Laufens. Bewegung endet im Kern genau auf dem Ziel (`advance`), deshalb liefert `walkTo` auf die aufgezeichnete Position dieselbe Position wie im Spiel, unabhängig von der Framerate. Offen: Liegt eine Unterbrechungsstelle genau auf einer schrägen Kante der Fläche, verschiebt `closestWalkablePoint` (ohne Toleranz) sie beim Abspielen womöglich in der letzten Stelle. Für waagerechte Kanten ist das getestet (`tools/content/rekorder.test.mjs`). Der Rekorder hängt sich mit dem DEV-Testzugang kurz nach dem Spielstart an, Befehle davor zeichnet er nicht auf.

## Zustand

Ein Format für Spielstand (NF-V-03, FA-E-21), Testzustände (FA-DEV-01, FA-DEV-02) und Export (FA-DEV-03).

| Feld | Typ |
|---|---|
| `schemaVersion` | `1` |
| `room` | Raum-ID |
| `player` | `{ x, y, facing }` |
| `inventory` | Liste `{ item, count }`, Reihenfolge wie im Inventar |
| `flags` | Liste gesetzter Flags |

Zwei Regeln halten das Format klein:

- Gespeichert wird nur im Ruhezustand, also nicht während eines Skripts (`runtime.busy`), eines Dialogs, einer Zwischensequenz, einer Laufbewegung oder mit vorgemerkter Aktion (Anlaufweg). Ein Versuch liefert `save.busy`.
- Nebenfiguren stehen nach dem Laden an ihrer Platzierung aus der Raumdefinition. Dauerhafte Änderungen laufen über Flags und `visibleIf`. Auch der Stand eines [Handlungszählers](handlungszaehler.md) steckt in Flags, die Figur steht nach dem Laden an ihrer Station. Ebenso bei einer [Schrittrunde](schrittrunde.md): Alle Figuren stehen an ihrem Punkt, und der nächste Schritt geht dort weiter (FA-E-71, FA-E-72). Für eine [Waage](waage.md) gilt dasselbe, ihren Gleichstand rechnet das Laden mit den heutigen Werten neu (FA-E-67). Bewegt oder dreht ein Effekt eine Nebenfigur (`walkTo`, `face`, FA-E-20), gilt ihre neue Pose nur bis zum nächsten Betreten eines Raums und steht nicht in diesem Format. Hat die Figur [mehrere Plätze](raum.md) und wechselt ein Flag oder ein Gegenstand den gültigen, verfällt die Pose schon dann (FA-E-49). Läuft die Figur gerade, geht sie ihren Weg zu Ende und bleibt dort bis zum nächsten Wechsel. Ist der neue Platz ein Ruheplatz (`rest`, FA-E-51), sitzt sie am Ende des Wegs dort.

**In der 3D-Fassung** steckt dieses Format unverändert in einer Hülle, und das Spiel sichert von selbst (FA-E-56). Was dort anders ist, steht im [Spielstand der 3D-Engine](../../../engine3d/docs/vertrag/spielstand.md). Die Befehle `save` und `load` gehören der 2D-Fassung.

**Speichern (FA-E-21):** Der Befehl `save` (Knopf „Speichern“ in `render/SaveControls/`) schreibt den Zustand in diesem Format als JSON-Text in den einen Speicherplatz, den Port `SaveStore`. Im Browser ist das `localStorage` unter dem Schlüssel `point-and-click-adventure.spielstand` (`adapters/localStorageSave.ts`). Das Zod-Schema steht in `core/schema/state.ts`. Das Inventar steht in der Reihenfolge, in der die Gegenstände ins Inventar kamen, die Flags sortiert. Ein abgelehnter Versuch (`save.busy`) bricht einen Anlaufweg nicht ab, der alte Spielstand bleibt. Vor dem Schreiben prüft der Kern den Stand mit den Prüfungen unten (`core/save/checkState.ts`). Würde das Laden ihn ablehnen, z. B. im Fehlerraum eines ungültigen Raums, kommt dessen Code (`state.ref-missing` usw.) und der alte Spielstand bleibt. Scheitert das Schreiben, kommt `save.failed`. Nach dem Spielende lehnt der Kern `save` wie jeden Befehl mit `game.ended` ab.

**Laden (NF-V-03):** Der Befehl `load` (Knopf „Laden“) liest den Speicherplatz, auch nach dem Neuladen der Seite. Er gilt wie `save` nur im Ruhezustand, sonst `load.busy`. Der Kern prüft erst alles (JSON, Schema, die Prüfungen unten, erneut, weil sich der Inhalt geändert haben kann) und übernimmt dann Raum, Spielfigur, Flags und Inventar in der gespeicherten Reihenfolge. Flags und Inventar ersetzen den bisherigen Stand, sie werden nicht zusammengeführt. Ein abgelehnter Spielstand ändert nichts. Flüchtiges endet wie beim Raumwechsel: kein Weg, niemand spricht, Nebenfiguren an ihrer Platzierung. `onEnter` läuft nicht, sonst wiche der Zustand vom gespeicherten ab. Der Kern meldet `flagChanged` und `inventoryChanged` je Wechsel (beim Inventar auch einen Platzwechsel) und zuletzt `roomEntered`. Wie beim Raumwechsel kommt kein `partVisibilityChanged`: Die Darstellung baut den Raum bei `roomEntered` nach dem Zustand neu auf. Ohne Spielstand kommt `load.missing`, ist der Speicher nicht lesbar `load.failed`, nach dem Spielende `game.ended`.

„Beendet“ (nach `endGame`, FA-E-22) und der offene Dialog (`state.dialog`, FA-E-19) sind keine Felder dieses Formats. Die Laufzeit hält sie nur im Spielzustand. Ist ein Dialog offen, gilt kein Ruhezustand.

Zustand nach dem Checkpoint `kiste-offen` aus dem Lösungsweg oben:

```json
{
  "schemaVersion": 1,
  "room": "testraum",
  "player": { "x": 600, "y": 800, "facing": "back" },
  "inventory": [{ "item": "wuerfel", "count": 1 }],
  "flags": ["kiste-offen"]
}
```

| Prüfung | Fehlercode |
|---|---|
| Text ist gültiges JSON | `state.json-invalid` |
| Zustand besteht das Schema (`core/schema/state.ts`) | `state.schema` |
| Alle IDs im Zustand existieren (Raum, Gegenstände) | `state.ref-missing` |
| Keine Anzahl über der Höchstmenge eines Questgegenstands oder Splitters | `state.quest-limit` |
| Spielfigur steht in der begehbaren Fläche | `state.player-outside-walkable` |
| Unbekannte Zustands-ID bei `?state=` | `state.unknown` |

