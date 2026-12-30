# Stoff und Skulptur

Teil der Anleitung [assets-bauen.md](assets-bauen.md): Vorhänge, Kissen, Kleidung und alles Geformte.

## Stoff

Vorhänge, Logen, Portieren, Schabracken. Vorlage mit allem: `assets-src/stoffprobe`. (`kit.cloth` ist etwas anderes: die dünne Bahn für Kleidung, `docs/figuren-bauen.md`.)

```ts
const SPEC: DrapeSpec = { fixed: 4.1, lead: 3, top: 2.6, folds: 8, rows: 12, segments: 10, tie: { y: 1.15, width: 0.36, below: 0.7 }, seed: "portiere", materials: { cloth: "samt", trim: "gold" } };
const { cord, tassel } = kit.tieback(SPEC);
kit.group(
  ...kit.drape(SPEC).map(([geometry, material]) => kit.mesh(geometry, material)),
  kit.mesh(cord, "gold"), kit.mesh(kit.place(kit.tassel({ length: 0.2 }), { at: tassel }), "gold"),
);
```

`kit.drape(spec)` gibt Paare aus Geometrie und Material zurück, fertig in Weltmaßen, Vorgabe `samt` und `gold`, Farbe des Samts über `tone` (0 Weinrot, 1 Vorhangrot): Stoff außen, Futter, Borte mit Fransen, Ringe. Wer die Form noch verzerren muss (Galerie), tut es zwischen `drape` und `kit.mesh`.

| Angabe | |
|---|---|
| `fixed`, `lead` | X der festen Kante (Wand, Portal) und der losen Kante im geschlossenen Zustand. Der Stoff rafft sich zu `fixed`, links wie rechts |
| `top`, `floor`, `z` | Mitte der Schiene und Boden. Der Stoff beginnt 3 cm unter `top` und liegt zwischen `z` − 10 cm und `z` + 4 cm, mit Bausch am Saum bis − 16 und + 13 cm. Sichtbare Seite ist +Z |
| `folds` | Falten, Vorgabe eine je 15 cm. Jede hat vorn ihren Scheitel und dort einen Ring |
| `depth`, `packed` | Tiefe der Falten (0,11), Abstand ganz gerafft (0,044) |
| `open` | 0 zu bis 1 gerafft, nur für stillen Stoff |
| `tie` | Raffhalter: Höhe `y`, Breite des Stoffs dort (`width`) und am Boden (`below`). `kit.tieback(spec)` liefert dazu die Kordel, den Platz der Quaste und des Hakens |
| `puddle` | Bausch am Boden, Vorgabe 0,1. 0 = hängt frei, die Fransen enden 4 mm über `floor` |
| `fringe`, `braid`, `rings` | Länge der Fransen (0,055), Borte an Saum und loser Kante, Ringe. `0` oder `false` lässt sie weg |
| `segments`, `rows` | Auflösung: 8 und 7 für bewegte und ferne Bahnen, 10 und 12 für nahe mit Raffhalter |
| `seed` | anderer Text, andere Falten. Zwei Hälften nie mit demselben |
| `materials` | `cloth`, `lining` (Vorgabe wie `cloth`), `trim`, `ring` |

Die Schiene baust du selbst: `kit.tube([[-2.16, top, z], [2.16, top, z]], 0.012)`, Radius 12 mm, sonst passen die Ringe nicht.

| Zutaten | |
|---|---|
| `swag({ width, height, drop, bulge, folds, fringe, tone })` | ein Bogen einer Schabracke, gibt `{ cloth, trim }`. Oberkante mittig im Ursprung, Rücken bei z = 0. Bögen 1 cm überlappen lassen, Quasten auf die Stöße, Leiste darüber |
| `fringe(kante, { length, width, out, floor })` | Fransen an einer beliebigen Kante. `floor`: Was zu lang ist, legt sich dort nach außen |
| `cord(punkte, { radius, closed })` | gedrehte Kordel, z. B. Zugkordel, Absperrung |
| `tassel({ length, radius })` | Quaste, hängt vom Ursprung nach unten |

- **Verdeckung:** `kit.ambient({ growth: 0, distance: 0.22 })` im Asset. Das Netz ist fein genug, mehr Dreiecke bringen nichts.
- **Dreiecke:** je Falte bei 8 und 7 rund 340 für den Stoff, 200 für die Fransen, 35 für die Borte, 48 für den Ring. Eine Bühnenhälfte mit 14 Falten hat 8.800, ohne Bausch 6.700, ohne Fransen 5.900. Quaste 370, Bogen von 84 cm rund 1.900 (weniger mit `segments` und `folds`).

### Vorhang, der sich bewegt

```ts
const HALF = { lead: 0, top: 3, folds: 14, tie: { y: 1.32, width: 0.4, below: 0.56 } };
const LEFT: CurtainSpec = { ...HALF, name: "vorhang-links", fixed: -2.1, seed: "links" };
const RIGHT: CurtainSpec = { ...HALF, name: "vorhang-rechts", fixed: 2.1, seed: "rechts", delay: 0.05 };
export default defineAsset({
  …
  build: (kit) => kit.group(kit.curtain(LEFT), kit.curtain(RIGHT), …),
  clips: (_, kit) => [kit.curtainClip("auf", 1.8, [LEFT, RIGHT])],
});
```

