# Figur

Eine Figur besteht aus einem Modell mit Skelett, ihren Bewegungen (Clips) und einer Datei mit Angaben. Zwei Wege führen dorthin: selbst **gebaut** mit dem Baukasten, oder **geliefert** als fertige GLB. Im Spiel sind beide gleich. Anleitungen: [Figuren bauen](../figuren-bauen.md) und [gelieferte Figur übernehmen](../figuren-import.md).

**Die Regeln dieser Datei prüft der Schritt `figuren`.** Codes haben bisher nur die Regeln für gelieferte Figuren, die übrigen melden Text. Für die GLB gelten außerdem alle Regeln für ein [Asset](asset.md).

## Dateien

```
content3d/characters/<id>/     Name, Tempo und Clips für den Spielkern
assets-src/<id>/index.ts       baut die GLB, bei gelieferten Figuren aus der fertigen Quelle
assets-src/<id>/inhalt/        Quelle der Kerndaten einer gelieferten Figur, das Spiel bekommt eine geprüfte Kopie
world3d/figuren/<id>.json      Angaben für die Engine
world3d/<raum>/figuren.json    welche Clips sie in diesem Raum zeigt
```

Beide Dateien sind Pflicht: die GLB und die Angaben. Einen grauen Körper als Ersatz haben heute nur `lio`, `vita`, `kolben` und `hubert`, denn seine Maße stehen im Code (`src/world/figures.ts`). Jeder anderen Figur fehlt er, und das Spiel bricht mit `figure.unknown` ab. **Kommt noch:** ein grauer Körper für jede Figur, mit den Maßen aus ihren Angaben.

## Skelett

- **Pflichtgelenke:** `root`, `hips`, `spine`, `chest`, `neck`, `head`, `jaw`, und je Seite `shoulder_`, `upperarm_`, `forearm_`, `hand_`, `thigh_`, `shin_`, `foot_`, `toe_` mit `l` oder `r`. `_l` liegt bei −x.
- **Gelieferte Figuren** brauchen dazu `eye_l`, `eye_r`, `middle_l_0` und `middle_r_0`. Aus Augen und Mittelfingern entstehen die Anker für Blick und Handfläche. Fehlt ein Gelenk, bricht der Import ab (`figure.skin-mismatch`).
- Die Figur blickt nach `+z` und steht mit den Sohlen auf 0.
- Höchstens 60 Gelenke, bei Vita 90, bei gelieferten Figuren 140: Sie bringen Finger, Rock, Umhang und Haar mit.
- Höchstens 4 Gewichte je Punkt (`asset.weights`).
- Schwungketten für Rock, Mantel, Schal oder Haar heißen `<name>_<nummer>_<glied>`, zum Beispiel `skirt_0_0`.

## Clips

| Clip | Wofür | Pflicht |
|---|---|---|
| `idle` | stehen | ja |
| `walk` | gehen, auf der Stelle | ja |
| `talk` | sprechen | ja |
| `reach` | greifen | für die Spielfigur |
| weitere | Gesten wie `jubeln` oder `notieren` | nein |

- Ein Clip ist genau so lang, wie `animations.json` sagt. Clips ohne Vorbild dort stehen mit ihrer Länge unter `clips` in den Angaben, nie beides (`figure.clip-twice`).
- Gelieferte Figuren haben alle Clips, die ihr Steckbrief nennt (`figure.clip-missing`). Weicht eine Länge ab, ist das eine Warnung (`figure.clip-length`).
- `walk` nennt in `extras.stride`, wie viele Meter ein Zyklus schafft. Daraus rechnet das Spiel das Tempo.
- Ein Fuß rutscht höchstens 1 cm. Die Sohle steckt höchstens 4 mm im Boden.
- Beine und Arme stoßen höchstens 1 cm durch den Rock, höchstens 4 mm durch eine Schleppe. Bei gelieferten Figuren gilt das für jeden Stoff, und Zöpfe stecken höchstens 1 cm im Rumpf (`figure.cloth`). Nur durch einen offenen Mantelschoß darf das Bein 2,5 cm treten.
- Übergänge stimmen: Bewegt ein Clip ein Gelenk, das die anderen in Ruhe lassen, brauchen diese dafür eine Spur in Ruhe.

## Angaben: `world3d/figuren/<id>.json`

```json figur
{ "schemaVersion": 1, "id": "gaertnerin", "height": 1.68, "maxWidth": 0.6,
  "look": { "yaw": 45, "pitch": 20, "seconds": 0.7, "share": { "chest": 0.14, "neck": 0.3, "head": 0.56 } },
  "reach": "r",
  "acquaintance": { "soul": "leuchten-gruen", "met": { "flag": "gaertnerin.angesprochen" }, "known": { "flag": "gaertnerin.vorgestellt" } },
  "chains": [{ "name": "skirt", "stiff": [90, 26], "damping": 8, "air": 2, "weight": 0.3, "margin": 0.02 }],
  "capsules": [{ "from": "thigh_l", "to": "shin_l", "radius": 0.05 }, { "from": "thigh_r", "to": "shin_r", "radius": 0.05 }] }
```

