# Figuren bauen

Für jeden, der eine Figur baut. Kommt sie fertig als GLB, steht alles in [figuren-import.md](figuren-import.md). Grundlagen des Kits: [assets-bauen.md](assets-bauen.md), Pflichtgelenke und Clips prüft `tools/check/figureRules.ts`. Vorlagen: `assets-src/lio/` (Mantel, Schal, Brille), `assets-src/kolben/` (Glockenrock mit Überrock und Turnüre, Schleife, Puffärmel, Klemmbrett, zwei Stifte), `assets-src/hubert/` (Bauch, Bart, Schlüsselbund, Besen in zwei Fäusten) und `assets-src/testfigur/` (alles in einer Datei). Alle benutzen dasselbe Kit, eine neue Figur ändert daran nichts.

Für Figuren im neuen dunklen Stil, mit Vita und Regina als Vorlage: [figuren-neuer-stil.md](figuren-neuer-stil.md).

## Ablauf

1. **Maße aus dem SVG.** Höhen aus der Vorderansicht, Tiefen aus der Seitenansicht (Blick nach rechts = +Z). Eine Datei `measures.ts` mit Umrechnung wie bei Lio spart viel Kopfrechnen.
2. **Skelett:** `const rig = kit.rig(kit.humanoid(MASSE))`. Alle Pflichtgelenke stehen damit. `_l` ist −X. Mehr Gelenke (z. B. `prop_l`) kommen in `joints` dazu.
3. **Körper** als eine weiche Form: `kit.sdf.body(rig, teile, …)`. Dünnes (Hände, Schuhe, Schalring) je als eigenes `body` mit feinerem Raster.
4. **Stoff, Haare, Kleinteile** mit `kit.cloth`, `kit.strand` und den Formen aus `assets-bauen.md`, danach `rig.attach` oder `rig.sew`.
5. **`rig.build([[geometrie, material], …])`** gibt Skelett und je Material ein Netz zurück.
6. **Clips** mit `kit.clip(rig, …)`.
7. Ansehen, bemängeln, ändern: `npm run sheet -- lio --svg figur/lio:view-front --query "fov=18"`.

**Du denkst immer in der Ruhehaltung:** Arme hängen, alle Gelenke ungedreht, Weltmaße in Metern. Gebunden wird das Netz mit um 48° abgespreizten Armen, damit die Schulter bis 160° hält. Das Umrechnen macht das Kit, auch für Teile am Arm.

## Körper

`{ shape, on, skin, k, cut }` je Teil, von oben nach unten verschmolzen:

| | |
|---|---|
| `shape` | `torso` (waagerechte Querschnitte: Höhe, halbe Breite, Tiefe vorn und hinten, `power` über 2 = kastiger), `limb` (Punkte mit Radius), `egg`, `ball`, `capsule`, `block`. Dazu `squash`, `bump`, `mirror`, `shell` |
| `on` | Knochen, der die Form in die Bindehaltung trägt. Arme und Hände `upperarm_l`, Kopf `head`, alles andere `hips` |
| `skin` | wer sie bewegt: Knochen, Gliedmaße (`arm_l`, `leg_r`, `spine`: Übergänge an den Gelenken von selbst), feste Gewichte oder Funktion |
| `k` | Breite der weichen Kehle zu allem davor. 0,03 Schulter und Hals, 0,005 Saum und Naht |
| `cut` | zieht ab: Ärmelöffnung, flache Sohle |

Fassbauch und Rumpf sind je ein `torso`. Wichtigste Regler von `body`: `cell` (Raster, höchstens halb so groß wie das dünnste Teil), `tolerance` (Abweichung der Kanten, 0,001 ist fein genug), `min`/`max` (Kantenlänge), `scale` (2 = gröber, wo Stoff alles verdeckt), `soften` (weichere Gelenke).

## Stoff

