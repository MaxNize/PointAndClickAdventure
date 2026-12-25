# Flüssigkeit im Glas

Die Oberfläche neigt sich, wenn sich das Gefäß bewegt, und schwingt nach. Im Spiel gilt das für Vitas Trank, als Spielfigur und als Gast. Nur im Clip `kolben` bleibt die Handanimation der Vorlage. Räume bekommen Flüssigkeiten über Daten: Im Prüfungssaal füllen sich die Flaschen für Klärwasser und Bindeleim, sobald Vita sie hergestellt hat (`world3d/pruefungssaal/effekte.json`, das Verrücken der Flasche in `pruefungstisch.json`).

| Datei | Aufgabe |
|---|---|
| `src/world/slosh.ts` | Pendel in festen Schritten von 1/120 s, gleich bei jeder Bildrate. Begrenzt nur den Winkel. Ein Sprung über 0,6 m setzt es zurück |
| `src/world/liquids.ts` | `createLiquid(root, def, { calm })`: führt Gelenk oder Ebene nach, stellt Füllstand, Mischung, Rühren und Leuchten |
| `src/world/figureLiquids.ts` | Flüssigkeiten einer Figur: nach dem Rig, mit `keepClips` und `swell` |
| `src/world/vessel.ts` | Weite des Gefäßes je Höhe, nur für `schnitt` |
| `src/materials/liquid.ts` | Material über `library.liquid(farbe, form)`: Schlieren, heller Rand, zweite Farbe, Füllstand. Ein Griff ins Rauschen |
| `src/materials/liquidState.ts` | Zustand je Netz. Nicht in `userData`, `clone` würde ihn einfrieren |

## In den Daten

An einer Figur (`world3d/figuren/<id>.json`), `mesh` und `node` heißen wie in der GLB:

```json
"liquids": [{ "mesh": "trank", "node": "liquid", "shape": "kugel", "slosh": { "hz": 1.9, "damping": 0.16, "max": 24 }, "keepClips": ["kolben"] }]
```

- **`keepClips`:** In diesen Clips gilt die Handanimation, in allen anderen wird gerechnet. Der Wechsel folgt der Überblendung der Clips und springt nicht. Ein unbekannter Clip bricht beim Laden ab.
- **`swell`:** `{ "when": { "flag": "…" }, "to": 2.2, "ms": 1500, "forMs": 4000 }` lässt die Flüssigkeit aufleuchten, `to` mal so hell wie in der GLB. `forMs` und `offMs` wie bei den Antrieben (`docs/effekte.md`). Das Netz muss in `acquaintance.keep` stehen, sonst stellt die Stufe der Bekanntschaft sein Leuchten. Zugleich laufen ihre Schlieren schneller, bei „Bewegung verringern“ leuchtet sie nur.

In einem Raum (`world3d/<raum>/effekte.json`) steht nur `node`, darunter liegt genau ein Netz mit `leuchten-<farbe>`. Der Antrieb `liquid` stellt `fill`, `mix` und `stir`, für `mix` braucht der Eintrag die zweite Farbe: `"second": "leuchten-orange"`. Graukästen bekommen keine Flüssigkeit.

Im Code genügt `createLiquid` **vor** `stage.prepare`: Es merkt das Netz vor (`userData.liquid`), die Bibliothek gibt ihm dann das Material.

## Zwei Formen

