# Figur

Eine Figur besteht aus einem Modell mit Skelett, ihren Bewegungen (Clips) und einer Datei mit Angaben. Zwei Wege führen dorthin: selbst **gebaut** mit dem Baukasten, oder **geliefert** als fertige GLB. Im Spiel sind beide gleich. Anleitungen: [Figuren bauen](../figuren-bauen.md) und [gelieferte Figur übernehmen](../figuren-import.md).

**Die Regeln dieser Datei prüft der Schritt `figuren`.** Codes haben bisher nur die Regeln für gelieferte Figuren, die übrigen melden Text. Für die GLB gelten außerdem alle Regeln für ein [Asset](asset.md).

## Dateien

```
content3d/characters/<id>/     Name, Tempo und Clips für den Spielkern
assets-src/<id>/index.ts       baut die GLB, bei gelieferten Figuren aus der fertigen Quelle
assets-src/<id>-fein/index.ts  freiwillig: dieselbe Figur mit mehr Dreiecken
assets-src/<id>/inhalt/        Quelle der Kerndaten einer gelieferten Figur, das Spiel bekommt eine geprüfte Kopie
world3d/figuren/<id>.json      Angaben für die Engine
world3d/<raum>/figuren.json    welche Clips sie in diesem Raum zeigt, und worauf man dort sitzt (`rests`)
```

Pflicht sind die normale GLB und die Angaben. Einen grauen Körper als Ersatz haben heute nur `lio`, `vita`, `kolben` und `hubert`, denn seine Maße stehen im Code (`src/world/figures.ts`). Jeder anderen Figur fehlt er, und das Spiel bricht mit `figure.unknown` ab. Damit das nicht erst im Browser auffällt, verlangt der Schritt `room3d` für jede Figur in `room.json` Quelle und Angaben (`room3d.figure-missing`). **Kommt noch:** ein grauer Körper für jede Figur, mit den Maßen aus ihren Angaben.

