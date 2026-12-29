# Raum

Ein Raum hat zwei Seiten:

- `content3d/rooms/<raum>/room.json` gehört dem Spielkern: Hotspots, begehbare Fläche, Ausgänge, Zustände.
- `world3d/<raum>/*.json` ist die 3D-Seite: welche Assets stehen wo, was bewegt sich, was leuchtet.

Die 3D-Seite ist die Vereinigung aller Dateien im Ordner. `base.json` ist Pflicht. Alles Weitere darfst du nach Themen aufteilen: `presse.json`, `lights.json`, `cameras.json`. Neue Dateien findet das Spiel von selbst. Alle Einzelheiten: [Inhalt und Räume](../inhalt-und-raeume.md). Benutzt ein späteres Kapitel den Raum mit, ergänzt es ihn als [Schicht](schicht.md).

## Dateien

| Regel | Fehlercode |
|---|---|
| Dateien liegen direkt in `world3d/<raum>/` und sind gültiges JSON | `room3d.path-invalid`, `room3d.json-invalid` |
| `base.json` ist da, `id` gleicht dem Ordner, den Raum gibt es im Kern | `room3d.base-missing`, `room3d.id-mismatch`, `room3d.room-unknown` |
| Nur bekannte Felder mit gültigen Werten | `room3d.invalid` |
| Jeder Schlüssel steht in genau einer Datei. Nur Hotspots dürfen auf mehrere verteilt sein, jedes Feld einmal | `room3d.duplicate-key` |

## `base.json`

```json base
{ "schemaVersion": 1,
  "id": "keller",
  "frame": { "position": [0, 0, 0], "rotationY": 0, "height": 3.2, "outline": [[0, 0], [1200, 0], [1200, 900], [0, 900]] },
  "cameras": { "standard": { "position": [3, 1.9, 8.5], "target": [3, 1.3, 1], "fov": 34, "follow": { "center": 3, "deadZone": 1, "factor": 0.5 } } },
  "doors": { "hotspot-tuer": { "asset": "tuer-keller", "leaf": -100 } },
  "assets": [
    { "id": "keller-huelle", "at": [0, 0] },
    { "id": "tuer-keller", "at": [600, 0] },
    { "id": "fass", "at": [300, 200], "rotationY": 20 }
  ],
  "hotspots": {
    "hotspot-tuer": { "node": "hotspot:hotspot-tuer" },
    "hotspot-fass": { "node": "hotspot:hotspot-fass" }
  } }
```