`kit.cloth({ at: (u, v) => punkt, u, v, thick, skin: (u, v) => gewichte, closed })` baut eine Bahn mit Außenseite, Innenseite und Kante. Von außen gesehen läuft `u` nach rechts und `v` nach unten, sonst zeigt sie nach innen. `rig.sew(bahn)` gibt `[außen, innen]`, die Innenseite bekommt `figur-hell`.

- **Schwungketten:** `rig.chain("skirt_0", "hips", punkte)` legt Gelenke `skirt_0_0`, `skirt_0_1`, … an, der letzte Punkt ist die Spitze. Namen: (`coat_`, `skirt_`, `scarf_`). Bewährt: 8 Ketten rundum zu 3 Gelenken. Ein Schlitz liegt zwischen zwei Ketten, und kein Punkt bekommt Gewichte von beiden Seiten.
- Clips lassen die Ketten in Ruhe, sie rechnet die Laufzeit.
- **Glockenrock:** `skirt` in `testfigur`, mit Lagen darüber `kolben/skirt.ts`. Alle Lagen nehmen dieselbe Funktion Winkel, Zeile → Gewichte, dann schneiden sie sich nicht. Knickt die Taille am Gelenk `spine`, bleibt der Rock beim Verbeugen stehen. Rock im Gehen: steif und wenig `air` (Kolben 140 → 70, 0,55), sonst drückt der Fahrtwind ihn durch die Beine. **Mantel mit zwei Bahnen:** `lio/coat.ts`.

`kit.strand(punkte, { width, face, belly, blunt })` ist eine spitz zulaufende Strähne: Haar, Bart, Borsten, Fransen.

## Requisiten

Eigenes Gelenk `prop_l` als Kind von `hand_l` in der Handfläche, Teile mit `rig.attach(form, "prop_l")` daran. Der Clip dreht `prop_l` und setzt die Hand mit `p.hand`. Baut ein Teil in der Ruhehaltung genau dort, wo die Hand es hält. Was Ketten braucht (Schlüsselbund, Besenborsten), hängt mit `rig.chain` an `prop_l` oder `hips`.

- **Lage im Raum:** `kolben/grips.ts` dreht ein Brett in der Hand in jede gewünschte Richtung (`holdBoard`) und setzt die Spitze eines Stifts auf einen Punkt davon (`onBoard`, `palm`).
- **Von einem Ort in die Hand:** `kolben/pencilTrack.ts` rechnet nach dem Clip die Spuren für den Bleistift, der aus dem Haar in die Hand wandert. Er liegt zweimal im Netz und wird in einem Bild getauscht, denn der Kopf dreht sich zur Laufzeit mit dem Blick, die Hand nicht.

**Zweihändig wie Huberts Besen** (`hubert/broom.ts`): Der Clip sagt nur, wo der Besen steht und wie er kippt. `hold` setzt beide Fäuste auf den Stiel und rechnet `prop_l` daraus zurück. So bleiben die Hände genau am Stiel, und die Ruhehaltung darf trotzdem dem SVG folgen. `hubert.test.ts` misst Abstand der Fäuste, Höhe der Borsten und Knick im Handgelenk.

- Der Boden drückt Ketten nach oben: Endet eine Borstenkette 12 mm über dem Boden und reicht die Geometrie bis zu ihm, biegen sich die Borsten von selbst, sobald der Clip den Besen einige Millimeter aufdrückt.
- In Ruhe muss eine Requisite mindestens 5 mm über dem Boden bleiben, sonst misst `check` sie als Sohle.
- Auch ein Bauch kann eine Kette sein: ein Glied nach vorn, hohe `stiff`, Gewichte höchstens 0,8 (`trunkSkin`).
- Beine, die sich fast berühren, sind je ein eigenes `body`, sonst wachsen sie zusammen. Ein enger Ärmelrand ist eine Stoffbahn als Ring, kein `cut`.

## Vita: eigene, vereinfachte Fassung einer GLB

Vita ist ein fertiges Modell, nicht aus dem Baukasten (`assets-src/vita`, Herkunft in `quelle/HERKUNFT.md`).

