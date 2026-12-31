# Materialien der Assets

Teil der Anleitung [assets-bauen.md](assets-bauen.md): welche Oberfläche wofür da ist und was die Vertexfarbe bedeutet.

## Materialien

Namen und Grundwerte: `src/materials/names.ts`. Musterwand: `npm run sheet -- materialwand --cells "vorn vorn;light=studio" --columns 1 --query "floor=0&angle=0,3" --size 2000x1060`.

| Kanal | wirkt als |
|---|---|
| R Verdeckung | dunkler, dazu Anlauf und Schmutz in Kehlen |
| G Abnutzung | blankes Metall, helles Holz, abgeplatzter Lack |
| B Schmutz | Anlauf (`messing`), Patina (`kupfer`, ab etwa 0,5), Rost (`nietenstahl`), Öl (`dielen`, ab etwa 0,5 spiegelnd), Belag auf Glas |
| A Tönung | heller oder dunkler |

`stahl-blank` und `nietenstahl` haben ihre Streifen entlang der lokalen X-Achse des Knotens, Rost läuft entlang Y. `leuchten-*` leuchtet je Objekt mit `userData.glow` (0 aus, 1 an, mehr überstrahlt). `leuchten-glut` antwortet Lampen und Sonne kaum: Leuchtendes fängt keinen Schatten, die Sonne spiegelte sich sonst durch Wände hindurch darin. `leuchten-figur` nimmt auch die Farbe vom Netz (`extras.color`, `#rrggbb`), nur für gelieferte Figuren. `userData.tint` geht vor, das setzt nur `world/soulTint.ts`. Zur Laufzeit: `createLibrary({ lights }).apply(gltf.scene)`, eine Bibliothek je Raum.

**Kleines, das man groß ansieht:** Narben im `leder` und Fasern im `papier` haben überall dieselbe Größe in Metern. Auf einem Buch unter „Ansehen“ wirken sie wie Beulen. `finer(kit, name, 3, …)` aus `kit/finer.ts` macht das Muster dreimal so fein, die Maße bleiben. Vorlagen: `geschichtsbuch`, `leihzettel`, `koffer`. Das Relief wird dabei um denselben Faktor flacher. Punkte aus dem Netz sind dann erst nach `matrixWorld` Meter, auch in Tests.

### Blechwand

`nietenstahl-wand` (`src/materials/recipes-wand.ts`) ist für große Wände aus einzelnen Blechen, `nietenstahl` bleibt für Boden und Maschinenteile. Vorlage: `assets-src/maschinenraum-huelle`, `plan.ts` legt jedes Blech von Hand fest, `sheet.ts` baut es, `walls.ts` setzt Niete, Laschen, Winkel und Gurt dazu.

- **UV:** Abstand zum Blechrand in Metern plus Nummer des Blechs, siehe `WALL_PLATE` in `names.ts`. Daraus malt das Material Fuge, helle Kante, Rost am Niet und den Schatten eines Bauteils, das über den Rand greift. Ohne diese UV sieht es falsch aus.
- **Tönung** (−1 bis 1) ist Farbe: −1 Ruß, 0 geschwärzter Stahl, 0,5 helles Ersatzblech, 1 alte Mennige. Nachbarn mindestens 0,2 auseinander, sonst verschwimmen sie in der Standardkamera.
- **Schmutz** bis 0,35 ist Rost am Niet, darüber eine Laufspur. Eine Laufspur beginnt unter Rohr oder Gurt und braucht eigene Punkte im Netz (`columns`).
- **Abnutzung** ist die blanke Blechkante.

### Schärfe prüfen

Große Flächen müssen so fein wirken wie Kleinteile davor. `npm run schaerfe` zeigt je Raum, Material und Asset die Fläche, den Anteil am Bild und wie viele Bildpunkte ein Punkt des feinsten sichtbaren Musters füllt: in der Standardansicht und in der nächsten anderen Kamera, bei 1920 × 1080. Mit `alles` kommen auch Flächen unter 0,3 % des Bilds. Ohne Angabe geht es um die Räume der Demo, mit `-- --spiel hauptspiel` um die des Hauptspiels. Der Prüfschritt liest immer beide.

