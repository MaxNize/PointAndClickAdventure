# Assets bauen

Für jeden, der ein Asset baut. Stoff und Skulpturen stehen in [assets-stoff.md](assets-stoff.md), Oberflächen in [assets-materialien.md](assets-materialien.md). Vorlage mit fast allen Funktionen: `assets-src/probe/index.ts`.

## Ablauf

1. `assets-src/<id>/index.ts` anlegen, Ordnername = `id`:

   ```ts
   import { defineAsset } from "../kit/index.ts";
   export default defineAsset({
     id: "uhr",
     budget: { triangles: 4000, size: [0.4, 0.4, 0.12] },
     build: (kit) => kit.group(
       kit.mesh(kit.lathe([[0, 0], [0.2, 0], [0.2, 0.1], [0, 0.1]]), "messing"),
       kit.pivot("zeiger", [0, 0.2, 0.1], kit.mesh(kit.bevelBox(0.01, 0.15, 0.003), "gusseisen")),
     ),
   });
   ```

2. Ansehen: `npm run sheet -- uhr --svg werkstatt:hotspot-…` baut das Asset und schreibt **ein** Bild mit Original, fünf Ansichten, Maßen und Budget. Dauert etwa 15 s.
3. Bemängeln, ändern, wieder 2. Für Einzelheiten nah heran: `--cells "vorn@pivot:zeiger schraeg;zoom=0.5"`.
4. `npm run check` baut alles Geänderte und prüft die GLB.

`npm run assets [-- id … --force]` baut ohne Bild. Ergebnis: `assets-out/<id>.glb` und `<id>.report.json` (Maße, Dreiecke je Material, Knoten, Clips). Gleiche Quelle ergibt gleiche Bytes: kein `Math.random`, keine Uhrzeit, Zufall nur aus `kit.rng("name")`. Liest dein Asset eine Datei, nenne sie als `new URL("./daten.json", import.meta.url)`, sonst bricht der Bau ab: [Nur Geändertes neu rechnen](zwischenspeicher.md).

## Regeln für die GLB

Verbindlich mit allen Fehlercodes stehen sie im [Vertrag](vertrag/asset.md). `tools/check/glb.mjs` prüft sie, die Welt verlässt sich darauf.

