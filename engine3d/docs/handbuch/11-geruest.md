# Mit dem Gerüst anfangen

`npm run neu` legt einen grauen Raum, eine Figur oder einen Gegenstand an, sofort spielbar. Danach änderst du Dateien, statt leere zu füllen. Was darin steht und wie es weitergeht, erklärt [Einen Raum bauen](10-raum-bauen.md). Alle Befehle laufen in `engine3d/`.

## Beispiel

Ein Archiv neben dem Korridor, 6 m breit, 4,5 m tief, 3,2 m hoch. Darin eine Archivarin und ein Schlüssel:

```bash
npm run neu -- raum uebung-archiv --groesse 6x4.5x3.2 --tuer korridor
npm run neu -- figur uebung-archivarin --raum uebung-archiv
npm run neu -- gegenstand uebung-schluessel --raum uebung-archiv
```

**Trag nach jedem Befehl die Zeilen ein, die er am Ende nennt.** In vorhandene Dateien schreibt das Gerüst nie selbst. Beim Raum gehören sie in den Korridor: Ohne sie fehlt dort die Tür, und `npm run check -- room3d inhalt` bleibt rot. Bei Figur und Gegenstand sind es die Zeilen, die sie ins Archiv stellen.

```bash
npm run assets -- uebung-archiv-huelle uebung-archivarin    # Hülle und Figur bauen
npm run check -- room3d inhalt                # muss ohne Fehler enden
npm run licht -- uebung-archiv --entwurf       # Licht rechnen, Sekunden
npm run spiel -- hauptspiel                   # dann http://127.0.0.1:5301/?room=uebung-archiv
```

Vor dem Commit rechnest du das Licht ohne `--entwurf`, auch das des Nachbarraums: Seine `base.json` hat sich geändert.

## Was du bekommst

| Befehl | Ergebnis |
|---|---|
| `raum <id> --groesse BxTxH` | Boden, Wände, Tisch zum Anklicken, Standardkamera und Einfahrt. Licht „Dämmerlicht“: eine warme Lampe hinten, violettes Grundlicht, zwei Lichtsäume für Figuren. Dazu eine schlichte Hülle, denn ohne sie lässt sich kein Licht backen |
| … `--tuer <raum>` | dazu eine Tür in der Rückwand. Im Nachbarraum sucht das Gerüst die freieste Stelle an Rückwand oder Seitenwand, hinter der noch kein Raum steht. Passt sie dir nicht, verschieb `at` und `position` nach der [Tabelle](10-raum-bauen.md#4-die-tür-und-der-zweite-raum) |
| `figur <id> [--raum <raum>]` | die unbekannte Person unter neuem Namen, 1,63 m groß. Sie geht, spricht und lässt sich ansprechen |
| `gegenstand <id> [--raum <raum>]` | ein einfacher roter Körper auf dem Boden, den man ansehen und nehmen kann |

- **Kind:** `placeholderFigure("<id>", { size: 0.7, stoff: "umriss" })` in `assets-src/<id>/index.ts` macht aus der Person ein Kind von 1,14 m, Schritte und Mantel passen mit. In `figuren/<id>.json` verkleinerst du `height`, `maxWidth`, `margin` und die Radien der Kapseln mit demselben Faktor, in `character.json` die Höhe. Beispiel: `kind-am-incendium` in Kapitel 1.
- **Dunkler Umriss:** `placeholderFigure("<id>", { stoff: "umriss" })` macht den Platzhalter zur fast schwarzen Gestalt mit silberner Kante, auch wenn Vita die Figur gut kennt. So legt ihn `neu` an, und jeder Platzhalter im Repo trägt ihn. Augen und Zeichen auf der Brust behalten ihre Farbe. Ohne `stoff` ist ein fremder Platzhalter flach braun, ein bekannter hellgrau. Beispiele: die Lehrenden und Mitschüler in Kapitel 1.
- Maße in Metern: Breite 4 bis 30, Tiefe 3 bis 30, Höhe 2,6 bis 12.
- Alles landet im Hauptspiel. Ein anderes wählt `--spiel <spiel>`.
- Gibt es die ID schon, bricht der Befehl ab und ändert nichts. Fehlercodes: [Gerüst](../vertrag/fehlercodes-betrieb.md#gerüst).

## Figur ohne Modell

Meldet die Prüfung `room3d.figure-missing`, steht die Figur schon im Raum, aber ihr Modell oder ihre Angaben fehlen. `npm run neu -- figur` hilft dann nicht, denn den Ordner im Inhalt gibt es schon. Leg von Hand an, was fehlt:

1. `assets-src/<id>/index.ts` mit diesem Inhalt:

   ```ts
   import { placeholderFigure } from "../kit/import/placeholder.ts";

   export default await placeholderFigure("<id>");
   ```

2. `<spiel>/world3d/figuren/<id>.json` als Kopie von `world3d/figuren/unbekannte-person.json`, darin `id` ändern.
3. `npm run assets -- <id>`, danach `npm run check -- room3d`.

## Vom Platzhalter zum Echten

- **Hülle:** Ersetz den Inhalt von `assets-src/<raum>-huelle/index.ts`, siehe [Hülle](10-raum-bauen.md#7-hülle).
- **Figur nur in Kapitel 1:** Ihre Angaben bleiben liegen, siehe [Platzhalter ersetzen](../figuren-import.md).
- **Figur im Hauptspiel:** Lösch `assets-src/<id>/` und `hauptspiel/world3d/figuren/<id>.json`, sonst lehnt der [Figuren-Import](../figuren-import.md) die Lieferung ab, oder die alten Maße gelten weiter. Danach `npm run spiel:figuren -- hauptspiel <id>`.
- **Gegenstand:** Bau `assets-src/<id>/`, siehe [Vertrag](../vertrag/gegenstand.md). Mehr ist nicht nötig.
