# Geräusche als Text

Wenn man im Dunkeln nichts sieht, sagt ein Text, was zu hören ist und woher es kommt (FA-E-73). Er steht am Klang selbst, in `sounds.json` des Raums. Ton und Text haben so immer denselben Ort.

```json fragment
{ "schemaVersion": 1,
  "sounds": {
    "tropfen": { "sound": "tropfen-eimer", "node": "part:eimer", "gain": 0.3,
      "caption": { "text": "tropf", "loud": 1, "when": { "flag": "keller.dunkel" } } },
    "klappe": { "sound": "klappe", "node": "part:klappe", "gain": 0.8,
      "caption": { "text": "KLONK", "loud": 3 } } } }
```

| Feld | Bedeutung |
|---|---|
| `text` | Was da steht, höchstens 60 Zeichen. Kurz und lautmalend liest es sich am schnellsten |
| `loud` | 1 leise, 2 mittel, 3 laut. Leise ist klein und blass, laut groß und hell. Es ändert den Ton nicht, dafür gibt es `gain` |
| `when` | Freiwillig: [Bedingung](raum.md), solange der Text zu sehen ist. Ohne sie immer, wenn es klingt |

## Regeln

| Regel | Code |
|---|---|
| Hat ein Raum einen Text, dann hat dort jedes Geräusch mit Ort einen. Sonst fehlte dem, der nichts hört, ein Hinweis | `room3d.caption-missing` |
| Der Klang hat einen Ort: `node`, einen Schlüssel, der mit einem Hotspot oder Asset beginnt, oder eine Figur, die ihn macht | `room3d.caption-place` |
| `when` fragt nur Flags, die es gibt | `room3d.flag-never` |

Ausgenommen sind Griffe ins Inventar (`nehmen`) und, solange keine andere Figur im Raum steht, die Schritte.

## Was die Engine daraus macht

- **Ort:** Der Text steht, wo der Klang herkommt, und wandert mit der Kamera mit. Liegt der Ort neben oder hinter ihr, steht er am Rand derselben Seite.
- **Größe:** Nie kleiner als 24 Bildpunkte, in jedem Fenster.
- **Platz:** Mehrere Texte überlappen nicht. Knöpfe, Inventar, Sprechblase und Antworten bleiben frei.
- **Dauer:** Ein Dauerklang steht, solange er klingt, ein Einzelgeräusch mindestens 1,6 Sekunden. Klingt es vorher wieder, bleibt der Text stehen.
- **Schritte:** Ein `boden-…` mit Text zeigt ihn an jeder anderen Figur, die geht. Die eigenen Schritte stehen nie da.
- **Weg damit:** In Pause, Menü und an der Tür verschwindet er, nach dem Überspringen auch. Aus dem Raum nebenan kommt kein Text.
- **Ton aus:** Der Text steht trotzdem.
- **Screenreader:** Ein neues Geräusch wird einmal mit seiner Seite vorgelesen, zum Beispiel „tropf, links.“ Danach erst wieder, wenn es 20 Sekunden still war.