- **Grenze:** 1,5 Bildpunkte in der Standardansicht, sonst warnt der Prüfschritt `schaerfe`. Kanten sind einen Bildpunkt scharf, ein weicherer Übergang im Muster fällt daneben auf.
- **Messung:** `npm run schaerfe -- messen` zeichnet jedes Material im Browser aus elf Entfernungen und schreibt `tools/schaerfe/muster.json`. Nötig nach jeder Änderung an `src/materials/recipes.ts` oder einer Datei, die es einbindet, der Prüfschritt erinnert daran. Neue Rezeptdateien gehören von selbst dazu, die der Figuren nicht. Gemessen wird, was in dieser Entfernung übrig ist: Feines Relief blendet `sharp` aus, dann zählen die groben Flecken.
- **Nicht dabei:** Glas, Leuchtendes, Wasser, Himmel, Gemaltes ohne Korn (`bild`) und Figuren. `bild-fels` und `wasser-schnee` werden gemessen, ebenso jedes neue Material mit `bild-` oder `wasser-` im Namen. Freigegebenes und glatte Kleinteile (Metalle, Gold, Pappe, Papier) stehen mit Grund in `ACCEPTED` (`tools/schaerfe/rate.ts`) und erscheinen nur als Hinweis. Große Flächen gehören nicht hinein.
- **Echte Bildtexturen** in einer GLB zählen von selbst mit, dort gilt die Größe eines Texels auf der Fläche. Gibt es gebackenes Licht, nennt das Werkzeug auch dessen Auflösung.
- **Grenzen der Messung:** Verdeckte Flächen zählen als sichtbar. Die Fläche ist sauber und wenig abgenutzt. Bei Mustern mit Fugen zählt die Platte, nicht die Fuge.

### Materialien der Säle

Rezepte in `src/materials/recipes-halls.ts`. Proben an echten Formen: `npm run sheet -- materialproben --cells "vorn@part:samt"`. In dieser Tabelle liest das Rezept die Tönung (A, `paint({ tone })`, −1 bis 1) als **Farbe**, nicht als Helligkeit.

| Name | Tönung −1 / 0 / 1 | Abnutzung (G) | Schmutz (B) | Hinweis |
|---|---|---|---|---|
| `stein` | fast schwarz / dunkles Weinrot / Ziegelrot | hell bestoßene Kanten | **Kalkrand**, ab etwa 0,4 deckend | Adern, Korn und Poren von selbst. Kanneluren, Falten und Fugen gehören in die Form |
| `putz` | etwas dunkler / Ziegelrosa / etwas heller. **Eine Farbe je Wand:** Den Verlauf von Gold nach Violett macht das Licht, die Tönung deutet ihn höchstens an | helle Schabstellen | dunkler Sockel, Rußfahnen | Flecken und Ausbesserungen: `paint(refine(g, 0.3), { tone: 0.3, where: … })`. Sandkorn und Kellenzüge von selbst, scharf von der Nahaufnahme bis zur Standardansicht. Für alle großen Wände |
| `fliese` | fast schwarz / `#5e353a` / Sandgelb | stumpf gelaufen | Schmutz | UV in Metern, waagerecht x und z. Kantenlänge in `mesh.userData.tile` (Vorgabe 0,4): ab 10 cm Schachbrett, darunter Mosaik. Ringe: Drehkörper mit eigener UV je Ring, siehe `mosaic` in `materialproben` |
| `samt` | fast schwarz / Weinrot (Galerie) / Vorhangrot (Bühne) | abgewetzter Flor, stumpf und heller | Staub | Heller Saum, wo die Fläche wegkippt: braucht runde Falten, an ebenen Flächen sieht man nichts davon. Strich des Flors läuft entlang Y |
| `gold` | dunkler / – / heller (nur Helligkeit) | roter Grund unter dem Blattgold | dunkle Kehlen | Rahmen, Fransen, Medaillons. `messing` läuft an und wird an Kanten blank, `gold` bleibt gelb und wird an Kanten rot. Abnutzung über 0,8 frisst kleine Teile ganz auf |
| `pappe` | fast schwarz / Ziegelrot / Himmelsgelb, dazwischen −0,6 Violett, −0,3 Braun, 0,5 Sandgelb | Farbe ab, rohe Pappe | dunkel | **Bemalt ist, was im Asset nach +Z zeigt**, nach −Z rohe Pappe, an den Kanten die Wellen (Lagen von 7 mm, `depth` 0,007 oder 0,014). Pappen also nicht um 180° drehen. `bevel` höchstens 1 mm |
| `wasser` | ohne Wirkung | – | **Schaum**, etwa am Aufschlag und am Rand | Durchsichtig ohne Brechung. Läuft von selbst entlang −Y: Bögen als flaches `tube`. Tempo in `mesh.userData.flow` (Vorgabe 1,1, stehendes Becken 0,16). Höchstens drei Flächen hintereinander |
| `himmel` | Horizont / Mitte / Zenit: Verlauf immer malen, erst alles `tone: -1`, dann `tone: 1` mit `where` nach Höhe | – | – | Unbeleuchtet, von selbst Schleierwolken, nachts Sterne. `mesh.userData.night`: 0 Abend (Vorgabe), 1 Nacht, dazwischen blendet es. `userData.glow` ist die Helligkeit |