| Datei | |
|---|---|
| `source.ts` | prüft Summe und Namen der Teile. Gelesen wird mit `assets-src/kit/import/`, das alle importierten Figuren teilen: `read.ts` (ohne Bilder, prüft die Bindung, Grundfarbe mal Vertexfarbe), `occlusion.ts` (Verdeckung), `assemble.ts` (Teile → Netz) |
| `parts.ts` | Tabelle: 31 Teile → 17 Netze, Material, dunkle Fassung, größter Fehler je Teil. **Hier stellt man die Dreiecke ein** |
| `glass.ts` | trennt das Glas des Kolbens vom Fläschchen am Gürtel, damit jedes um seine eigene Mitte bricht |
| `../kit/import/reduce.ts`, `../kit/import/pose.ts` | für jede importierte Figur: `pose.ts` rechnet Haltungen aus den Clips, `reduce.ts` vereinfacht. Punkte werden nur weggelassen, nie verschoben. Neun Haltungen je Teil zählen mit, sonst knicken Finger und Knie |
| `hidden.json` | Dreiecke, die in keiner Haltung zu sehen sind, erzeugt von `tools/vita/hidden.mjs` |
| `measure.ts`, `vita.test.ts` | Abstand, Umriss und Punkte gegen das Original in allen Clips |
| `clips.ts` | alle Clips der Demo: seine eigenen, dazu `klatschen` und ein `reach` mit der freien Hand. **Neue Bewegungen kommen hierhin**. `box-ablegen` steht in `ablegen.ts` und rechnet mit denselben Orten wie die Clips von Schublade und Box (`nachttisch/ablegen.ts`), deshalb greifen die Hände genau zu. `allClips` baut ihn zuletzt, auf den Clips mit dem neuen Griff: Dort trägt die Hand die Box, und der Kolben hängt in der Schlaufe (`belt.ts`) |
| `../kit/import/poseStage.ts` | Werkzeug dafür, für jede gelieferte Figur: Haltung aus einem ihrer Clips laden, Gelenke drehen, Hand und Füße an einen Ort setzen, Finger mischen, aufnehmen |
| `../kit/import/gait.ts` | setzt beim Gang die Füße fest. Nur Oberschenkel, Unterschenkel und Fuß weichen ab, höchstens 11 mm |