| Feld | Bedeutung |
|---|---|
| `height`, `maxWidth` | Höhe mit Haar oder Hut, größte Breite in Ruhe, in Metern |
| `look` | wie weit und wie schnell sie den Kopf dreht |
| `reach` | Greifhand, Vorgabe `r`. Hält sie rechts etwas, nimm `l` |
| `acquaintance` | Seelenfarbe und wann man sie kennt |
| `clips` | Länge der Clips, die nicht in `animations.json` stehen, in Sekunden |
| `chains`, `capsules` | schwingender Stoff, und was ihn vom Körper fernhält |
| `liquids`, `changes` | Flüssigkeit und Verwandlung, siehe [effekte.md](effekte.md) |
| `silhouette` | nur für gebaute Figuren: wie genau der Umriss zur Zeichnung passt |

## Aussehen

- Alle Figuren sind im Spiel **dunkel**, fast schwarz mit leuchtenden Augen.
- Je besser man eine Figur kennt, desto mehr sieht man: `fremd`, `angesprochen`, `bekannt`. `met` und `known` nennen die Flags dafür. Die Figur zeigt dann mehr Zeichnung und ihre Seelenfarbe, aber keine volle Farbe.
- Ohne `met` und `known` gilt sie sofort als bekannt. Die Spielfigur ist es immer.
- Das Flag muss fallen, **bevor** sie spricht. Sonst sieht niemand den Wandel.
- `soul` ist eine Leuchtfarbe aus der [Liste](material.md#leuchtfarben) oder eine eigene Farbe als `#rrggbb`.

Welche Werte zu den Stufen gehören, steht für alle Figuren gemeinsam in `world3d/figurenlook/stufen.json`.

## Anker

| Anker | Wofür |
|---|---|
| `anchor:griff-l`, `anchor:griff-r` | Handflächen |
| `anchor:blick` | Augenhöhe, für Blick und Augenpunkte |
| `anchor:sprechblase` | Ort der Sprechblase |

## Clips im Raum

`actors` tauscht `idle` oder `talk` in einem Raum gegen einen anderen Clip:

```json fragment
{ "schemaVersion": 1, "actors": { "gaertnerin": { "clips": [
  { "for": "idle", "clip": "giessen", "when": { "not": { "flag": "garten.trocken" } } }
] } } }
```

Der erste Eintrag mit erfüllter Bedingung gilt. Unbekannte Figur: `room3d.actor-unknown`. Unbekannter Clip: `room3d.clip-missing`.

## Gelieferte Figuren

Eine Lieferung ist ein Ordner oder ZIP mit GLB und JSON-Dateien. Beides gehört zusammen, tausch nie nur eines. Die gelieferten Dateien bleiben unverändert (`figure.source-changed`). Was fehlt, ergänzt der Bau: Anker, dunkle Fassung, weniger Netze, Füße ohne Rutschen.

- **`npm run figur -- <ordner|zip>`** prüft eine Lieferung und bindet sie ein, ohne Änderung am Code. Ablauf: [gelieferte Figur übernehmen](../figuren-import.md).
- **Leuchtendes** trägt dunkel das Material `leuchten-figur`, seine Farbe steht am Netz. So braucht nicht jede Figur ein eigenes.
- **Höchstens 20 Netze** je Figur (`figure.meshes`), Ziel 12.
- **Alle vier Anker** sind da (`figure.anchor-missing`).
- **Ausnahmen** stehen mit Begründung in `assets-src/<id>/anpassung.json`. Die Prüfung meldet sie weiter als Warnung.

Dreiecke haben auch hier keine harte Grenze ([leistung.md](leistung.md)).

### Anpassungen von Hand

`anpassung.json` hält alles fest, was von der Lieferung abweichen soll. Die Datei schreibt nur ein Mensch, jeder Import liest sie. `inhalt/` dagegen überschreibt jeder Lauf.

```json anpassung
{ "schemaVersion": 1, "reach": "l",
  "character": { "name": "Prüferin", "textColor": "#ffffff", "loop": { "benoten": true }, "why": "Begründung" },
  "cloth": [{ "chain": "rock", "what": "over", "clip": "winken", "accept": 0.02, "why": "Begründung" }] }
```

| Feld | Bedeutung |
|---|---|
| `character` | Name, Textfarbe (`#rrggbb`, klein geschrieben) und Schleife je Clip für den Kern. Jede Angabe ist freiwillig. Ohne sie gelten Name und Leuchtfarbe der Lieferung, und nur `idle`, `walk` und `talk` laufen in Schleife |
| `reach` | Greifhand. Geht der Angabe in `world3d/figuren/<id>.json` vor |
| `cloth` | nimmt hin, dass etwas zu tief im Stoff liegt: `under` Körper unter dem Stoff, `over` Arm oder Requisite darauf, `behind` Zopf vor dem Rumpf. Gilt nur für den genannten Clip samt Wendung und bis höchstens 2,5 cm (`figure.cloth-accept`) |
| `parts`, `gait`, `props` | Rollen, Gang und Requisiten, siehe [gelieferte Figur übernehmen](../figuren-import.md) |

Alle Einträge außer `reach` brauchen `why`. Ein Eintrag unter `parts`, `props`, `cloth` oder `character.loop`, der nichts trifft, ist ein Fehler (`figure.override-unused`).
