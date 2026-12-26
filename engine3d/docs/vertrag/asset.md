# Asset

Gilt für jedes 3D-Modell: Raumhüllen, Möbel, Maschinen, Gegenstände, Figuren. Anleitung und Baukasten: [Assets bauen](../assets-bauen.md).

## Dateien

```
assets-src/uhr/index.ts        Quelltext, der Ordnername ist die ID
assets-out/uhr.glb             erzeugt mit `npm run assets -- uhr`
assets-out/uhr.report.json     erzeugt: Maße, Dreiecke, Knoten, Clips, Materialien
```

```ts
import { defineAsset } from "../kit/index.ts";
export default defineAsset({
  id: "uhr",
  budget: { triangles: 4000, size: [0.4, 0.4, 0.12] },
  build: (kit) => kit.group(
    kit.mesh(kit.place(kit.lathe([[0, 0], [0.2, 0], [0.2, 0.1], [0, 0.1]]), { at: [0, 0.2, 0], rotate: [90, 0, 0] }), "messing"),
    kit.pivot("zeiger", [0, 0.2, 0.11], kit.mesh(kit.bevelBox(0.01, 0.15, 0.006), "gusseisen")),
  ),
});
```

`lathe` dreht das Profil um `y`. Die Scheibe läge also flach auf dem Boden. `rotate` stellt sie auf, sodass sie nach vorn zeigt.

| Feld | Bedeutung |
|---|---|
| `id` | wie der Ordner |
| `budget.triangles` | wie viele Dreiecke geplant sind |
| `budget.size` | Breite, Höhe, Tiefe in Metern |
| `budget.tolerance` | erlaubte Abweichung in Metern, Vorgabe 0,05 |
| `build` | baut das Modell |
| `clips` | freiwillig: Bewegungen, die fest zum Modell gehören |

## Lage und Maße

- Meter. `y` zeigt nach oben, vorn ist `+z`.
- **Ursprung:** bei Standobjekten die Mitte der Standfläche, bei Wandobjekten die Mitte der Wandberührung auf Bodenhöhe, bei Türen die Mitte der Schwelle. Raumhüllen haben ihren Ursprung am Raumpunkt (0, 0).
- Wo das Asset im Raum steht, sagt `base.json`, nie das Modell selbst.

| Regel | Fehlercode |
|---|---|
| Die GLB lässt sich bauen und lesen | `asset.build-failed`, `asset.unreadable` |
| Breite, Höhe und Tiefe passen zu `budget.size` | `asset.size` |
| Es ist etwas zu sehen | `asset.empty` |

## Knoten

Namen mit Präfix sind Anschlüsse für den Raum. Nach dem Doppelpunkt steht eine ID.

| Präfix | Wofür | Beispiel |
|---|---|---|
| `part:` | Teil, das der Raum zeigt oder versteckt | `part:zahnrad` |
| `pivot:` | Teil, das der Raum bewegt. Drehachse ist lokal `z`, Hub ist lokal `y` | `pivot:zeiger` |
| `hotspot:` | Klickkörper, mit der vollen ID aus `room.json` | `hotspot:hotspot-uhr` |
| `emit:` | Ort für Funken, Dampf und andere Effekte | `emit:ventil` |
| `light:` | Ort einer Lampe | `light:gluehbirne` |
| `anchor:` | Griffpunkt oder Blickziel | `anchor:griff` |
| `palette:` | gemalte Fassung für eine [Farbwelt](farbwelten.md#aussicht-und-buntglas), nur unter einem Teil, das der Raum mit `show` schaltet | `palette:nigredo` |

| Regel | Fehlercode |
|---|---|
| Nur diese Präfixe, dahinter eine ID | `asset.node-name` |
| Jeder Name nur einmal im Asset, `palette:` nur einmal je Teil | `asset.node-duplicate` |
| Ein Klickkörper hat eine Form | `asset.hotspot-empty` |
| Ein Klickkörper hat höchstens 200 Dreiecke | `asset.hotspot-heavy` |

Knotennamen müssen auch im ganzen Raum eindeutig sein (`room3d.node-ambiguous`), außer `palette:`. Nenn ein Rad also `pivot:uhr-rad`, nicht `pivot:rad`.

## Flächen

| Regel | Fehlercode |
|---|---|
| Nur [bekannte Materialien](material.md#alle-materialien) | `asset.material-unknown` |
| Keine Bildtexturen. Muster kommen aus dem Material | `asset.texture` |
| Keine Kameras und keine Lampen in der GLB | `asset.camera`, `asset.light` |
| Jeder Punkt hat Normale, UV und Vertexfarbe (RGBA, 8 Bit) | `asset.attributes` |
| Netze bestehen aus Dreiecken mit Fläche und gültigen Zahlen | `asset.mesh-broken` |
| Skelettnetze: höchstens 4 Gewichte je Punkt, zusammen 1 | `asset.weights` |

UV sind in Metern: 1 UV = 1 m. Was die vier Farbkanäle bedeuten, steht in [material.md](material.md#vertexfarbe). Baust du mit dem Kit, stimmt das alles von selbst.

## Clips

Ein Clip ist eine Bewegung, die im Modell steckt, etwa ein Vorhang, der sich öffnet. Zahnräder, Hebel und Klappen brauchen keinen Clip: Sie bewegt der Raum über `pivot:`.

| Regel | Fehlercode |
|---|---|
| Ein Clip bewegt nur Knoten **ohne** Präfix | `asset.clip-target` |
| Ein Clip hat mindestens eine Spur und gültige Zahlen | `asset.clip-broken` |

## Dreiecke

`budget.triangles` ist geplant, nicht heilig. Entscheidend ist die [gemessene Leistung](leistung.md). Kürze also kein gutes Modell, nur um unter eine Zahl zu kommen. Miss, und passe dann das Budget an. Nur für Figuren gelten [feste Grenzen](figur.md#dreiecke-und-rolle).

Mehr als das Budget ist ein Hinweis (`asset.heavy`), kein Fehler. Schon ab 80 % nennt die Prüfung das Asset. Die Maße in `budget.size` bleiben dagegen fest (`asset.size`).

## Gleiche Quelle, gleiche Bytes

- Kein `Math.random`, keine Uhrzeit. Zufall kommt aus `kit.rng("name")`. ESLint prüft das.
- Zwei Läufe ergeben dieselbe Datei. Ein Test hält das für den Baukasten fest.
- Änderst du ein Asset, passt das gebackene Licht des Raums nicht mehr. Dann [neu backen](licht.md#gebackenes-licht).

## Selbst ansehen

Das prüft kein Programm:

- Zwei Flächen auf derselben Ebene flimmern. Lass mindestens 1 mm Abstand.
- Dinge, die vor der Spielfigur stehen können, tragen `fade`. Dann blendet das Spiel sie aus.
- Der Umriss ist aus der Standardkamera zu erkennen.