- **Dunkel und farbig:** `src/world/figureLook.ts` stellt um, im Spiel über `settings.figures`, sofort und ohne neues Programm. `extras.dark` am Netz nennt das dunkle Material, `""` heißt unsichtbar, `extras.darkGlow` stellt die Stärke, wenn es dunkel leuchtet. Bei `figur-*` wird der Regler `dark` gestellt. Verlangt Dunkel ein anderes Material (Messing, Linse), steht von Anfang an ein zweites, ausgeblendetes Netz `<name>-dunkel` daneben: So übersetzt das Aufwärmen beide. `createFigureLook` gehört deshalb **vor** `stage.prepare`. `part:nur-dunkel` (Lichter in Augen und auf den Wangen) ist nur dunkel zu sehen. Ansehen: `npm run sheet -- vita --cells "vorn vorn;aussehen=dunkel"`.
- **Stufen der Bekanntschaft:** Dunkel (Vorgabe) sieht man eine Figur `fremd`, `angesprochen` oder `bekannt`. Alles daran sind Werte:
  - `world3d/figurenlook/stufen.json`: Aussehen je Stufe, Welle des Wandels, Augenpunkte, Rückwurf je Netz (`tones`). Was jeder Wert tut, steht am Schema in `src/world/nightLook.ts`. Ist der Stoff zu hell, `cap` senken; fehlt Kontrast, `half` und `curve`; ist die Lichtkante zu schwach, `rim` und `rimCap`.
  - `world3d/figuren/<id>.json`, `acquaintance`: Seelenfarbe `soul` (`leuchten-<farbe>` oder `#rrggbb`), Bedingungen `met` und `known` über Flags, `keep` für Leuchtendes, das auch bei Fremden zu sehen ist, `souls` für eine [andere Farbe oder Augen ohne Glanz nach Spielstand](vertrag/figur.md#leuchtfarbe-nach-spielstand). Ohne Bedingungen ist die Figur immer gut bekannt, die Spielfigur sowieso. Das Flag muss fallen, bevor die Figur spricht: Der Wandel läuft nur, solange ihr Gesicht im Bild ist, und wartet sonst. Fällt es, bevor der Raum zu sehen ist, steht die Figur gleich auf der neuen Stufe.
  - `src/world/acquaintance.ts` leitet die Augenpunkte aus `anchor:blick` und der Kopfform ab und legt beim Laden alle Netze an, `src/materials/night.ts` ist der Shader. Alle Stufen sind dasselbe Programm. Lichtkante gibt es nur aus Lampen hinter der Figur (`figures: true` in `lights.json`). Einzelne Netze ändern sie über `userData.figure.edge` (Farbe mal rgb, Schärfe mal w), ohne neues Programm. Ohne den Wert gilt die Stufe.
  - `src/world/figureLight.ts` führt den Schein der Augen im Gesicht mit den Lidern mit, bei Figuren im neuen Stoff: Die Höhe (`scale.y`) von `eye_l` und `eye_r` ist die Lidöffnung. Ein Lidschlag dämpft ihn nur, bei geschlossenen Augen ist er nach 0,4 s weg. Lächelt die Figur mit den Augen, bleiben 30 %. `src/world/blink.ts` dreht die Augenscheibe ein Bild lang um ihre Mitte, bevor sich das Lid senkt. Ohne das bliebe ihr alter Rand als gestrichelter Bogen im Gesicht stehen, weil die Kantenglättung ihn für ruhig hält. Dafür muss die Scheibe rund sein und jeder Punkt ganz an `eye_l` oder `eye_r` hängen, mit [lächelnden Augen](figuren-neuer-stil.md#lächelnde-augen) an diesem und dem Gelenk `smile_l` oder `smile_r` zusammen.
  - Ansehen: `?stufe=fremd` (alle außer der Spielfigur), `?figuren=farbig`. Im Code `settings.set({ figures: "farbig" })`, `actors.fixStage(0)`.
- **Farbe im Dämmerlicht:** Das Licht der Figuren ist für fast schwarze Körper gemacht, auf heller Haut wäre es violett oder grau. `src/materials/figureMaterial.ts` beantwortet es deshalb ruhiger und wärmer, mit einem Mindestlicht für dunkle Räume. Ist Vita nach einer Lichtänderung zu hell oder zu dunkel, sind das die Regler: `FIGURE_GAIN` (hell), `FIGURE_FILL` (dunkle Räume), `FIGURE_LAMP_MAX` (unter starken Lampen), `FIGURE_CALM`, `FIGURE_LAMP_CALM` und `FIGURE_WARM` (Ton). Nicht das Licht des Raums ändern. Dunkel gilt nichts davon.
- **Verdeckung** steht in A und ist gegen das volle Modell gerechnet. In RGB steckt sie schon, farbig also nicht noch einmal anwenden.
- **Eigene Clips aus seinen Haltungen:** `stage.record` beginnt jedes Bild in `idle` und ändert nur, was sich bewegt. Finger und Gesicht kommen aus anderen Clips von ihm (`stage.fingers`, `face`). So schließt ein neuer Clip ohne Sprung an den Stand an, `clips.test.ts` prüft es.
- **Was wir an seinen Clips ändern:** im Gang die Beine (der Fuß rutschte beim Abstoßen 3,9 cm, jetzt 3 mm), im Stand die Lage des Tranks (er stand 8° schräg im Kolben). Alles andere sind seine Spuren, auch das hält `clips.test.ts` fest.

## Clips

```ts
kit.clip(rig, { name: "talk", seconds: 2.4, pose(p, t, phase) {
  p.turn("chest", 3 * kit.wave(phase), 0, 0);              // Grad um X nicken, Y drehen, Z neigen
  p.move("hips", 0, -0.01, 0);
  p.foot("l", { at: p.at("foot_l"), yaw: 14 });            // Fußgelenk bleibt am Ort, Knie folgt
  p.hand("r", { at: [0.1, 1.1, 0.3], turn: [-90, 0, 0] }); // Handfläche am Ort, Ellbogen folgt
  p.turn("jaw", kit.keyed(t, [[0, 0], [0.3, 9], [0.6, 0]]), 0, 0);
} });
```

- Drehsinn: +X nickt nach vorn, schwingt einen hängenden Arm nach hinten und beugt das Knie. Ellbogen beugen und Arm vor sind also negativ. +Z hebt den rechten Arm zur Seite, −Z den linken.
- Füße immer mit `p.foot` setzen, auch im Stand, sonst rutschen sie. Zu weit weg bricht den Bau ab.
- **Bewegt ein Clip ein Gelenk, das die anderen in Ruhe lassen** (`prop_*`), brauchen alle anderen dafür eine Spur in Ruhe (`complete` in `kolben/clips.ts`). Ohne sie bleibt das Teil beim Wechsel ohne Überblendung stehen, wo es war.
- Eine gemeinsame Funktion `stand(p)` für alle Clips außer `walk` macht die Übergänge ruhig (`lio/clips.ts`).
- **Gang:** `kit.walk(p, phase, { seconds, stride, heel, ball, ballHeight, drop, … })` rollt über Ferse und Ballen ab, Hüfte und Schultern drehen gegeneinander. `extras: { stride }` nicht vergessen, dazu `steps: [{ t, foot }]` für Schrittgeräusche. Kolben: kurzer `stride`, `duty` 0,5, viel `yaw`. Hubert: `duty` 0,57, viel `sway` und `roll`, dazu ein Nachsacken in Brust und Kopf nach jedem Tritt. Rutscht der Fuß beim Abrollen, zuerst `toes` verkleinern und `heel` an die Hinterkante der Sohle legen.
- Clips, die es im 2D-Original nicht gibt, stehen mit ihrer Länge unter `clips` in `world3d/figuren/<id>.json`. Ein grünes Ergebnis merkt sich der Schritt lokal und sagt dann „unverändert“, bis sich die Figur oder die Prüfung ändert ([Nur Geändertes neu rechnen](zwischenspeicher.md)).
- Mehrere Augenblicke in einem Bild: `npm run sheet -- lio --cells "links;clip=walk" --times 0,0.09,0.18,0.27 --columns 4 --query "fov=18"`.

## Laufzeit

`src/world/characterRig.ts` spielt Clips, führt Blick und Griff und rechnet die Schwungketten. Angaben je Figur: `world3d/figuren/<id>.json`, Schema `figureSchema` ebenda.

```ts
const rig = createCharacterRig(gltf.scene, gltf.animations, figureSchema.parse(json)); // eine Szene je Figur
rig.play("idle", { fade: 0 });
rig.play("walk");              // Überblendung 0,18 s. `once` für eigene Clips
rig.setSpeed(1.6);             // m/s, Tempo von `walk` folgt `extras.stride`
rig.lookAt(point);             // Welt, ohne Angabe geradeaus
rig.reach(point);              // spielt `reach`, Greifhand zum Punkt, danach der vorige Clip
rig.onStep = (foot) => {};     // Fuß setzt auf (für `footstep`)
scene.position.set(…);         // erst die Figur setzen,
rig.update(dtSeconds);         // dann einmal je Bild
rig.settle();                  // nach Raumwechsel oder Einblenden
```

- Vierter Parameter `{ plant: true }`: Die Figur bewegt sich wirklich, aufgesetzte Füße bleiben in der Welt stehen. Der Betrachter lässt ihn weg, dort läuft sie auf der Stelle.
- `lookAt` und `reach` drehen nur Oberkörper, Kopf und Arm. Den ganzen Körper bis 50° zum Ziel dreht das Spiel nur bei der Spielfigur. Gäste drehen nur den Kopf, ihre Grenze `look.yaw` muss deshalb bis zu einem Sprecher schräg neben ihnen reichen. Vita: 45°/20° in 0,7 s, ruhiger als Lio.
- **Greifhand:** `"reach": "l"` in den Angaben, Vorgabe `r`. Danach richten sich Arm, Ellbogen, Reichweite und Handfläche (`anchor:griff-l`), und was sie nimmt, liegt in dieser Hand (`director/grab.ts`). Der Clip `reach` muss dieselbe Hand vorstrecken. Vita greift mit `l`, in `r` hält sie den Kolben.
- **Rechenzeit:** `update` bestimmt die Weltlagen zu Beginn einmal, auch die der Eltern. Arme (`restPose.ts`) und Stoff (`springs.ts`, Kollisionskörper in `springBars.ts`) lesen danach `matrixWorld` und rechnen sie nicht je Punkt neu. Wer dazwischen ein Gelenk ändert, ruft an ihm `updateWorldMatrix(false, true)` auf. An den Gelenken gilt nur `quaternion`, `rotation` wird nicht nachgeführt. `figureFrame.test.ts` hält Haltung und Aufwand fest.
- `rig.springs.wind` ist Luft in m/s. Im Spiel bleibt er null, weil sich die Figur wirklich bewegt.
- Ortssprünge über 60 cm je Bild erkennt die Kette selbst und schleift nicht nach. Dort und nach `settle` findet sie ihre Lage neben den Kapseln sofort und ohne Schwung.

| `chains[]` | |
|---|---|
| `name` | Anfang der Gelenknamen: `coat`, `skirt`, `scarf`, … |
| `stiff` [oben, Spitze] | Rückkehr zur Form. 90 → 26 schwerer Mantel, höher = steifer |
| `damping`, `air` | Bremse gegen den Körper, gegen die Luft. Mehr `air` = weht im Gehen stärker nach hinten |
| `weight`, `margin` | Anteil der Schwerkraft, Abstand zu den Beinen |
| `bend` | freiwillig, für langes Haar: größter Winkel in Grad, um den ein Glied gegen das davor abbiegt. Ohne Angabe klappt eine lange, weiche Kette um |
| `rings`, `seams` | zusammenhängende Nachbarn, geknöpfte Stellen `[Kette, Kette, Glieder von oben]`. Rock: ein Ring, der mit der ersten Kette endet: `[0, 1, …, 7, 0]` |

`capsules[]` halten den Stoff vom Körper fern: `from`, `to`, `radius`, dazu `offset` und `only: "scarf"`. Kniet eine Figur, braucht die Schleppe eine Kapsel quer über den Fersen (Vita: `foot_l` nach `foot_r`), sonst sinkt sie zwischen die Beine, und die Stiefel stehen hindurch. Eine Kette weicht nur Kapseln aus, nie einer anderen Kette: Liegt eine Schleppe über dem Rock, braucht ihr oberes Glied fast dieselbe `stiff` wie er, sonst sticht er bei schnellen Bewegungen hindurch. Im Betrachter laufen Clips so wie im Spiel, `rig=0` zeigt den nackten Clip, `look=x,y,z` und `reach=x,y,z` setzen Ziele.

## Sitzen

Sitzen ist kein Clip, sondern gerechnet (`src/world/restPose.ts`): `rig.rest({ height: 0.56, desk: { height: 0.79, edge: 0.23 } }, haltung)`, danach `rig.settle()`. Der Knoten der Figur steht unter der Mitte des Sitzes und blickt über die Platte. `rig.rest()` lässt sie wieder stehen. Im Raum ruft das niemand von Hand auf: Dort genügt ein [Ruheplatz](vertrag/ruheplatz.md) in den Daten.

| Datei | |
|---|---|
| `restMeasure.ts` | liest Schenkel, Ärmel, Hände und Stoff einmal aus dem Netz. Eine neue Figur braucht keine Angabe |
| `restPose.ts` | nach dem Clip Becken und Beine, dann der Blick, danach Arme und Hände. Brust, Hals und Kopf behalten den Clip. Trägt eine Hand etwas (`prop_l`, `prop_r`), behält auch sie ihn |
| `seating.ts` | merkt sich den Sitz und ruft die beiden anderen an ihrer Stelle im Bild auf |
| `restCloth.ts` | Ruheform der Ketten an `hips`: vorn über die Schenkel, hinten sitzt sie darauf. Ein Stück nur hinten, etwa eine Schleppe, hängt über die Sitzkante |

- **Haltung** (`Posture`): Neigung, Kopf, Füße und je Hand ein Ort auf der Platte, `wange`, `schoss` oder `clip`. Beispiele: `src/viewer/seat.ts`.
- **Blick:** Im Sitzen dreht der Oberkörper mit, es gelten die Grenzen aus `SEATED_LOOK` statt `look`. `turn` setzt die Figur schräg, die Platte bleibt gerade.
- **Ansehen:** `npm run shot -- --scene viewer --query "scene=figur&figur=<id>&sitz=0.56&platte=0.79" --view vorn,seite,hinten`, dazu `drehung`, `haltung`, `blick` und `reihe` (Kopf von `src/viewer/scenes/figur.ts`).
- **Prüfen:** `node --import ./tools/lib/alias.mjs tools/check/seat.ts [id …]` misst jeden Netzpunkt gegen Sitz, Platte, Fach, Rückwand und Wangen. Mitschüler dürfen höchstens 1 cm hineinragen (`seat.test.ts`).

## Im Spiel

Eine Figur erscheint, sobald `assets-out/<id>.glb` und `world3d/figuren/<id>.json` da sind. Fehlt eins davon, steht dort bei `lio`, `vita`, `kolben` und `hubert` ein Graukasten (Maße in `src/world/figures.ts`), bei jeder anderen Figur bricht das Spiel mit `figure.unknown` ab: Der Startraum startet nicht, in einen späteren Raum kommt man nicht hinein, die Tür wartet ohne Ende. Ob Quelle und Angaben da sind, prüft `npm run check -- room3d` (`room3d.figure-missing`). Eine neue Figur braucht keinen Code. Steht sie in mehreren Räumen, bekommt jede ihr eigenes Skelett, Netz und Material bleiben gemeinsam.

| Datei | Aufgabe |
|---|---|
| `src/world/follow.ts` | Weg und Drehung: Der Kern läuft mit festem Tempo und Knicken, der Körper folgt 18 cm dahinter mit Anlauf, Bogen und Auslauf. Aus dem Stand und bei einer Kehre im Gehen wendet er erst und läuft dann los |
| `src/world/aroundFigures.ts` | Weg der Spielfigur um andere Figuren herum, mindestens 0,75 m von Mitte zu Mitte. Wo es enger ist, geht sie näher vorbei, statt nicht anzukommen. Wer im Gespräch schon näher steht, tritt erst zur Seite |
| `src/app/walkAround.ts` | gibt diesen Weg bei jedem Klick an den Kern: Er sieht nur für diesen einen Befehl einen schmalen Streifen als begehbare Fläche. Wege aus Effekten und Zwischensequenzen bleiben, wie der Inhalt sie vorgibt. `walkAround.test.ts` geht jeden Weg beider Spiele |
| `src/world/feet.ts` | hält aufgesetzte Füße fest. Steht ein Fuß nach dem Halt oder einer Drehung falsch, setzt er mit einem eigenen kleinen Schritt um. Dreht sich der Körper über einem stehenden Fuß weiter, als ein Bein reicht, setzt der andere schneller auf |
| `src/world/hipDrop.ts` | senkt die Hüfte, wenn ein Bein sonst nicht zum Boden reicht, höchstens 5 cm und nie als Sprung. Geht eine Figur schneller als ihr Clip (`stride` durch Länge), macht sie größere Schritte und sinkt stärker. Reicht auch das nicht, hebt der hintere Fuß früher ab |
| `src/world/rigFigure.ts` | wählt den Clip: `walk` nach dem wirklichen Tempo, sonst die Aktivität des Kerns. Jede Animation aus `playAnimation` spielt den gleichnamigen Clip einmal. Statt `idle` und `talk` gilt, was `actors` in `world3d/<raum>/figuren.json` nennt |
| `src/world/actors.ts` | dreht den Körper bis 50° zum Ziel, führt Blick und Griff |

- **Griff:** `hotspots.<id>.grip` in `world3d/<raum>/`, sonst `lookAt`, sonst die Mitte des Klickkörpers. Bei Figuren liegt er auf Brusthöhe. Liegt der Ort zu weit weg, streckt die Figur den Arm in seine Richtung.
- **Blick:** zum Ziel einer Aktion und zum Sprecher, immer auf Augenhöhe. Beim Gehen ruht er.
- **`footstep`** kommt aus `extras.steps` der Clips und aus den eigenen Schritten. Es klingt am Ort der Figur.
- **`footPlanted`** meldet `feet.ts`, sobald eine Sohle nach der Luft mit Ferse und Ballen aufliegt: ihre Mitte in der Welt und ihre Richtung. Es gilt für jede Figur mit Skelett, ohne Angabe im Clip, und kommt nie nach einem Sprung. Daraus macht der [nasse Boden](vertrag/effekte.md#nasser-boden) Abdrücke.
- **Schrittlänge:** Unter vollem Tempo werden die Schritte kürzer. `stride` in `walk` gilt für das volle Tempo aus `character.json` × 0,005 m, bei Lio 1,6 m/s. Weicht ein Clip davon ab, wird er schneller oder langsamer gespielt.
- **`turn`** spielt das Spiel nicht: Er hebt die Füße nach festem Takt, die Drehung dauert aber je nach Winkel verschieden lang. Das Umsetzen macht `feet.ts`.

`npm run e2e:figuren` misst das Rutschen im laufenden Spiel, `src/world/walk.test.ts` dasselbe ohne Browser. Rechenzeit: `node --import ./tools/lib/alias.mjs tools/bench/figures.ts`, drei Lios brauchen rund 0,4 ms je Bild für die Ketten und 0,55 ms insgesamt.

## Prüfen

`npm run check` misst jede Figur mit einer Datei in `world3d/figuren/` und jede gelieferte in `kapitel1/world3d/figuren/` (Schritt `figuren`): Pflichtgelenke, Clips mit der Länge aus `animations.json`, `stride`, Fußgleiten höchstens 1 cm in jedem Clip, Sohle nicht im Boden, Breite in Ruhe höchstens `maxWidth`, Umriss. Clips ohne Vorbild im Original stehen mit ihrer Länge unter `clips` in `world3d/figuren/<id>.json`.

**Rock:** Hat die Figur eine Kette `skirt`, läuft jeder Clip mit Schwungketten durch. Kein Bein darf mehr als 1 cm durch den Rock stehen, kein Arm und keine Requisite mehr als 1 cm hineinragen. Einzeln je Clip: `node --import ./tools/lib/alias.mjs tools/check/skirt.ts kolben walk`.

**Schleppe:** Hat die Figur eine Kette `train`, dürfen Rock und Beine höchstens 4 mm hindurchstehen, in jedem Clip und bei einer Wendung im Stand und im Gehen. Einzeln: `tools/check/train.ts vita jubeln`, sonst wie beim Rock.

**Umriss:** Schnittfläche durch Vereinigung mit den drei Ansichten im SVG, auf gleiche Höhe gebracht, Sohle und Mittelachse fest. `npm run silhouette -- lio --out bild.png` zeigt es: rot fehlt in 3D, blau ist zu viel. Schwellen in `silhouette`: vorn und hinten 0,88, Seite 0,86. Lio erreicht 0,92 / 0,88 / 0,91. Darunter fällt jede dieser Abweichungen in mindestens einer Ansicht auf: 10 % schmaler oder breiter, Kopf 15 % kleiner, Mantel ohne Schwung, Haar ohne Spitzen. 0,95 wäre falsch: Dann müsste die Figur flach wie die Zeichnung werden (Seitenansicht mit zwei versetzten Beinen, Hände als Fäustlinge).