### Schlamm

Ein eigenes Material braucht er nicht (Vorlage: `assets-src/kellerraum-becken`). `muddy` in `mud.ts` malt `stahl-blank` dunkelgrau und mit etwas Schmutz, der Glanz macht ihn nass. Er leuchtet nicht, ein Test prüft das.

- **Ränder:** `layer` in `block.ts` legt ihn als dünne Schicht auf eine Fläche. Außerhalb taucht sie steil ein, deshalb bekommt der Rand keine Stufen.
- **Pegel:** Er sinkt über ineinanderliegende `pivot:`, jedes um eine Stufe. So bewegt ein Signal je Stufe genau ein Gelenk.
- **Kalkränder** und andere feine waagerechte Linien brauchen waagerechte Reihen im Netz. Laufen die Reihen schräg, zerfällt die Linie in Striche.

### Kalk

Alle Töne gekalkter Räume stehen in `KALK` in `assets-src/kit/kalk.ts` und nirgends sonst. Wer sie ändert, baut die Modelle neu und backt danach alle Räume, die sie benutzen.

- `cladding` baut eine Wand als gleichmäßiges Netz mit Feldern von 25 cm. Nur wo Kalk abgeplatzt ist (`flakes`), wird das Netz fein, dahinter liegen Ziegel. Ein `plaster` mit Löchern über eine ganze Wand ergibt lange, dünne Dreiecke und fast dreimal so viele.
- `limewash` bemalt sie: wolkig, in den Ecken dunkel, unten nass. `fresh` nimmt eine Stelle aus, die glatt und hell bleiben soll.
- Pfeiler aus `stein` bekommen höchstens 0,1 `dirt`. Darüber wird der Kalkrand auf den kleinen Quadern zu einem Tupfenmuster.
- **Kalkfahnen** sind ein eigenes Modell aus flachen Läufern (`kellerraum-kalk`), denn das Netz der Wand ist dafür zu grob. Es ruft `uneven` mit Länge und Saat der Wand auf und folgt so ihren Beulen.

### Flecken im Belag auf großem Glas

Ein Fleck von wenigen Zentimetern braucht dichte Ecken, die ganze Glaswand nicht (Vorlage: `assets-src/kellerraum-zylinder`). `blot` in `film.ts` legt ihn als eigenes feines Netz knapp hinter die Wand, nur so weit, wie er reicht.

- **Zwei Lagen:** Eine Lage Belag deckt höchstens rund ein Viertel. Soll der Fleck auf Abstand zu sehen sein, liegt dahinter eine zweite.
- **Gemalt wird nach der Lage der Ecke,** nicht nach ihrer Nummer: Beim Glätten der Kanten entstehen neue Ecken.

### `bild`: gemalte Farbe ohne Raumlicht

**Bei `bild` bedeutet `COLOR_0` etwas anderes als überall sonst:** RGB ist die sichtbare Farbe selbst, als sRGB-Bytes wie in `#e0a84f`, und A der Anteil der Umgebungsverdeckung (1 ganz, 0 gar nicht). Verdeckung, Abnutzung, Schmutz und Tönung gibt es dort nicht.