- **Ursprung:** Mitte der Standfläche auf dem Boden, bei Wandteilen die Berührung mit der Wand, bei Türen die Mitte der Schwelle, bei raumfesten Assets der Raumpunkt (0, 0). Welche Art gilt, steht in `src/world/greybox.ts`. Meter, +Y oben, +Z nach vorn.
- **Knoten:** `part:` (schaltbar), `pivot:` (beweglich), `hotspot:` (Klickkörper, höchstens 200 Dreiecke), `emit:`, `light:`, `anchor:` (Orte), dahinter Kleinbuchstaben, Ziffern und Bindestriche. Clips bewegen nur Knoten ohne Präfix.
- **Netze:** Dreiecke mit Normale, UV und Vertexfarbe (RGBA, 8 Bit: Verdeckung, Abnutzung, Schmutz, Tönung), Material aus `src/materials/names.ts`. Keine Texturen, Lampen und Kameras.
- **Budget:** `triangles` ist ein Richtwert (darüber kommt ein Hinweis; [Figuren](vertrag/figur.md#dreiecke-und-rolle) haben dagegen feste Grenzen), `size` das Maß in Metern, auf `tolerance` (Vorgabe 5 cm) genau.

## Was von selbst passiert

- **Zusammenfassen:** Alles Namenlose mit gleichem Material wird je benanntem Knoten ein Mesh. Du darfst beliebig viele kleine `kit.mesh` anlegen. Jeder Knoten `part:`/`pivot:` kostet dagegen eigene Zeichenaufrufe.
- **Verdeckung (R):** Strahlen gegen das ganze Asset, dazu Boden und Wand, wenn es dort beginnt. Lange Kanten werden geteilt, wo der Schatten es braucht, das kostet bis zu 30 % mehr Dreiecke. `pivot:`-Teile bekommen nur ihre eigene, weil sie sich wegbewegen. Einstellen mit `kit.ambient({ distance: 0.3, growth: 0.3, ground, wall })`, abschalten mit `kit.ambient(false)`.
  - **Große Flächen mit groben Maschen tragen keine** (`kit/aoCoarse.ts`): Ist eine Kante länger als die halbe Reichweite (mindestens 25 cm), zöge die dunkle Ecke einen Keil über das ganze Dreieck, in Raumecken gäbe das Zacken. In Hüllen gilt das ab 0,3 m² zusammenhängender Fläche, sonst ab 8 m². Die Raumecke zeichnet dort das AO der Bildkette. Wer den Verlauf aus der Vertexfarbe braucht, teilt vorher: `kit.refine(g, 0.2)`.
- **Abnutzung (G):** `kit.mesh` malt blanke Kanten nach Material, wenn du es nicht selbst mit `paintWear` getan hast.
- **UV:** Holz läuft entlang der längsten Seite, Ziegel senkrecht zur Höhe. Beides in Metern.

## Kit

Alle Maße in Metern, alle Winkel in Grad. Punkte sind `[x, y]` oder `[x, y, z]`.

| Aufbau | |
|---|---|
| `mesh(geometrie, material, { fade, castShadow })` | sichtbare Fläche |
| `group(…)`, `part(name, …)`, `palette(name, …)`, `pivot(name, ort, …)` | Gruppe, schaltbares Teil, dessen Fassung je [Farbwelt](vertrag/farbwelten.md#aussicht-und-buntglas), Drehpunkt (Achse Z, Hub Y) |
| `hotspot(id, geometrie)` | Klickkörper, höchstens 200 Dreiecke, z. B. `bevelBox(…, { bevel: 0 })` |
| `marker("emit" \| "light" \| "anchor", name, ort, richtung?)` | leerer Knoten, +Z zeigt in `richtung` |
| `instances(geometrie, material, plätze)` | `InstancedMesh`, nur für viele gleiche Teile, die sich bewegen |

| Formen (geschlossen, Kanten gebrochen) | |
|---|---|
| `bevelBox(b, h, t, { bevel: 0.003, segments: 2, rim })` | Mitte im Ursprung. 108 Dreiecke, ab 10 cm mit Randstreifen 300. Kleinkram: `rim: 0`, Unsichtbares: `bevel: 0` (12) |
| `board(b, h, t, { tone })` | Brett: wie `bevelBox`, eigene Maserung und Helligkeit |
| `lathe(profil [r, y], { segments: 40, bevel: 0.002 })` | Drehkörper um Y. Beginn und Ende bei r = 0: voll. Sonst Ring |
| `extrude(umriss, { depth, bevel, round, center })` | Umriss (Punkte, `{ outline, holes }` oder `THREE.Shape`) entlang +Z |
| `tube(punkte, radius, { bend, radial: 14, closed, profile, taper, normal })` | Rohr, Kabel, Stange. `profile` macht daraus z. B. einen Riemen |
| `text7(text, { height, depth, align })` | Schrift aus Strichen, liest sich von +Z. Aufsetzen oder mit `csg.cut` gravieren |
| `rivets(orte, { radius, style: "round"\|"flat"\|"hex"\|"slot", up })` | viele Köpfe als eine Geometrie, `up` = Richtung des Kopfs, Vorgabe +Z |
| `chain({ path, length })`, `chainLinks(…)` | Kette als Geometrie, oder Glied und Plätze für `instances` |
| `spring({ radius, height, turns, wire })` | Schraubenfeder um Y |
| `gear`, `bevelGear`, `worm`, `screw` | Zahnräder und Gewinde, siehe [Mechanik](#mechanik) |
| `drape`, `curtain`, `swag`, `fringe`, `cord`, `tassel` | hängender Stoff und Zutaten, siehe [Stoff](assets-stoff.md#stoff) |
| `sculpt` | Standbilder und Gewänder aus Abstandsfunktionen, siehe [Bildhauerei](assets-stoff.md#bildhauerei) |

| Verarbeiten | |
|---|---|
| `csg.cut(a, [b, c])`, `csg.union([…])`, `csg.common([…])`, `csg.hull([…])` | nur geschlossene Einzelformen, **vor** dem Malen (Farbe geht verloren). Geschnittene Kanten sind scharf: Bohrer mit Kragen benutzen oder einen Ring aufsetzen |
| `place(g, { at, rotate, up, scale })`, `merge(…)` | Kopie an anderem Ort, zusammenfassen |
| `deform(g, (p) => …)`, `refine(g, max)` | verbiegen, vorher fein genug teilen. `deform` gibt eine neue Form zurück, wer das Ergebnis nicht übernimmt, verliert die Verformung ohne Fehlermeldung |
| `row`, `ring`, `rect`, `circle`, `curve`, `roundCorners` | Plätze und Umrisse |
| `uv(g, "grain" \| "wall", { along, offset })` | Muster drehen oder verschieben |

| Malen | |
|---|---|
| `paintWear(g, { amount, radius, variation, dirt })` | Kanten blank (G), Kehlen schmutzig (B) |
| `paint(g, { wear, dirt, tone, where: (p, n) => 0…1 })` | von Hand: Griffstellen, Öl, Ruß, hellere Bretter (`tone` −1 bis 1) |
| `paintAO(g, …)` | zusätzliche Verdeckung einer Einzelform, selten nötig |

Farbe sitzt auf Punkten. Malst du mitten auf eine große Fläche, vorher `refine`. `where` weich auslaufen lassen (`1 - abstand * 3`), harte Grenzen werden zackig. Den ausgefransten Rand macht das Material.

**Spuren auf einer großen Fläche** (Vorlage `assets-src/pruefungstisch`): `sheet` in `netz.ts` baut ein Höhenfeld, dessen Maschen an Kerben und Fleckrändern 1,5 mm fein sind und daneben bis 5 cm grob, ohne Lücken. `care` verlangt vorn mehr als hinten. `spuren.ts` hat Ringe, Brände, Säure, Kerben, Dellen und Mulden. Eine Spur ändert Höhe und Farbe zugleich, sonst wirkt sie aufgemalt.

**Umrisse aus der Zeichnung:** `import { outlines } from "../kit/path.ts"` liest SVG-Pfade mit M, L, Q, C, A und Z (absolut) und gibt je Zug einen Umriss in SVG-Einheiten zurück. Bemalte Flächen und Pinselstriche für `bild`: `assets-src/kit/pinsel.ts`.

**Rundum gemalt** (Vorlage `assets-src/fluchtpunkt`): `Canvas` sammelt alles in einer Geometrie. `bristle` ist ein Strich mit sichtbaren Borsten, `onto(ort, normale, richtung)` legt ihn auf jede Fläche im Raum, `body` übernimmt ein Netz und fragt je Punkt nach der Farbe, `facet` ist ein einzelnes Dreieck.
- `bild` nimmt kein Licht an. Sonne, Schatten und Saum gehören deshalb in die Farbe (`fluchtpunkt/licht.ts`), am besten aus einer Funktion für alle Teile.
- `bild` zeichnet nur Vorderseiten. Was man von beiden Seiten sieht, braucht zwei Dreiecke mit eigenen Punkten (`facet(…, true)`).
- Die Normale zählt trotzdem: Die Verdeckung der Bildkette rechnet mit ihr, und zeigt sie vom Auge weg, wird die Farbe fast schwarz. `Canvas` leitet sie aus dem Umlaufsinn ab.
- `canvas.cover` (Kanal A) sagt, wie viel Verdeckung die Farbe annimmt: 1 für Boden, auf dem Figuren stehen, sonst 0.

## Mechanik

Alles dreht um die lokale Z-Achse, wie der `pivot:`, in dem es sitzt. Den Platz rechnest du nie selbst aus, sondern holst ihn vom Paar: Dann stimmen Achsabstand, Zahnversatz und Übersetzung zusammen, und die Zähne greifen in jeder Lage.

```ts
const big = { teeth: 32, module: 0.02 }, small = { teeth: 16, module: 0.02 };
const pair = kit.gearPair(big, small, { angle: 60 });      // small sitzt 60 Grad über +X von big aus
kit.pivot("rad-gross", [0, 1, 0], kit.mesh(kit.gear({ ...big, width: 0.05, bore: 0.03, spokes: 6 }), "gusseisen"));
kit.pivot("rad-klein", [pair.at[0], 1 + pair.at[1], 0],
  kit.mesh(kit.place(kit.gear({ ...small, width: 0.05, bore: 0.02 }), { rotate: [0, 0, pair.turn] }), "messing"));
// world3d: "rad-klein": { "type": "geared", "from": "rad-gross", "ratio": pair.ratio }  (hier −2)
```

| | |
|---|---|
| `gear({ teeth, module, width, bore, spokes?, web?, hub?, helix? })` | Stirnrad mit Evolvente, mittig um z = 0, ein Zahn auf +X. Außenradius ≈ Modul × (Zähne / 2 + 1). Ohne `spokes` und `web` eine volle Scheibe (billig, für Ritzel) |
| `gearPair(a, b, { angle, turn })` | `at`, `distance`, `turn` (Grad, um die b in Ruhe gedreht ist), `ratio`, `contact` (Zahnpaare im Eingriff). `turn` in der Vorgabe ist die Ruhedrehung von a: So hängt man Rad an Rad |
| `bevelGear({ teeth, mate, module, bore, face?, hub? })`, `bevelPair(a, { axisA, axisB })` | Kegelräder, Achsen senkrecht. Kegelspitze im Ursprung, das Rad sitzt bei z = Modul × `mate` / 2. `rotateA`, `rotateB` für `place` |
| `worm({ module, radius, length, starts? })`, `wormPair(schnecke, zähne)` | `wheel` ist die Vorgabe für `gear`, dazu `distance`, `turn`, `rotateWorm`, `ratio`. Rad im Ursprung, Schnecke darüber entlang +X |
| `screw({ radius, depth, lead, starts, length })` | Gewindespindel von z = 0 bis `length`. `lead` = Weg je Umdrehung. Bewegt sie sich um `lead × rz / 360`, bleibt sie in ihrer Mutter |

- **Wenige Zähne:** Unter 17 Zähnen verschiebt das Kit das Profil selbst, damit kein Unterschnitt entsteht. Der Achsabstand wird dadurch etwas größer als Modul × Zähnesumme / 2. Muss er genau stimmen, beiden Rädern `shift` geben, klein plus, groß minus (z. B. 0,064 und −0,064 bei 16 und 32 Zähnen). Unter 15 Zähnen sieht `pressure: 25` kräftiger aus, mit `height: 0.85` gedrungen wie an alten Maschinen, beides dann bei beiden Rädern.
- **Unmögliches bricht ab** mit `gear.undercut`, `gear.pointed`, `gear.interference`, `gear.contact`, `gear.mismatch`, `gear.bore`, der Text nennt den Ausweg.
- **Umkehrende Antriebe** (Pressen, Pendel) brauchen `cycle` statt `geared`: dieselben Punkte für jedes Teil, nur die Werte mit der Übersetzung malgenommen. Beispiel: `world3d/werkstatt/presse.json`.
- **Riemen:** `beltPath` in `assets-src/wandzahnrad/belt.ts` rechnet aus Scheiben den Weg, die Länge und den Ort zu jeder Strecke. Nähte und Flicken laufen darauf als `cycle` mit, alles an einer `phase` mit der Drehzahl des Riemens. Vorlage samt Test: `wandzahnrad`.
- **Sparen:** `flank: 1` für verdeckte Räder. Ein Rad mit 32 Zähnen und Speichen hat rund 5.000 Dreiecke, ein volles Ritzel mit 12 rund 1.000.
- **Eigene Räder prüfen:** `kit/gears.test.ts` dreht Paare über eine volle Teilung. Neue Verhältnisse dort in die Liste eintragen.

## Kit erweitern und Clips

**Maschinenteile:** `kit/fittings.ts` ist kein Teil von `kit`, sondern wird direkt eingebunden: `import { cast, flange, nuts, oiler, studs, turned } from "../kit/fittings.ts"`. `cast(g, { axis })` malt Guss, blank nur auf der Rundung der Kanten, auch nach `csg`. `turned` und `across` sind Drehteile um Z und X, `flange(r)` ein Rohrflansch um Y mit Muttern, `studs` und `nuts` sparsame Köpfe für viele Plätze (28 und 54 Dreiecke), `oiler` ein Tropföler, `axle` ein `pivot:` mit eigener Ruhelage.

**Vorräte:** `kit/stores.ts` füllt Regale: `tin`, `canister`, `carton`, `funnel`, `jar`, `scroll`, `hank`, `label`. Jede Funktion gibt je Material eine Liste zurück. `put(kit, ware, { at, rotate })` stellt sie an ihren Platz, `shelve(kit, stack(…))` macht je Material ein Mesh. Etiketten sind Papier mit Zeilen in `tafel`. Vorlagen: `wandregale`, `hohes-regal`. `kit/mend.ts` klebt Zerbrochenes: Es zerlegt eine Fläche in Scherben (`shatter`, mit Einschlag `hit`) und legt Leimnähte darüber (`bead`, ungleich dick, auf jeder Fläche mit Normale), `clamp` ist die Schraubzwinge dazu. Vorlage: `professor-fenster`, auf einer Kugel `professor-globus`. **Zwei Assets mit demselben Netz:** `kit.rng`, `kit.board` und die Abnutzung von `kit.mesh` hängen an der ID. Nimm `rng` aus `kit/paint.ts` mit gemeinsamem Startwert und setz `userData.painted` (`fundort-regal-links/heaps.ts`). **Geklebtes Geschirr:** `crock` aus `kit/crocks.ts` baut Tassen, Becher, Krüge und Schalen aus einzelnen Scherben mit Leim dazwischen, auf Wunsch fehlen welche (`gone`) oder stammen aus fremdem Geschirr (`odd`). Steht es weit weg, spart `far` ein Drittel der Dreiecke am Leim. Die Umrisse stehen in `SHAPES`, das Ergebnis passt zu `put` und `shelve`. **Buntes Glas:** `stained(kit, name, color, { at, size })` aus `kit/stained.ts` schreibt das Farbbild einer Scheibe an einen Knoten `anchor:<name>`. Eine Lampe mit [`glass`](vertrag/licht.md#buntes-glas) färbt damit ihr Licht. `color(x, y)` ist dieselbe Funktion, mit der das Asset sein Glas bemalt, `undefined` heißt: hier ist kein Glas. **Bücher:** `kit/books.ts` räumt ganze Bretter ein. `bookRow(kit, { seed, room, covers }, stufe)` gibt eine volle Reihe zurück, `room` ist lichte Breite, lichte Höhe und Brettiefe, der Ursprung liegt mitten auf dem Brett. Höhen, Lücken, schräge Bände und liegende Stapel wechseln von selbst, eine andere `seed` ergibt eine andere Reihe. Drei Stufen: `near` (höchstens 60 Dreiecke je Buch) für alles bis Augenhöhe, `middle` (24) darüber, `far` (6) für oberste Böden. `rowPlan` gibt nur die Plätze zurück, etwa zum Zählen. Farben aller Einbände stehen in `COVERS`. Rück- und Unterseiten fehlen, Bücher brauchen also eine Rückwand. **Kleine Gläser und Zettel:** `kit/bottle.ts` baut Glas, Inhalt und Korken aus einem Außenprofil (`bottle`, `cork`), mit `inner(y)` und `outer(y)` setzt man Tropfen und Bänder an die Wand. `kit/feather.ts` schreibt lesbare Federschrift (`feather`). `kit/paper.ts` ist der Papierbausatz: `paper` baut ein Blatt aus Werten (Format, Falten, gerissene Kanten, Wasserränder, Wellen), `lay` legt Schrift passgenau auf Vorder- oder Rückseite, `pen` schreibt mit einem Viertel der Dreiecke von `feather`. Vorlagen: `krankenliste`, `zettel-fides`, `brief-der-eltern`. Vorlagen: `mondtau`, `heiltrank`, `lagernotiz`.

**Tischlerarbeit:** `kit/joinery.ts` baut Möbel aus einem Grundriss (`Plan`, wahlweise mit schrägen Ecken): `moulding` zieht ein Profil auf Gehrung ringsum, die Faser läuft je Seite mit, `panel` ist eine gestemmte Füllung, `plank` ein Rahmenholz mit 18 Dreiecken, dazu `spindle`, `fluted` und die Holztönung `walnut`. `kit/showcase.ts` setzt daraus die drei Vitrinen zusammen, Bauart über `style`, Beschläge und Samtpolster (`cushion`, `sunburst`) in `kit/showcaseParts.ts`. Samt, den man flach sieht, vorher mit `shade` abdunkeln, sonst wird er rosa. Was im Kasten leuchtet, liegt unter dem Deckelrand: Durch den Deckel sieht die Standardkamera fast nichts. Das Wappen baut `kit/crest.ts` in jeder Größe und Tiefe.

**Hörsaal:** Bänke, Kreide und Handschrift stehen in [hoersaal-moebel.md](hoersaal-moebel.md), das Regal in wählbarer Breite (`kit/rack.ts`) in [vorfuehrtisch-und-kessel.md](vorfuehrtisch-und-kessel.md#regal). **Baum:** `kit/tree.ts` lässt ein Gerüst wachsen (`grow`, `keep` hält Äste aus Mauern) und setzt je Jahreszeit eine Hülle darauf: `leaves`, `snowCaps`. Starke Äste setzt man mit `trunkAt` an den Stamm. Vorlage: `lehrgang-fenster/tree.ts`. **Türen und Schilder:** `kit/doorframe.ts`, `kit/signs.ts`, siehe [Licht im Lehrgang](licht-lehrgang.md#türen). **Gewölbe:** `kit/vault.ts` baut über einem Rechteck eine flache Ziegeltonne entlang z, mit `cross` ein Kreuzgewölbe (`vault`), dazu Gurtbogen (`archRing`) und Halbpfeiler (`pier`). `ceilingAt` nennt die Höhe über einer Stelle, damit schließen Stirnwände oben an. Sie reichen 12 cm hinter das Gewölbe, sonst klafft neben dem Kämpfer ein Spalt. Wände und Farben kommen aus [`kit/kalk.ts`](assets-materialien.md#kalk). Vorlage: `kellerraum-huelle`.

**Erweitern:** Eine Datei in `kit/` exportiert `extend: KitExtension`, trägt ihre Typen in `KitExtensions` (`kit/types.ts`) ein und steht in der Liste `EXTENSIONS` in `kit/index.ts`.

**Clips:** `clips(root, kit)` gibt `AnimationClip[]` zurück, nur auf Knoten ohne Präfix. Alles mit `:` bewegt `world3d`. Eine Spur ins Leere bricht den Bau ab.

## Betrachter

`npm run dev`, dann `viewer.html?asset=<id>`: drehen mit der Maus, Bedienfeld rechts, alles steht danach in der Adresse. Dieselben Schalter gelten in `--query` (alle Zellen) und je Zelle: `ansicht[@knoten][;schalter=wert&…]`.

| Schalter | |
|---|---|
| `view` | `vorn rechts hinten links schraeg schraeg-links schraeg-hinten oben unten` |
| `focus`, `zoom`, `angle=um-Y,hoch`, `from`, `to`, `fov` | Kamera. `zoom` unter 1 ist näher, `from`/`to` sind Orte in Metern |
| `light` | `raum` (warmes Gegenlicht nach Artstyle, Vorgabe), `studio` (neutral) |
| `hide`, `show`, `rot=knoten:achse:grad`, `move=knoten:achse:meter`, `spin=knoten:U/min`, `glow=knoten:wert`, `clip` | Zustände und Bewegungen, mehrere mit Komma. Zeit im Kontaktblatt: `--time` |
| `state` | Zustand aus `world3d`, siehe [Zustände](#zustände) |
| `wire=1`, `channel=ao\|wear\|dirt\|tone\|normal` | Drahtgitter, Vertexfarbe |
| `ruler=1`, `hotspots=1`, `floor=0`, `turn=1` | Zollstock (10 cm), Klickkörper, ohne Boden, Drehteller |
| `quality` | `bild` (Vorgabe, volle Auflösung) oder `hoch` wie im Spiel |

### Im Licht des Raums

`light=raum` benutzt die Lichtwerte der Werkstatt (`world3d/werkstatt/lights.json`), auf die Größe des Assets umgerechnet. Wie es im Raum wirkt, zeigt die Stilprobe: Presse, Lio und Hülle mit echter Kamera, Schatten und Lichtbahnen. Dein Asset stellst du mit `with` dazu, Lage in Metern im Raum (`x,z[,Grad[,Höhe]]`), Gäste mit „;“ getrennt:

```
npm run shot -- --scene viewer --size 2560x1440 --view standard,nah --query "scene=stilprobe&with=uhr@6.6,0,0,3.1&hide=lio"
```

Ansichten: `standard` (Kamera des Spiels), `weitwinkel`, `nah`, `gegenlicht`, `presse`, `makro`, `lio`, `boden`, `wand`. `state=presse-repariert` setzt die Presse, `quality` die Stufe (Vorgabe `hoch`).

**Original:** `--svg <datei>:<auswahl>`. Datei: `werkstatt`, `maschinenraum`, `item/zahnrad`, `item/oelkanne/world`, `figur/lio`. Auswahl: `data-hotspot`, `data-part`, `id` (auch ohne `hotspot-`), mehrere mit Komma, oder ein Kasten `x,y,breite,höhe`. `--svghide presse-laeuft` blendet Teile aus.

### Zustände

Sobald `world3d/<raum>/<paket>.json` Teile und Bewegungen deines Assets nennt, zeigt der Betrachter sie so, wie das Spiel sie rechnet (`createRoomDrives`). Namen sind die Flags aus `content3d/rooms/<raum>/room.json` ohne Vorsilbe, das Bedienfeld listet sie unter „Zustand“.

| `state=` | zeigt |
|---|---|
| `start` | Anfang des Kapitels, kein Flag gesetzt |
| `presse-repariert` | Flag gesetzt, alles läuft mit voller Drehzahl seit `--time` Sekunden |
| `presse-repariert@presse:0.28` | dasselbe, angehalten bei diesem Anteil einer Umdrehung der Phase. Läuft nur eine, reicht `@0.28` |
| `start>presse-repariert` | Umschalten bei 0 s, Bild nach `--time` Sekunden: Anlauf, Federn, Einblenden |
| `hebel-a-oben+hebel-b-oben` | mehrere Flags oder Gegenstände |

```
npm run sheet -- siegelpresse --svg werkstatt:hotspot-siegelpresse --cells "vorn;state=start vorn;state=presse-repariert@presse:0.28"
```

Ein ganzer Umlauf in Bildern sind sechs Zellen mit `@0` bis `@0.9`. `hide`, `rot` und die übrigen Schalter wirken zusätzlich. Lichter, Effekte und Klänge zeigt der Betrachter nicht, `fadeMs` schaltet hart um. Weitere Quellen: eine Datei in `src/viewer/sources/`, die `source: StateSource` exportiert (`asset.ts`).

Ein einzelnes großes Bild: `npm run sheet -- <id> --cells "schraeg@pivot:rad;zoom=0.7" --size 1800x1100`.

## Fallen

- **Eine Raumhülle endet in der Wand zum Nachbarraum.** Türwände sind 40 cm dick, und auf der Türfahrt sind beide Räume zu sehen: Was weiter reicht, steht drüben als Streifen im Bild, auch in einer Nische. Das prüft `src/world/shellReach.test.ts`.
- Blanke Kanten verlaufen über die ganze Fläche: Die Form hat keinen Randstreifen (`rim: 0`, nach `csg`, Umriss ohne Zwischenpunkte). Dann nur die Rundung bemalen, wie `cast` in `assets-src/siegelpresse/parts.ts`: Sie erkennt Kanten an der schrägen Normale und spart die Hälfte der Dreiecke.
- „csg: … ist nicht geschlossen“: Eine Eingabe ist zusammengefasst oder offen. Einzelformen übergeben.
- Schwarze Flecken: Die Fläche steckt in einer anderen. `channel=ao` zeigt es.
- Dunkle Flecken mitten auf Türen und Möbeln mit `panel`: Die Füllung ist hinten offen, die Verdeckung hält Punkte davor für vergraben. Hinten eine Schale schließen, wie `tray` in `assets-src/tuer-zimmer/leaf.ts`.
- Dunkle Flecken um aufgesetzte Teile: Punkte der großen Fläche liegen darunter und sind voll verdeckt. Aufgesetztes in einen eigenen `pivot:` legen (verdeckt andere nicht) oder die Fläche dort nicht teilen.
- Selbst bemalte Geometrie braucht `g.userData.painted = true`, sonst malt `kit.mesh` die Kanten noch einmal darüber. `merge` verliert das Zeichen.
- Über dem Budget: nur ein Hinweis. Sieht das Asset gut aus und stimmt die [Leistung](vertrag/leistung.md), heb das Budget an. Dreiecke ohne sichtbaren Nutzen sparst du mit weniger `segments` und `radial`, `rim: 0` an kleinen Kästen und `kit.ambient({ growth: 0.1 })`. Eine Figur über der Grenze ihrer Rolle ist dagegen ein Fehler (`figure.triangles`): vereinfachen. Eine Fassung genügt, eine [feine mit mehr Dreiecken](vertrag/figur.md#normale-und-feine-fassung) ist freiwillig.
- Das Loch in `extrude({ outline, holes })` ist zugedeckt: Der Randstreifen ist breiter als die Wand. Bei dünnen Wänden `rim: 0`.
- Zeigt ein Raum mehrere Fassungen eines Teils zugleich oder ein Teil von Anfang an, fehlt in `world3d` ein `{ "do": "show", "node": "part:…" }` je Teil. Im Graukasten fällt das nicht auf, denn der braucht es nicht.
- `kit.refine` verdreifacht an langen, schmalen Stücken in jedem Durchgang die Dreiecke. `sliced` (`assets-src/pruefungstisch/scheiben.ts`) schneidet sie quer in Scheiben: 4.600 statt 80.000 am Trittbrett.
- In einem Glas steht ein Trichter von der Lippe zum Boden: Das Profil für `lathe` beginnt auf der Achse und endet an der Lippe. `lathe` schließt es dann quer durch das Gefäß. Innen zurück bis auf die Achse führen, wie `hollow` in `assets-src/laborregal-links/glass.ts`.
- Zwei Flächen auf derselben Ebene flimmern. Immer mindestens 1 mm Abstand.