| Feld | Bedeutung |
|---|---|
| `frame.position`, `rotationY` | wo der Raum in der Welt steht. Räume mit gemeinsamer Tür teilen sich eine Welt |
| `frame.height` | Raumhöhe in Metern |
| `frame.outline` | Umriss in Einheiten, konvex, also ohne einspringende Ecken. Vorgabe 1920 × 1080 |
| `frame.floor` | freiwillig: Podeste, Rampen und Treppen |
| `frame.open` | freiwillig: [offener Raum](wechsel.md#offener-raum) ohne Decke |
| `assets` | alle Assets mit `at` (Einheiten), dazu frei `rotationY`, `elevation` (Höhe in Metern), `fade`, `grey` ([Graukästen](#graukästen)) |
| `cameras.standard` | Ansicht des Raums, siehe [kamera.md](kamera.md) |
| `doors`, `passages`, `annex` | Türen, [Wechsel ohne Tür](wechsel.md#wechsel-ohne-tür) und Anbauten, siehe unten |
| `hotspots` | je Hotspot sein Klickkörper |

## Hotspots

Jeder Hotspot aus `room.json` braucht genau einen Klickkörper in einem Asset. Fehlt das Modell noch, kommt er aus einem [Graukasten](#graukästen).

| Feld | Bedeutung |
|---|---|
| `node` | der Klickkörper, `hotspot:<id>` |
| `grip` | wohin die Figur greift, `anchor:…` |
| `lookAt` | wohin sie schaut. Vorgabe: Mitte des Klickkörpers |
| `closeup` | Ansicht aus `cameras.json`. Ohne Wirkung, die Engine liest sie nicht. Nah heran fährt die Kamera mit [`near`](kamera.md#nahe-ansicht) |

| Regel | Prüfung |
|---|---|
| Alle Hotspots sind zugeordnet, keiner ist erfunden | `room3d.hotspot-missing`, `room3d.hotspot-unknown` |
| Jeder genannte Knoten steht in genau einem Asset des Raums | `room3d.node-missing`, `room3d.node-ambiguous` |
| Fehlt das Modell, steht der Klickkörper in den Graukästen eines Assets. Türen brauchen das nicht | `room3d.grey-missing`, `room3d.node-ambiguous` |
| Ein Ziel ist im Bild mindestens 24 Punkte breit und zu treffen | `npm run e2e:ziele`, mit `-- --spiel hauptspiel` im Hauptspiel |

Mach Klickkörper 3 bis 6 cm größer als das Ding selbst.

## Zustände und Bewegung

`parts` in `room.json` sind Namen für Zustände, etwa `schacht-offen`. In 3D sagt `parts`, was dann geschieht:

```json fragment
{ "schemaVersion": 1,
  "phases": { "werk": { "part": "zahnrad-gross", "rpm": 5, "upSec": 3.5, "downSec": 5 } },
  "motions": {
    "rad-gross": { "type": "spin", "node": "pivot:rad-gross", "rpm": -5, "phase": "werk" },
    "rad-klein": { "type": "geared", "node": "pivot:rad-klein", "from": "rad-gross", "ratio": -2 },
    "klappe": { "type": "pose", "node": "pivot:klappe", "a": {}, "b": { "rx": 105 }, "hz": 3, "damping": 0.35 } },
  "parts": {
    "zahnrad-gross": { "drives": [{ "do": "motion", "motion": "rad-gross" }] },
    "schacht-offen": { "drives": [{ "do": "pose", "motion": "klappe" }, { "do": "sound", "sound": "klappe" }] } },
  "signals": {
    "tuerlampe": { "when": { "flag": "keller.offen" }, "drives": [{ "do": "glow", "node": "part:lampe", "on": 1, "off": 0, "ms": 300 }] } } }
```

| Antrieb `do` | Wirkung |
|---|---|
| `show` | Knoten zeigen oder verstecken |
| `pose` | zwischen zwei Lagen wechseln, mit Feder: Hebel, Klappen |
| `motion` | Bewegung läuft: `spin`, `geared` (Zahnrad), `cycle` (Hub), `sway` (schwingen) |
| `clip` | Clip aus der GLB: `hold`, `loop` oder `once`. Was nach einer übersprungenen Sequenz gilt, steht unter [Überspringen](szene.md#überspringen) |
| `glow`, `light` | leuchten, [Lampe](licht.md) schalten |
| `emit`, `sound` | [Effekt](effekte.md) oder Klang |
| `walk` | etwas auf Beinen loslaufen lassen, siehe [laufwerk.md](laufwerk.md) |
| `mood`, `change`, `liquid` | [Stimmung, Verwandlung, Flüssigkeit](effekte.md) |

`signals` lösen dasselbe über eine Bedingung aus, ohne Raumteil. Ein späteres Kapitel kann sie [neu setzen](schicht.md#geerbte-signale). Wo zwei Lagen nicht reichen, [folgt ein Knoten einem Wert](messwert.md) des Spielstands, ganz ohne Antrieb. Was kein Antrieb nennt, läuft immer. Trägt eine Phase aus `phases` das freiwillige Feld `"calm": "still"`, stehen bei „Bewegung verringern“ ihre Bewegungen (`spin`, `geared`, `cycle`) und Lampen mit `rotate` auf dem Stand bei t = 0. Klänge, Effekte und Clips an ihr laufen im Takt weiter. Wo Figuren sitzen, sagt `rests`, siehe [ruheplatz.md](ruheplatz.md).

| Regel | Fehlercode |
|---|---|
| Jedes Raumteil ist zugeordnet, keines ist erfunden | `room3d.part-missing` (offen), `room3d.part-unknown` |
| Verweise führen zu etwas. Bei Licht, Effekt, Klang und Kamera zuerst nur offen | `room3d.ref-missing` |
| Antrieb und Art der Bewegung passen | `room3d.drive-type`, `room3d.spin-timing` |
| Zahnräder hängen an einem `spin`, nicht im Kreis | `room3d.gear-source`, `room3d.gear-cycle` |
| Jedes Flag in einer Bedingung (`signals`, `actors`, `floor.wet`, Regeln in `world3d/effekte/`) setzt der Inhalt irgendwo | `room3d.flag-never` (offen) |
| Clips gibt es, und derselbe Clip läuft überall gleich | `room3d.clip-missing`, `room3d.clip-mode` |

**Neue Räume nennen nur den „an“-Zustand:** `schacht-offen` genügt, die Klappe geht von selbst zurück. Paare wie `hebel-oben` und `hebel-unten` mit `pair` gibt es nur in der Demo (`room3d.pair-not-opposite`, `room3d.pair-empty`).

## Polierter Boden

```json fragment
{ "schemaVersion": 1, "floor": { "polish": 0.8, "wiped": 1, "reflect": "alles" } }
```

| Feld | Bedeutung |
|---|---|
| `polish` | 0 wie gebrannt, 1 spiegelblank. Gilt für `fliese` in der Hülle des Raums (`<raum>-huelle`). Fehlt eins davon: `room3d.floor-tiles` |
| `wiped` | freiwillig, 0 bis 1: Bögen des Mopps im Glanz |
| `reflect` | freiwillig: `alles` spiegelt den ganzen Raum samt Figuren, andere Werte gibt es nicht. Ohne das Feld glänzt der Boden nur |
| `wet` | freiwillig: wann und wo der Boden nass ist, siehe [Nasser Boden](effekte.md#nasser-boden). Ohne das Feld ist er es immer |

`floor` steht höchstens einmal je Raum (`room3d.duplicate-key`), am besten in `effekte.json`: Am gebackenen Licht ändert es nichts. `reflect` braucht `polish` über 0, sonst `room3d.invalid`. Gespiegelt wird nur die Fläche in `frame.outline` und nur eine Bodenhöhe je Bild, die von `frame.position`. Podeste, Rampen und der Boden des Nachbarraums spiegeln nicht mit. Ohne `floor` bleibt der Raum, wie er ist, und kostet nichts. Mehr dazu: [Bildkette](../bildkette.md#spiegelnder-boden).

## Türen

Eine Tür ist **ein** Asset, das in beiden Räumen steht, an derselben Stelle der Welt. Sie hat je Seite einen Klickkörper und einen Flügel `pivot:tuerblatt`. Steht sie immer offen (`"open": true`), hat sie stattdessen `pivot:schleier`.

**Vorn** ist die Seite, in die der Flügel aufschlägt. Dorthin zeigt `+z` des Assets. Der Ursprung liegt in der Mitte der Schwelle, in der vorderen Wandfläche. Die Öffnung ist 1,10 m breit und 2,35 m hoch, zwischen beiden Räumen liegen 40 cm Wand. Wie man daraus `position` und `at` rechnet: [Handbuch](../handbuch/10-raum-bauen.md#4-die-tür-und-der-zweite-raum).

| Feld in `doors` | Bedeutung |
|---|---|
| Schlüssel | der Hotspot des Ausgangs |
| `asset` | das Asset der Tür |
| `leaf` | Winkel des offenen Flügels in Grad, etwa `-100`. Das Vorzeichen folgt der Seite, auf der das Scharnier sitzt. In beiden Räumen gleich |
| `open` | freiwillig: Die Tür steht immer offen |
| `side` | freiwillig, nur im vorderen Raum: Seite, auf der die Kamera zur Tür kommt, von vorn gesehen. `1` ist rechts, `-1` links |
| `how` | freiwillig: `schnitt` wechselt beim Hinausgehen **aus diesem Raum** in einem Bild, statt durch die Tür zu fahren. Der Rückweg bleibt eine Fahrt, solange die andere Seite es nicht auch nennt. Für Türen, hinter denen die Fahrt nur Wand zeigt. Im neuen Raum fällt die Tür hörbar zu. Hat der Raum gebackenes Licht, danach neu backen, denn `base.json` zählt zum Lichtschlüssel |

| Regel | Fehlercode |
|---|---|
| Jede Tür hat einen Ausgang, und zwar auf beiden Seiten. Ausgänge ganz ohne Tür: [Wechsel ohne Tür](wechsel.md#wechsel-ohne-tür) | `room3d.door-unknown`, `room3d.door-missing` |
| Beide Räume nennen sie, mit gleichem `leaf` und `open`. `how` darf ungleich sein | `room3d.door-single`, `room3d.door-mismatch` |
| Beide Räume stellen sie an dieselbe Stelle | `room3d.door-offset` |

## Graukästen

Fehlt ein Modell noch, stehen graue Kästen an seinem Platz. Damit ist ein Raum klickbar und spielbar, bevor das erste Modell gebaut ist. Die Kästen stehen unter `grey` am Asset in `base.json`. Wer ein Asset verschiebt, verschiebt Kästen und Klickkörper mit. Sobald es die GLB gibt, zeigt und klickt das Spiel nur noch sie. Lass die Kästen trotzdem stehen: An ihnen liest die Engine weiter ab, wie hoch ein Gegenstand auf dem Möbel liegt.

```json base
{ "schemaVersion": 1,
  "id": "keller",
  "frame": { "position": [0, 0, 0], "rotationY": 0, "height": 3.2 },
  "assets": [
    { "id": "fass", "at": [300, 200], "grey": [
      { "box": [0.6, 0.9, 0.6], "at": [0, 0.45, 0], "hotspot": "hotspot-fass" },
      { "box": [0.3, 0.04, 0.1], "at": [0, 0.92, 0], "turn": 30, "part": "fass-offen", "color": "#8a6a4a" }
    ] }
  ],
  "hotspots": { "hotspot-fass": { "node": "hotspot:hotspot-fass" } } }
```

| Feld | Bedeutung |
|---|---|
| `box` | Breite, Höhe, Tiefe in Metern |
| `at` | **Mitte** des Kastens in Metern, vom Ursprung des Assets aus. Ein Kasten auf dem Boden hat also die halbe Höhe als `y` |
| `turn` | freiwillig: Drehung um die Hochachse in Grad |
| `hotspot` | freiwillig: Der Kasten ist zugleich Klickkörper dieses Hotspots, 5 cm größer als der Kasten. Mehrere Kästen mit demselben Hotspot gehören zusammen |
| `part` | freiwillig: Der Kasten ist nur zu sehen, wenn dieses Raumteil sichtbar ist. Anklicken kann man ihn immer, ob das etwas tut, entscheidet `room.json` |
| `color` | freiwillig: Farbe statt Grau |

- **Schrift:** Auf dem ersten Kasten jedes Hotspots steht dessen Name aus `room.json`. Ein Asset ohne Hotspot zeigt einen deutschen Namen zu seiner ID (`src/world/greyNames.ts`).
- **Gegenstände** liegen von selbst auf dem höchsten Kasten unter ihnen, sonst auf dem Boden. Es zählen Kästen ohne `part`, die höchstens 2 m hoch reichen. So liegt nichts auf der Lampe über dem Tisch.
- **Wände, Boden und Türen** brauchen keine Kästen. Die Engine baut sie aus `outline`, `floor` und `doors`. An einer Tür wirkt `grey` nicht.
- **Dasselbe Asset in zwei Räumen an derselben Stelle** steht nur einmal da. Dort schaltet `part` noch nicht, der Kasten bleibt sichtbar.

Ein ganzes Beispiel ohne ein einziges Modell liegt in [`e2e/fixtures/graukasten`](../../e2e/fixtures/graukasten/world3d/probe-diele/base.json): zwei Räume, eine Tür, ein Lösungsweg. Die Räume der Demo haben ihre Kästen noch im Code (`src/world/greybox.ts`).

## Anbau

`annex` ist eine Fläche hinter einer Wand, die zum selben Raum gehört, in der Demo das Innere eines Gemäldes. Regeln: liegt außerhalb des Umrisses (`room3d.annex-area`), Öffnung auf einer gemeinsamen Wand (`room3d.annex-opening`), eigene Kamera darin (`room3d.annex-camera`).

## Raumhülle

Das prüft kein Programm, sieh es dir an: Wände reichen 8 cm unter den Boden. Ecken überlappen. Von außen ist die Hülle geschlossen, sonst fällt Licht durch Ritzen.

## Was aus der 2D-Fassung entfällt

`room.svg` ist nur noch Vorlage. Ebenen, Drehpunkte und SVG-Animationen bedeuten in 3D nichts. `depth` steht immer auf `scale` 1, denn die Kamera macht Fernes von selbst kleiner. Verlangt der Kern heute noch ein SVG, liegt dort ein Platzhalter.

## Kommt noch

- **`props`:** dieselbe Deko mehrmals im Raum, je Platz mit festem Namen, siehe [requisite.md](requisite.md).
- **Freie Wege:** Kein Laufweg und kein Standplatz zu nah an einem Kasten (`room3d.path-blocked`), kein Ziel verdeckt (`room3d.target-hidden`). Der Abstand ist noch offen. Es zählen nur Kästen in Körperhöhe: Eine Lampe über dem Kopf stört nicht. Heute prüfen Tests nur die Demo: Standplätze liegen mindestens 5 cm vom Rand der begehbaren Fläche, und kein Ziel ist verdeckt.