- Malen nur mit `kit.paintColor(g, "#e0a84f", { occlusion: 0, where })`, nie mit `paint`, `paintWear` oder `paintAO`. Ohne Farbe bricht der Bau ab. Der Export rechnet hier keine Verdeckung hinein.
- Kein Licht, kein Schatten auf dem Material und keiner davon, kein Rauschen. Jede Fläche zeigt unabhängig von ihrer Neigung denselben Ton. Gemischt wird linear.
- Für die Bildkette steht A im Ziel `occlusion` (`material.mrtNode`). Wer es auswertet, legt in `pipeline.ts` das Ziel mit Vorgabe 1 an. Bis dahin wirkt die Umgebungsverdeckung auf `bild` wie auf alles.
- Helligkeit für den ganzen Raum: `library.params("bild").brightness.value`, bei 1 kommt genau die gemalte Farbe heraus. Danach folgen Belichtung, Vignette und Farbabbildung (`toneMap.ts`). Bis 0,62 linear, etwa `#cfcfcf`, bleibt der Ton dabei gleich. `himmel` hat denselben Regler.

### `bild-fels`: gemalter Fels mit Korn

Für Fels, der das Bild füllt und kein Raumlicht annehmen darf (Vorlage: `assets-src/platz-stein`). RGB ist die sichtbare Farbe wie bei `bild`. **A ist die Rauheit der Stelle,** 0 glatte Bruchfläche, 1 rauer Abschlag.