- `kit.curtain(spec)` nimmt dieselben Angaben wie `drape`, dazu `name` (Anfang der Gelenknamen, je Bahn verschieden) und `delay` in Sekunden. Es gibt eine fertige Gruppe mit Skelett zurück, Ruhelage ist zu. Teile daran hängen: im Clip gibt es je Falte ein Gelenk `<name>_0_<falte>` auf der Schiene, darunter Reihen `_1_` bis `_3_` (Saum).
- `kit.curtainClip(name, sekunden, bahnen, { lag, swing, settle })` öffnet, rückwärts gespielt schließt er. `lag` (0,34 s) ist die Schwere: um so viel läuft der Saum den Ringen nach. `swing` (7 cm) ist das Nachschwingen, `settle` (0,22 s) die Zeit dafür. Es muss gelten: `sekunden` − 2 × `lag` − `settle` − `delay` ≥ 0,3.
- **Rückwärts stimmt die Bewegung auch**, weil der Saum am Anfang nachläuft und am Ende vorausschwingt. Eigene Zusätze nur so bauen, dass sie am Anfang und am Ende stillstehen.
- `tie` zieht die Bahn erst in der zweiten Hälfte des Clips in die Taille. Die Kordel aus `tieback` bewegt sich nicht mit: als `part:` anlegen und einblenden, wenn der Vorhang offen ist.
- Eine Hälfte mit 14 Falten hat 33 Gelenke. Mehr Falten brauchen mehr: eins je Falte und drei Reihen mit gut einem Drittel davon.
- Ansehen: `npm run sheet -- stoffprobe --cells "vorn@part:vorhang;clip=auf" --times 0,0.4,0.7,1,1.3,1.79`. Bei genau 1,8 s springt der Betrachter auf den Anfang.

## Bildhauerei

Für alles Weiche, das kein Skelett braucht: Statuen, Figuren am Bau, Felsen, schwere Stoffhaufen. Vorlagen: `assets-src/statue-goettin`, `statue-perspektivist`. Kopf, Hand, Fuß und Sockel liegen in `kit/statue.ts` und werden direkt importiert.

```ts
const { sdf, sculpt } = kit, robe = sculpt.column([{ y: 0, x: 0.3, front: 0.25, back: 0.25 }, { y: 1.5, x: 0.18, front: 0.14, back: 0.14 }]);
const folded = sculpt.drapery(robe, (x, y, z) => (20 * Math.atan2(x, z)) / (2 * Math.PI) + 0.2 * Math.sin(y * 3), (_, y) => 0.04 - 0.02 * y);
kit.mesh(sculpt.mesh(sculpt.join([{ shape: folded }, { shape: sdf.ball([0, 1.7, 0], 0.12), k: 0.03 }]), { min: [-0.4, -0.05, -0.4], max: [0.4, 1.9, 0.4], triangles: 9000 }), "stein");
```

| | |
|---|---|
| `mesh(form, { min, max, triangles, cell, weight })` | Netz mit genau so vielen Dreiecken. Lange Falten bekommen lange Dreiecke, das spart drei Viertel gegenüber `sdf.body`. `cell` (0,014) ist die kleinste Einzelheit: Gesicht und Hände als eigenes Netz mit 0,007 bauen und hineinstecken. `weight`: 4 verdoppelt die Dichte an einem Ort |
| `join([{ shape, k, cut }])` | verschmilzt Formen aus `kit.sdf` der Reihe nach, `k` = Breite der Kehle, `cut` zieht ab |
| `column(querschnitte)` | wie `sdf.torso`, zehnmal so schnell. Für große Gewänder |
| `drapery(form, falten, tiefe)` | `falten(x, y, z)` zählt die Falten am Ort. Rundum muss die Zahl ganz sein, sonst entsteht eine Naht. Falten **einmal** auf die verschmolzene Form legen, nicht auf jede einzeln |
| `posed(form, ort, grad)`, `pleat(u)` | Form drehen und stellen, Faltenprofil allein |

- **Zeit:** ein Standbild mit 24.000 Dreiecken rund 15 s. `cell` halbieren kostet das Vierfache.
- **Verdeckung:** `kit.ambient({ detail: 0 })`, das Netz ist fein genug. Schmutz unter 0,15 halten, `stein` macht daraus sonst Kalk.

## Lachen auf dem Boden

`kit/pool.ts` wird direkt eingebunden. `pool(kit, rim, [x, z], { high })` legt eine flache Haut mit rundem Rand, `rim(winkel)` ist der Halbmesser in Metern, `tongue` lässt sie in eine Richtung auslaufen. `splashes` setzt Tropfen daneben. Höchstens 5 mm dick, damit Figuren darüber laufen können. Material `glas-rauch` für Wasser und Tinte. Vorlage: `assets-src/halle-eimer`.
