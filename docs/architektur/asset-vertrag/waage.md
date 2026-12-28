# Asset-Vertrag: Waage

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Die Effekte `putOn`, `takeOff` und `clearScale` stehen auch in der Liste der [Effekte](aktionen.md#effekte).

## Aufbau

`content/scales/<id>.json` (FA-E-67). Auf eine Waage legt der Spieler Gegenstände aus dem Inventar. Jeder hat einen Wert, bei genau dem Zielwert herrscht Gleichstand.

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | – |
| `target` | ganze Zahl 1 bis 1000 | ja | Zielwert. Auch das Gegengewicht auf der anderen Schale |
| `values` | Objekt `Gegenstand-ID → ganze Zahl 1 bis 1000` | ja, mindestens ein Eintrag | was sich auflegen lässt, mit seinem Wert |
| `balanced` | Effektliste | ja | läuft, wenn Gleichstand entsteht. Ist gerade ein Gespräch offen, erst nach dessen Ende |
| `tooMuch` | Effektliste | ja | läuft, wenn die Summe über den Zielwert steigt |

```json
{
  "schemaVersion": 1,
  "id": "marktwaage",
  "target": 10,
  "values": { "kugel": 6, "wuerfel": 4, "kegel": 7 },
  "balanced": [{ "type": "setFlag", "flag": "markt.abgewogen" }],
  "tooMuch": [{ "type": "say", "text": "Zu viel. Etwas muss wieder herunter." }]
}
```

**Der Stand sind Flags,** die der Kern selbst setzt. Bedingungen lesen sie wie jedes andere Flag, und sie stehen im Spielstand.

| Flag | gilt, solange |
|---|---|
| `scale.marktwaage.on.kugel` | die Kugel auf der Waage liegt |
| `scale.marktwaage.equal` | Gleichstand herrscht |
| `scale.marktwaage.over` | die Summe über dem Zielwert liegt |

## Auflegen und herunternehmen

Aufgelegt wird mit „Benutzen mit …“ am Hotspot der Waage. Heruntergenommen wird zum Beispiel über ein Gespräch, dessen Antworten nur erscheinen, wenn das Ding auf der Waage liegt:

```text
"hotspot-waage": {
  "verbs": { "use": [{ "type": "startDialog", "dialog": "waage" }], … },
  "useItem": {
    "kugel": [{ "type": "putOn", "scale": "marktwaage", "item": "kugel" }],
    "brief": [{ "type": "say", "text": "Den brauche ich noch." }]
  }
}
```

```text
"options": [
  { "id": "kugel", "text": "Die Kugel herunternehmen", "if": { "flag": "scale.marktwaage.on.kugel" },
    "effects": [{ "type": "takeOff", "scale": "marktwaage", "item": "kugel" }], "end": true },
  { "id": "nichts", "text": "Nichts", "end": true }
]
```

- **`putOn`** legt ein Exemplar aus dem Inventar auf die Waage. Jeder Gegenstand liegt höchstens einmal darauf, ein zweites `putOn` tut nichts. Liegt er nicht im Inventar, meldet der Kern `item.not-in-inventory`, hat er keinen Wert, `scale.item-unknown`. In beiden Fällen ändert sich nichts.
- **`takeOff`** legt ihn zurück ins Inventar. Liegt er nicht auf der Waage, geschieht nichts.
- **`clearScale`** nimmt alles auf einmal herunter, ohne `balanced` oder `tooMuch` auszulösen. Einzelne `takeOff` hintereinander könnten unterwegs Gleichstand ergeben. Nimm deshalb `clearScale`, wenn die Handlung weitergeht, etwa bevor ein besonders schweres Ding allein auf die Waage kommt.
- **`balanced` und `tooMuch`** laufen nur beim Wechsel, an derselben Stelle der Liste. Kommt bei zu viel noch etwas dazu, schweigt die Waage. Führt Herunternehmen von zu viel auf Gleichstand, läuft `balanced`.
- **Im Gespräch wartet `balanced`.** Entsteht der Gleichstand, während ein Gespräch offen ist, etwa durch `takeOff` in einer Antwort, läuft `balanced` nach dem Ende des Gesprächs, genau einmal und vor dem Rest der Liste, die das Gespräch gestartet hat. Es darf also selbst ein Gespräch starten. Schließt ein Raumwechsel das Gespräch, läuft es im neuen Raum nach `onEnter`. Ist der Gleichstand am Ende schon wieder vorbei, entfällt es. Das Flag `equal` gilt dagegen sofort, eine Antwort oder ein Knoten kann es gleich lesen.
- **`tooMuch` wartet nicht.** Es läuft auch im Gespräch sofort. Ein `startDialog` darin entfiele dort mit `effect.dialog-open`.
- **Beim Raumwechsel bleibt alles liegen.** Verlässt der Spieler den Raum, bleiben seine Dinge auf der Waage. `hasItem` sieht sie auch in anderen Räumen nicht, und benutzen lassen sie sich dort nicht. Braucht der Spieler eines davon anderswo, leere die Waage vorher mit `clearScale` oder frag neben `hasItem` auch `scale.marktwaage.on.<gegenstand>` ab.
- **Höchstmenge:** Hat der Spieler das Ding inzwischen wieder so oft, wie `maxCount` erlaubt, lehnt das Inventar die Rückgabe mit `inventory.quest-limit` ab. Es bleibt auf der Waage liegen.
- Eine Waage, die es nicht gibt, meldet der Kern als `effect.scale-missing`, die Liste läuft weiter.

**In 3D** folgt der Balken der Summe mit einer Bewegung `gauge` ([3D-Vertrag](../../../engine3d/docs/vertrag/messwert.md)), ohne ein Raumteil je Lage.

**Nie doppelt zeigen:** Zeigt ein Raumteil oder ein Klickziel ein Ding, solange der Spieler es nicht hat, braucht seine Bedingung neben `{ "not": { "hasItem": "kugel" } }` auch `{ "not": { "flag": "scale.marktwaage.on.kugel" } }`. Sonst liegt es auf der Waage und zugleich an seinem alten Platz. Beim Wechsel zwischen Inventar und Waage gilt immer mindestens eines von beiden, dazwischen blitzt also nichts auf.

**Nach einer Veröffentlichung** rechnet der Kern Gleichstand und zu viel beim Laden mit den heutigen Werten neu, ohne Effekte. `target` und `values` darfst du also ändern. Danach kann `equal` gelten, ohne dass `balanced` je lief. Hängt daran, dass die Handlung weitergeht, lies `equal` auch an einer Stelle, an die der Spieler immer kommt, zum Beispiel beim Benutzen der Waage. Nimmst du einen Gegenstand aus `values`, liegt er in alten Ständen noch auf der Waage und wiegt nichts mehr. Zurück gibt ihn dann nur `clearScale`, denn ein `takeOff` mit einem Gegenstand ohne Wert verbietet der Validator. Streichst du den Gegenstand ganz, verschwindet er beim Leeren. Die Kennung der Waage bleibt dagegen, wie sie ist: Mit einer neuen Kennung käme an das, was in alten Ständen auf der Waage liegt, niemand mehr heran.

| Prüfung | Fehlercode |
|---|---|
| Waage, Gegenstände in `values` und alle Ziele in `balanced` und `tooMuch` gibt es | `content.ref-missing` |
| Gelesene Flags der Waage kann ein Effekt setzen. `on.<gegenstand>` braucht ein `putOn` mit diesem Gegenstand | `content.flag-never-set` |
| Nur die Engine setzt und löscht Flags, die mit `scale.` beginnen | `content.flag-reserved` |
| Mindestens eine Auswahl aus `values` ergibt genau `target` | `scale.unreachable` |
| `putOn` und `takeOff` nennen nur Gegenstände mit einem Wert | `scale.item-unknown` |

Ob zu jedem Gegenstand, den der Spieler haben kann, ein Eintrag in `useItem` steht, prüft der Validator nicht. Ohne Eintrag kommt der Standardtext aus `game.json`.