- **`kugel`:** Das Netz ist ein Stück einer Kugel um ein Gelenk, dessen +Y senkrecht auf der Oberfläche steht. Nur das Gelenk dreht sich. So ist Vitas Trank gebaut (32,9 mm im Glas mit 36,3 mm). Die Neigung aus dem Clip wird ersetzt, nicht ergänzt. `liquid.not-round` heißt: falsches Gelenk oder keine Kugel.
- **`schnitt`:** Das Netz ist das ganze Innere des Gefäßes, geschlossen. Das Material lässt über einer Ebene alles weg, damit gehen Füllstand und jede Gefäßform. Die Menge stimmt, solange das Gefäß ungefähr aufrecht steht. Die Oberfläche schreibt ihre eigene Tiefe, gerechnet über die Projektion der Kamera, damit sie auch im Spiegelbild des Bodens stimmt. Was darunter liegt, sieht man von oben nicht. Dafür misst `src/world/vessel.ts`, wie weit das Gefäß in dieser Höhe ist und wie es nach oben zunimmt (`widening`): Schwappt der Inhalt, reicht er auf der hohen Seite in einen engeren oder weiteren Teil. Mit einem einzigen Radius lag die Grenze daneben, und die Verdeckung zog dort eine dunkle Linie. In den Ecken eines kantigen Gefäßes gilt weiter die Tiefe der Rückwand. Zeigt das Netz ein ganzes Gefäß, `userData.glow` auf etwa 0,5 stellen (`assets-src/klaerwasser/gefaess.ts`). Wo der Blick wenig Flüssigkeit trifft, ist sie dunkel und satt, in der Mitte hell (`depths` in `liquid.ts`). `glow` im Raum dämpft sie: Im Prüfungssaal treten beide Fläschchen zurück, sobald der Splitter leuchtet.

## Werte

`slosh: { hz: 1.9, damping: 0.16, max: 24 }` gilt für Vitas Kolben. Größere Gefäße schwappen langsamer (`hz` kleiner), dicke Flüssigkeit schwingt kürzer nach (`damping` größer). `max` in Grad wird weich erreicht. Mit `calm` („Bewegung verringern“) gilt die halbe Neigung, auch wenn man es im Spiel umstellt.

`set({ fill, second, mix, stir, glow })` im Code: `mix` 0 und 1 sind die reinen Farben, dazwischen wandert die Grenze durch das Muster. `glow` ist `userData.glow` wie bei jedem Leuchten.

## Ansehen

- `viewer.html?scene=fluessigkeit`: fünf Probegefäße (drei Füllstände, halb gemischt, kantige Flasche) gehen, halten bei 2 s an und schwenken ab 4,2 s. Schalter `mischen`, `ruehren`, `glow`, `ruhig=1`, `quality`, `backend`.
- `viewer.html?scene=fluessigkeit&gefaess=vita`: zweimal Vita auf demselben Weg, vorn wie im Clip, dahinter gerechnet (`rechts=pendel` ohne das neue Material). `nah-1` und `nah-2` folgen dem Kolben.
- `viewer.html?asset=vita&clip=winken&fluessigkeit=neu`: im gewöhnlichen Betrachter, auch je Zelle im Kontaktblatt. `neu` (Vorgabe) wie im Spiel, `pendel` nur die Bewegung, `alt` ganz wie im Clip.
- Im Spiel: `index.html?room=foyer&fluessigkeit=alt` zeigt Figuren wie in den Clips, zum Vergleichen und Messen.

Bilder zu festen Zeiten: `npm run shot -- --scene viewer --query "scene=fluessigkeit&gefaess=vita" --view nah-1,nah-2 --time 2.2`.

**Leeres Gefäß:** `"fill": 0` zeigt nichts, das Programm ist trotzdem übersetzt. Beim Einschenken ohne Ruck helfen drei Antriebe `liquid` mit demselben `when`: `fill` ohne `forMs`, dazu `mix` und `stir` mit `forMs`. Dann steigt der Spiegel, der Inhalt ist erst trüb und klärt sich. `glow` in `szenen.json` läuft länger als `fill`, so beginnt das Leuchten danach. Bei jedem Gefäß mit Flüssigkeit zeichnet das Glas seine Innenseite zuerst und seinen Boden gar nicht (`src/world/glassOrder.ts`), sonst liegt unten ein heller Keil.

**Grenze:** Das Pendel kennt nur den Ort des Gefäßes, nicht seine Drehung. Wer ein Glas auf der Stelle aus dem Handgelenk schwenkt, wie Vita im Clip `kolben`, bekommt eine ruhige Oberfläche. Dafür gibt es `keepClips`.