- Licht, Schatten und große Flecken malst du in die Ecken, das feine Korn kommt aus dem Material. Male kein feines Rauschen: Auf großen Dreiecken wird es zu Schlieren.
- Eine Farbe soll an einer Bruchkante springen? Gib jeder Fläche eigene Ecken.
- Malen mit `kit.paintColor(g, "#262d3c", { rough: 0.8, where })`. `rough` schreibt A, `occlusion` gehört zu `bild`. Beides zusammen ist ein Fehler, ohne Angabe ist A 1, also überall rau.
- Das Relief tut so, als käme das Licht von links oben, **in den Achsen des Modells**. Male die großen Flächen passend, und drehe das Modell nicht: Sein Relief wäre falsch herum beleuchtet.
- Das Korn ist rund 5 cm groß und blendet aus, sobald es kleiner als ein Bildpunkt wird. Gemacht ist es für 30 bis 45 m Abstand. Ab rund 12 m ist es brauchbar (`assets-src/platz-mulde`), näher sieht man, dass Licht und Tiefe fehlen. Auf Splitt von wenigen Zentimetern ist für das Korn kein Platz, dort zählt nur die gemalte Farbe.
- Die Umgebungsverdeckung der Bildkette lässt sich hier nicht über A regeln, siehe [Vertrag](vertrag/material.md#gemalter-fels).
- Korn und Flecken bewegen sich nicht. Schatten, Messpunkte und Backen gelten wie bei `bild`.

### `glas-splitter`: Edelstein, in den man hineinsieht

Nur für Splitter des Meteors, Regeln für das Netz im [Vertrag](vertrag/material.md#splitter). Vorlage: `assets-src/splitter`, `schliff.ts` baut den Körper aus einer Liste von Ebenen und bricht seine Kanten unregelmäßig.

- **Rechnung** (`src/materials/shard.ts`): Der Blick wird an der Oberfläche gebrochen und läuft über höchstens `BOUNCES` = 4 Spiegelungen an den Ebenen entlang, die `facets.ts` aus dem Netz liest. Texturen aus dem Rauschen geben Wolken, sonst ist alles gerechnet.
- **Regler oben in der Datei:** `IOR` Brechzahl, `DIM` Dämpfung je Farbe (macht die Tiefe grün), `INNER` die drei Kristalle im Inneren mit Leuchten, Flächen und Kanten, `VEILS` zwei Ebenen mit verheilten Rissen, `CELL` die Länge der haarfeinen Sprünge darin. Die Sprünge sind gerade Strecken mit Knicken. Höhenlinien aus dem Rauschen sahen aus wie eine Landkarte. `heart` ist das ruhige Leuchten von innen: eine lange weiche Flamme entlang der Achse, gerechnet aus dem Abstand des Blicks zu ihr, steht sie in jeder Spiegelung wieder. `outside` färbt die Ränder der hellen Felder erst grün, dann eisig, wie ein Prisma.
- **Nichts im Inneren ist feiner als ein gerechneter Bildpunkt.** Oberflächen dürfen feiner sein (`fineness` in `filter.ts`), denn der Kantenfilter setzt sie aus mehreren Bildern zusammen. Was man im Kristall sieht, wandert aber anders als seine Oberfläche, der Filter findet es im vorigen Bild nicht wieder. Zu feine Bläschen wurden so in Bewegung zu einem Labyrinth. Deshalb teilt `inside` die Größe des Bildpunkts durch `fineness`, `cloud` wählt danach die Stufe des Rauschens, und mit jeder Spiegelung wird sie gröber.
- **Nichts bewegt sich von selbst.** Funkeln entsteht nur, wenn sich Kamera oder Splitter drehen. Er soll fremd wirken, nicht lebendig.
- **Ein Programm** und nur, wenn ein Asset das Material nennt.

### `figur-*`: farbige Figur

`figur-gesicht`, `-haut`, `-haar`, `-stoff`, `-leder`, `-schleier`, `-glanz` (`src/materials/recipes-figur.ts`) sind nur für Vita. `COLOR_0` wie bei `bild`: RGB ist die Farbe in sRGB, A die Umgebungsverdeckung, aber beleuchtet. `library.params(name).dark.value` blendet von farbig (0) auf dunkel (1), dann sieht die Fläche aus wie `figur` oder `figur-hell`, je nachdem, was `mesh.userData.dark` nennt. Der Export rechnet hier keine Verdeckung hinein. Gesicht und Glanz fangen keinen Schlagschatten.

Narben, Gewebe und Strähnen folgen der **UV in Metern**: Leder in Feldern von rund 4 mm, Leinwandbindung mit 1,9 mm je Faden, Haarsträhnen längs U. Beide Aussehen teilen sich einen Griff ins Rauschen. Wie die Figur auf das Raumlicht antwortet, steht in `figureMaterial.ts` (Regler in [figuren-bauen.md](figuren-bauen.md#vita-eigene-vereinfachte-fassung-einer-glb)).

**Werte in `mesh.userData`** (`tile`, `flow`, `night`, `glow`) setzt das Asset nach `kit.mesh`, sie landen als `extras` in der GLB. Im Spiel darf man sie jederzeit ändern, ein eigenes Material braucht es dafür nicht. Teile mit verschiedenen Werten fasst der Export nicht zusammen.

## Rauschen im Speicher

Alle Muster lesen zwei 3D-Texturen aus `src/materials/noise.ts` (64³): Flecken und Relief. Teuer ist dabei das Nachladen aus dem Speicher, nicht die Rechnung. Jeder Bildpunkt liest eine andere Stelle.

- **Das Relief liegt blockkomprimiert** (BC5, `noisePacked.ts`), wenn die Grafikeinheit `texture-compression-bc-sliced-3d` kann. BC5 braucht je Griff ein Viertel des Speichers, fasst aber nur zwei Kanäle. Deshalb liegen zwei Kacheln nebeneinander in einer Textur, und aus einem Griff werden zwei. Gepackt wird beim Start.
- **Relief immer über `readNoise` lesen**, nie mit `texture3D`. Welcher Weg gilt, entscheidet sich beim Bauen des Programms. In WebGL2 und ohne das Merkmal bleibt es bei RGBA8 und einem Griff.
- **Nur zum Lesen angelegt:** three legt jede Textur auch als Ziel zum Zeichnen an, und so liegen 3D-Texturen ungünstiger im Speicher. `noiseLevels.ts` ersetzt sie in WebGPU deshalb vor dem ersten Bild durch eigene. Das Bild ist dasselbe.
- **Was nicht lohnte:** BC7 mit einem Griff ist noch etwas schneller, der Fehler im Relief aber fünfmal so groß, das Korn wird flacher. Die Flecken in BC5 bringen nichts dazu. Zwei Kanäle je Kachel ohne Kompression sind langsamer als vier. Ganze Verkleinerungsstufen statt gemischter sparen dazu nur wenig, und der Übergang müsste gestreut werden, das kann flimmern.
