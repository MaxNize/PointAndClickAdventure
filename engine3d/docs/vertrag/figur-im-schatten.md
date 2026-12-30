# Figur im Schatten

Eine Figur steht im Raum und ist im Schatten verborgen: Schwarze Tusche deckt sie, am Rand läuft sie in Fäden aus, was leuchtet, leuchtet weiter (FA-E-96). Der Spielstand sagt, wann das beginnt und endet.

## Einträge im Raum

Sie stehen in `world3d/<raum>/effekte.json`, nirgends sonst (`room3d.effects-only`). Der Schlüssel ist ein freier Name.

```json fragment
{ "schemaVersion": 1,
  "shades": {
    "schatten-1": { "actor": "player", "if": { "flag": "test.schatten" } },
    "schatten-2": { "actor": "testfigur", "if": { "flag": "test.schatten" }, "fear": { "flag": "test.angst" } }
  } }
```

| Feld | Regel |
|---|---|
| `actor` | Figur aus `room.json` oder `player` |
| `if` | [Bedingung](../../../docs/architektur/asset-vertrag/raum.md). Solange sie gilt, ist die Figur verborgen |
| `fear` | Bedingung, freiwillig. Gilt sie in dem Bild, in dem `if` wegfällt, endet es aus Angst, sonst durch Licht |

Dauer, Deckung und Farbe sind fest, es gibt genau einen Look.

## Verhalten

- **Beginn:** Die Tusche läuft in 1,5 s von den Händen über die Figur. **Ende durch Licht:** Sie weicht in 0,9 s weich vom Kopf nach unten. **Ende aus Angst:** Sie bricht in 2,4 s in Schollen, und bis zu 90 kleine Splitter fallen von der Figur. Sie bleiben einige Sekunden am Boden liegen und vergehen. Endet es vor dem vollen Auftragen, läuft das Ende über den Stand von da.
- **Laden, Rückkehr, Überspringen:** Im nächsten Bild steht der Endzustand, nichts läuft nach, kein Splitter liegt.
- **Raumwechsel:** Ein Eintrag gilt nur in seinem Raum. Durch eine Tür ist die Spielfigur sofort wieder normal, ohne Tür endet es durch Licht. Kommt sie zurück und `if` gilt noch, ist sie sofort verborgen.
- **Gespräche:** Sprechblase, Klick und Blick bleiben, wie sie sind.
- **Schatten am Boden:** Er fehlt, solange mehr als die Hälfte gedeckt ist.
- **„Bewegung verringern“:** Die Figur blendet in 1 s um, nichts läuft über sie, und es fallen keine Splitter.
- Eine Figur, die gerade nicht im Raum steht, und ein Graukasten bleiben unberührt.

## Regeln

| Regel | Fehlercode |
|---|---|
| Die Figur steht in diesem Raum | `shade.target-missing` |
| Zwei Einträge für dieselbe Figur gelten nie zugleich, ein Eintrag und ihr [Auflösen](aufloesung.md) auch nicht | `shade.conflict` |
| Im Raum bleibt kein Schnee auf Figuren liegen (`figures`, siehe [Effekte](effekte.md)) | `shade.conflict` |
| `if` und `fear` fragen nicht nach einer laufenden Sequenz (`szene.<id>`) | `room3d.invalid` |
| Jedes Flag darin setzt der Inhalt irgendwo | `room3d.flag-never` |

Die Prüfung probiert dafür alle Belegungen durch, bei zusammen mehr als 12 Flags und Gegenständen meldet sie `shade.conflict`.

## Einsatz in Kapitel 2

| Raum | Wer | Ende |
|---|---|---|
| `krankenfluegel` | Vita | Licht. In `r02-verscheucht` fällt das Flag vor dem ersten Satz, sonst sähe man das Ende nicht, weil das Bild danach schwarz wird |
| `wachgang` | Vita, nur in der Nacht des Wachwechsels. `k2.r05.getarnt` fällt nie weg | Licht, im schwarzen Bild vor dem Schluss |
| `kellerfluegel` | Vita und Regina zugleich | Licht, im schwarzen Bild |
| `halle` | Vita | Licht am Ende des Gesprächs |
| `halle` | Fides | Angst, sobald seine Hand groß im Bild ist (`k2.r09.hell-2`), und beim Splitter. Beruhigt er sich, ist er wieder verborgen. Sonst Licht am Ende |

`kapitel2Tinktur.test.ts` spielt alle Wege durch und vergleicht mit dem Baustein. Wer ein neues Flag für die Tinktur einführt, ergänzt dort den Weg.