**Wo die Angaben stehen:** Der Vorrat `world3d/figuren/` geht ganz in jedes Spiel ein, auch in die Auslieferung des Prologs. Eine Figur, die nur ein Kapitel kennt, hat ihre Angaben deshalb in dessen Ordner, ob Platzhalter oder geliefert ([Schicht](schicht.md#figuren-nur-für-das-kapitel)). Es gelten dieselben Felder und Regeln. Wo unten `world3d/figuren/<id>.json` steht, ist die Datei am jeweiligen Ort gemeint.

## Skelett

- **Pflichtgelenke:** `root`, `hips`, `spine`, `chest`, `neck`, `head`, `jaw`, und je Seite `shoulder_`, `upperarm_`, `forearm_`, `hand_`, `thigh_`, `shin_`, `foot_`, `toe_` mit `l` oder `r`. `_l` liegt bei −x.
- **Gelieferte Figuren** brauchen dazu `eye_l`, `eye_r`, `middle_l_0` und `middle_r_0`. Aus Augen und Mittelfingern entstehen die Anker für Blick und Handfläche. Fehlt ein Gelenk, bricht der Import ab (`figure.skin-mismatch`).
- **Freiwillig:** `smile_l` und `smile_r`, je am Ort von `eye_l` und `eye_r`. Damit zieht sich ein länger geschlossenes Auge zu einem leuchtenden Bogen zusammen, aber nur in den Clips, die der Bau der Figur als Lächeln nennt. Es gibt beide oder keins, und jeder Clip hat Spuren für `scale` und `position` von beiden (`figure.smile-tracks`). Die Lieferung bringt sie nicht mit, der Bau ergänzt sie ([Anleitung](../figuren-neuer-stil.md#lächelnde-augen)). Ohne sie bleibt alles wie bisher.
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
- Auch ein anderer Clip darf `extras.stride` nennen, wenn er die Figur durch den Raum trägt, negativ heißt rückwärts. Er gilt **nur bei diesem Tempo** (`stride` durch Länge des Clips), **nicht im Stand**: Dort trippeln die Füße. `idle` und `talk` nennen deshalb keinen. Beispiel: `wischen` des Hausmeisters, -0,48 m in 2,4 s, also 0,2 m/s rückwärts.
- Ein Fuß rutscht höchstens 1 cm. Die Sohle steckt höchstens 4 mm im Boden.
- Beine und Arme stoßen höchstens 1 cm durch den Rock, höchstens 4 mm durch eine Schleppe. Bei gelieferten Figuren gilt das für jeden Stoff, und Zöpfe stecken höchstens 1 cm im Rumpf (`figure.cloth`). Nur durch einen offenen Mantelschoß darf das Bein 2,5 cm treten.
- Übergänge stimmen: Bewegt ein Clip ein Gelenk, das die anderen in Ruhe lassen, brauchen diese dafür eine Spur in Ruhe.

## Angaben: `world3d/figuren/<id>.json`

```json figur
{ "schemaVersion": 1, "id": "gaertnerin", "role": "wichtig", "height": 1.68, "maxWidth": 0.6,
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
| `role` | wie wichtig sie ist: `spielfigur`, `wichtig` oder `neben`. Ohne Angabe `neben`. Danach richtet sich, [wie viele Dreiecke](#dreiecke-und-rolle) sie haben darf |
| `reach` | Greifhand, Vorgabe `r`. Hält sie rechts etwas, nimm `l` |
| `acquaintance` | Seelenfarbe und wann man sie kennt, dazu freiwillig [andere Farben nach dem Spielstand](#leuchtfarbe-nach-spielstand) |
| `clips` | Länge der Clips, die nicht in `animations.json` stehen, in Sekunden |
| `chains`, `capsules` | schwingender Stoff und Haar, und was beides vom Körper fernhält. `chains[].bend` ist freiwillig, über 0 bis 90 Grad: So weit biegt ein Glied höchstens gegen das davor ab. Alle Felder stehen in [Figuren bauen](../figuren-bauen.md) |
| `mirrorDelay` | freiwillig, 0 bis 0,5: So viele Sekunden zeigt ihr Bild im [spiegelnden Boden](raum.md#polierter-boden) den Kopf später, zum Becken hin immer weniger. Ohne das Feld spiegelt sie sich genau. Nur ohne `met` und `known`, denn die Augenpunkte Fremder haben keinen Verzug |
| `liquids`, `changes` | Flüssigkeit und Verwandlung, siehe [effekte.md](effekte.md) |
| `silhouette` | nur für gebaute Figuren: wie genau der Umriss zur Zeichnung passt |

## Dreiecke und Rolle

| `role` | höchstens Dreiecke | feine Fassung |
|---|---|---|
| `spielfigur` | 150.000 | 300.000 |
| `wichtig` | 100.000 | 250.000 |
| `neben` | 75.000 | 150.000 |

Diese Grenzen sind fest, für gebaute wie für gelieferte Figuren, und es gibt keine Ausnahme (`figure.triangles`). Ist ein Modell zu groß, vereinfache es dort, wo man es kaum sieht. Die Rolle legt die Entwicklung fest: Sie steht in den Angaben und bleibt, wenn eine neue Lieferung kommt. Wird die Figur im neuen Stil gebaut, steht dieselbe Rolle auch in ihrer `density.ts` und ist dort Pflicht (`figure.role-missing`). Im Code stehen die Zahlen nur in `assets-src/kit/figur/limits.ts`.

## Normale und feine Fassung

Eine Figur hat eine normale Fassung und freiwillig eine feine mit mehr Dreiecken. **Eine genügt.** Die feine ist ein eigenes Asset `<id>-fein` und vollständig, auch mit allen Clips. Angaben, `anpassung.json` und Kerndaten gibt es nur einmal, sie gelten für beide. Die Endung `-fein` ist vergeben: Keine Figur und kein anderes Asset heißt so.

Beide Fassungen bestehen alle Regeln dieser Datei, und sie passen zusammen (`figure.fine-mismatch`):

| Gleich ist | höchster Unterschied |
|---|---|
| Name jedes Knotens und woran er hängt: Gelenke, Netze, `part:`, `anchor:` | keiner, nur die Reihenfolge ist frei |
| Lage der Gelenke in Ruhe | 0,1 mm, Drehung 0,1°, Skalierung 0,1 %, Anker 5 mm |
| Clips: Name, Länge | keiner, 2 ms |
| Alle Angaben unter `extras` der Clips: `stride`, `hold`, `steps` und weitere | Zeiten 2 ms, andere Zahlen 0,0001, sonst keiner |
| Material je Netz | keiner |
| Alle Angaben unter `extras` der Netze und Gelenke, darunter die Stofffamilie (`extras.stoff`) | Zahlen 0,0001, sonst keiner |
| Außenmaße in Ruhe und am Anfang, in der Mitte und am Ende jedes Clips | 2 cm je Achse |

Die feine hat immer mehr Dreiecke als die normale. Eine Ausnahme in `anpassung.json` ist erst überflüssig, wenn keine der beiden sie braucht. Fehlt die feine, nennt die Prüfung das nur (`figure.fine-missing`).

Eine gelieferte Figur bekommt ihre feine Fassung [mit der Lieferung](../figuren-import.md#zwei-fassungen).

Das Spiel lädt immer genau eine: in der Voreinstellung Ultra die feine, sonst die normale. Was beim Start eingestellt ist (`models`, [Grafikstufen](../grafikstufen.md#einstellungen)), gilt bis zum nächsten. Gibt es keine feine, steht still die normale da. Lädt eine gebaute feine nicht, ebenso, dann mit einer Meldung (`asset.load-failed`).

## Aussehen

- Alle Figuren sind im Spiel **dunkel**, fast schwarz mit leuchtenden Augen.
- Je besser man eine Figur kennt, desto mehr sieht man: `fremd`, `angesprochen`, `bekannt`. `met` und `known` nennen die Flags dafür. Die Figur zeigt dann mehr Zeichnung und ihre Seelenfarbe, aber keine volle Farbe.
- Ohne `met` und `known` gilt sie sofort als bekannt. Die Spielfigur ist es immer.
- Hat die Figur einen Ersatznamen (`unknown` in `character.json`, FA-E-48), steht in `known` dieselbe Bedingung wie in `unknown.until`. Das prüft ein Test über alle Spiele.
- Das Flag muss fallen, **bevor** sie spricht. Sonst sieht niemand den Wandel. Ausnahme: Hat sie einen Ersatznamen, fällt es erst nach dem Satz, in dem sie ihren Namen sagt ([Ersatzname](../../../docs/architektur/asset-vertrag/figur.md)). Bis dahin spricht sie unter dem Ersatznamen, danach wechseln Name und Leuchten zusammen.
- `soul` ist eine Leuchtfarbe aus der [Liste](material.md#leuchtfarben) oder eine eigene Farbe als `#rrggbb`.

Welche Werte zu den Stufen gehören, steht für alle Figuren gemeinsam in `world3d/figurenlook/stufen.json`.

## Leuchtfarbe nach Spielstand

`souls` neben `soul` lässt eine Figur in einer anderen Farbe leuchten, sobald eine Bedingung gilt, etwa `"souls": [{ "if": { "flag": "laterne.blau" }, "soul": "#7fb4ff" }, { "if": { "flag": "laterne.an" }, "soul": "#ffe0a0" }]` (FA-E-76). Augen, leuchtende Netze, das Licht auf dem Gesicht und die Schrift der Sprechblase wechseln zusammen, Umriss, Größe und Gang bleiben. **Kein Glanz:** `"glint": 0` in einem Eintrag nimmt den Augen der Figur den Glanz, sie leuchten dann matter. Erlaubt ist 0 bis 1, ohne Angabe gilt 1. Farbe, Brille und Abzeichen ändert das nicht. Soll nur der Glanz wechseln, nennt der Eintrag dieselbe Farbe wie `soul`. Bei der Darstellung „Farbig“ wirkt `glint` nicht: Dort sind die leuchtenden Augenpunkte ausgeblendet.
- Der erste Eintrag mit erfüllter Bedingung gilt, sonst `soul`. Was vorgehen soll, steht oben. Dieselbe Bedingung zweimal: `figure.soul-shadowed`.
- Beim Betreten des Raums stehen Farbe und Glanz sofort. Wechseln sie im Bild, laufen sie in 2 s weich über. Gilt wieder `soul`, bekommt jedes Netz seine eigene Farbe zurück.
- `soul` und die Netze brauchen eigene Farben (`#rrggbb`, `leuchten-figur`). Farben der Palette bleiben fest: `figure.soul-fixed`. Die Netze prüft der Schritt `figuren` bei jeder Figur im Vorrat und bei jeder gelieferten eines Kapitels, nicht bei dessen Platzhaltern. Netze unter `keep` leuchten immer gleich. Die Spielfigur wechselt nicht.
- Die Sprechblase zeigt die Farbe des Eintrags, der gilt, und läuft mit der Figur, auch mitten im Satz. Gilt keiner, bleibt es bei `textColor` aus `character.json`. Jede Farbe in `souls` braucht auf dem dunklen Grund der Blase mindestens 4,5:1 Kontrast, wie `textColor`. Das prüft ein Test über alle Figuren.

## Anker

| Anker | Wofür |
|---|---|
| `anchor:griff-l`, `anchor:griff-r` | Handflächen |
| `anchor:blick` | Augenhöhe, für Blick und Augenpunkte |
| `anchor:guertel` | Freiwillig, an der Hüfte: Lage dessen, was an `prop_r` hängt, solange die rechte Hand etwas anderes greift. Ohne ihn bleibt es, wo die Bindehaltung es hält |
| `anchor:sprechblase` | Ort der Sprechblase |

## Clips im Raum

`actors` tauscht `idle` oder `talk` in einem Raum gegen einen anderen Clip:

```json fragment
{ "schemaVersion": 1, "actors": { "gaertnerin": { "clips": [
  { "for": "idle", "clip": "giessen", "when": { "not": { "flag": "garten.trocken" } } }
] } } }
```

Der erste Eintrag mit erfüllter Bedingung gilt. Unbekannte Figur: `room3d.actor-unknown`. Unbekannter Clip: `room3d.clip-missing`.

**Mehrere Plätze (FA-E-49):** Nennt `room.json` eine Figur mehrfach, gilt der erste Eintrag mit erfülltem `visibleIf` ([Raum](../../../docs/architektur/asset-vertrag/raum.md)). In 3D bleibt sie ein Körper und zählt einmal zu den Dreiecken. Wechselt ein Flag den Platz, steht sie sofort dort. Läuft sie gerade, geht sie erst ihren Weg. Führt eine Szene sie, zieht sie nach der Szene um. Gesprächsansichten passen zu dem Platz, dessen `verbs` das Gespräch starten.

**Sitzen (FA-E-51):** Nennt der Platz einen Ruheplatz (`rest`), stehen dessen Maße im Raum, siehe [ruheplatz.md](ruheplatz.md).

## Gelieferte Figuren

Eine Lieferung ist ein Ordner oder ZIP mit GLB und JSON-Dateien. Beides gehört zusammen, tausch nie nur eines. Eine zweite GLB `<id>-fein.glb` ist freiwillig, für sie gilt [dasselbe wie für jede feine Fassung](#normale-und-feine-fassung). Ihre Clips liest der Bau nicht, er nimmt die der normalen. Die gelieferten Dateien bleiben unverändert (`figure.source-changed`). Was fehlt, ergänzt der Bau: Anker, dunkle Fassung, weniger Netze, Füße ohne Rutschen.

- **`npm run figur -- <ordner|zip>`** prüft eine Lieferung und bindet sie ein, ohne Änderung am Code. Ablauf: [gelieferte Figur übernehmen](../figuren-import.md).
- **Leuchtendes** trägt dunkel das Material `leuchten-figur`, seine Farbe steht am Netz. So braucht nicht jede Figur ein eigenes.
- **Höchstens 20 Netze** je Figur (`figure.meshes`), Ziel 12.
- **Alle vier Anker** sind da (`figure.anchor-missing`).
- **Eigene Clips und Teile** kommen über `extend` in `index.ts` dazu, siehe [gelieferte Figur übernehmen](../figuren-import.md#eigene-clips-und-teile). Gelieferte Teile, Gelenke, Materialangaben und Clips bleiben, wie sie sind (`figure.extend-lost`). Ausgenommen sind nur Spuren, die `extend` unter `moves` nennt, beim Hausmeister `prop_r.position`: Der Stiel sitzt höher in der Faust. Ihre Länge steht unter `clips` in den Angaben.
- **Ausnahmen** stehen mit Begründung in `assets-src/<id>/anpassung.json`. Die Prüfung meldet sie weiter als Warnung.

### Steckbrief

`steckbrief.json` gehört zu jeder Lieferung. Diese Felder sind Pflicht, sonst bricht der Import ab (`figure.source-invalid`):

```json steckbrief
{ "id": "gaertnerin", "name": "Gärtnerin", "leuchtfarbe": "#8fd0d0",
  "clips": { "idle": { "sekunden": 6 }, "walk": { "sekunden": 1.14 }, "talk": { "sekunden": 3 }, "winken": { "sekunden": 2.8 } } }
```

| Feld | Bedeutung |
|---|---|
| `id` | wie der Ordner und die GLB, nie mit der Endung `-fein` |
| `name` | Name im Spiel |
| `leuchtfarbe` | Seelenfarbe und Textfarbe, `#rrggbb`, klein geschrieben |
| `clips.<name>.sekunden` | **jeder** Clip der GLB mit seiner Länge, größer als 0. Die Länge ist die letzte Zeit der längsten Spur, auf 2 ms genau |

Daran merkt die Prüfung, ob der GLB ein Clip fehlt (`figure.clip-missing`) oder ob er anders lang ist (`figure.clip-length`). In jeder Spur steigen die Zeiten auf, wie glTF es verlangt (`figure.clip-times`). Die Schrittlänge steht nicht hier, sondern in der GLB (`extras.stride` an `walk`). Weitere Felder sind erlaubt, der Import übergeht sie.

**Freiwillig:** `extras.stoff` an einem Netz nennt eine Stofffamilie aus `world3d/figurenlook/stoffe.json`. Damit trägt die ganze Figur den neuen Stoff ([Anleitung](../figuren-neuer-stil.md#stofffamilien)).

### Anpassungen von Hand

`anpassung.json` hält alles fest, was von der Lieferung abweichen soll. Die Datei schreibt nur ein Mensch, jeder Import liest sie. `inhalt/` dagegen überschreibt jeder Lauf. Passen `inhalt/` oder `reach` in den Angaben nicht zu Quelle und `anpassung.json`, ist das ein Fehler (`figure.import-stale`). Nachziehen mit `npm run figur -- assets-src/<id>`.

```json anpassung
{ "schemaVersion": 1, "reach": "l",
  "character": { "name": "Prüferin", "textColor": "#ffffff", "loop": { "benoten": true }, "why": "Begründung" },
  "cloth": [{ "chain": "rock", "what": "over", "clip": "winken", "accept": 0.02, "why": "Begründung" }] }
```

| Feld | Bedeutung |
|---|---|
| `character` | Name, [Ersatzname](../../../docs/architektur/asset-vertrag/figur.md) (`unknown`, wie in `character.json`), Textfarbe (`#rrggbb`, klein geschrieben) und Schleife je Clip für den Kern. Jede Angabe ist freiwillig. Ohne sie gelten Name und Leuchtfarbe der Lieferung, und nur `idle`, `walk` und `talk` laufen in Schleife |
| `reach` | Greifhand. Geht der Angabe in `world3d/figuren/<id>.json` vor |
| `cloth` | nimmt hin, dass etwas zu tief im Stoff liegt: `under` Körper unter dem Stoff, `over` Arm oder Requisite darauf, `behind` Zopf vor dem Rumpf. Gilt nur für den genannten Clip samt Wendung und bis höchstens 2,5 cm (`figure.cloth-accept`). Beim Bein durch den offenen Mantelschoß (`schoss`, `under`) erlaubt schon die Regel so viel, dort hilft kein Eintrag |
| `parts`, `gait`, `props` | Rollen, Gang und Requisiten, siehe [gelieferte Figur übernehmen](../figuren-import.md) |

Alle Einträge außer `reach` brauchen `why`. Ein Eintrag unter `parts`, `props`, `cloth` oder `character.loop`, der nichts trifft, und ein `gait.accept`, obwohl der Fuß nicht rutscht, ist ein Fehler (`figure.override-unused`).
