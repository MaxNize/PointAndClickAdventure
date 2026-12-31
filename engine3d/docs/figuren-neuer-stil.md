# Figuren im neuen Stil

Vita (`assets-src/vita/`) und Regina (`assets-src/regina-aurum-zimmerpartnerin/`) sind die Vorlagen. **Regina ist das Muster für jede gelieferte Figur**, Vita der Maßstab für den Stil. Grundlagen zu Skelett, Clips und Import: [figuren-bauen.md](figuren-bauen.md) und [figuren-import.md](figuren-import.md).

## Grundidee

- **Skelett, Maße, Clips und Entwurf bleiben die der Lieferung.** Neue Teile entstehen in Code auf demselben Skelett. `quelle/` ändert niemand.
- **Der Stil hängt an der Figur.** Nennt ein Netz eine Stofffamilie (`extras.stoff`), trägt die ganze Figur den neuen Stoff. Figuren ohne diese Angabe behalten ihr bisheriges Material.
- **Dunkle Figur, echtes Licht.** Der Stoff rechnet mit Stärke, Richtung und Farbe des Raumlichts. Was Haut, Haar, Tuch und Leder unterscheidet, steht als Zahlen in `world3d/figurenlook/stoffe.json`.
- **Farbe nur als Hauch.** Die Flächen bleiben dunkel, der Farbton sitzt in Glanz, Flaum und Kante: Kupfer in Vitas Haar, Marineblau in Reginas Umhang.
- **Seelenfarben behalten ihren Ton** (`src/materials/soul.ts`), wenn die Figur eine eigene Farbe `#rrggbb` hat.

## Reihenfolge der Arbeit

1. **Ansehen.** Alte Figur, Vita und Regina im selben Raum. Schwächen nach Gewicht aufschreiben, dazu, was bleiben muss.
2. **Gerüst.** `index.ts` und `density.ts` nach Reginas Muster, zuerst mit den Teilen der Lieferung. Grenze der Dreiecke und ihr Test gehören dazu.
3. **Stofffamilien** wählen und im Spiellicht abstimmen, in mindestens zwei Räumen, nah und halbnah. Erst dunkel genug, dann Flaum und Kante, bis man Falten auch von hinten liest.
4. **Umriss:** Haar, Oberteil, Rock oder Hose, Beine, Schuhe.
5. **Hände**, falls nötig der Griff um einen Gegenstand.
6. **Falten, Nähte, Säume**, zuletzt feine Struktur.
7. **Kürzen:** Dreiecke je Teil verteilen, vorher und nachher vergleichen.
8. **Bewegung:** alle Clips als Bildfolge. Haar und Stoff dürfen nicht in den Körper tauchen (`npm run check -- figuren`).

## Regina Schritt für Schritt

| Datei | Inhalt | bei der nächsten Figur |
|---|---|---|
| `index.ts` | liest die Lieferung, ordnet Teile zu Netzen, gibt jedem Netz seine Stofffamilie, bindet alles ans Skelett | Ersetzen: `ID`, `SOUL`, `NETS`, `GLOWS`, `size`, die Familie des Gesichtsnetzes, die Liste `hemd`, `mieder`, `haut` (Teile, die eine neue UV brauchen). Weglassen: `withLamp` (ihr eigener Clip) und ohne Umhang `withWrap`. Die Reihenfolge bleibt: `withSmile`, bei [langem Haar](#langes-haar) `withHairChains`, `freshParts`, dann `clips = smileClips(source.clips, source, SMILES)`, dann `bindFigure`. `SMILES` nennt ihre Clips mit [lächelnden Augen](#lächelnde-augen) |
| `parts.ts` | sammelt alle Teile: `REPLACED` nennt die ersetzten Teile der Lieferung, `freshParts` baut die neuen | neu |
| `density.ts` | `PLAN`: Rolle, Dreiecke je Teil, Haltungen, Sonderfälle | neue Zahlen |
| `sculpt.ts` | Relief auf gelieferten Teilen: Ärmel, Mieder, Hände, Gesicht | Falten neu setzen |
| `hair.ts`, `locks.ts` | wie eine Strähne fällt, welche es gibt und an welchen Ketten sie hängen (`CHAINS`) | Gerüst übernehmen, Frisur neu |
| `braid.ts`, `cape.ts`, `skirt.ts`, `legs.ts` | Kranz und Schmuck, Umhang mit Borte, Kellerfalten, Strümpfe und Knopfstiefel | als Beispiel |
| `capeMotion.ts` | sagt nur, was ihr Umhang ist: Fläche, Winkel der sechs Bahnen, ab welcher Höhe er mitgeht, was darunter steckt. Die Rechnung steht im Baustein `wrap.ts`, siehe [Umhang](#umhang) | Nur für Figuren mit Umhang: Fläche und Zahlen anpassen |
| `density.test.ts` | hält die Grenze fest | Zahlen anpassen |

`rock.ts`, `griff.ts` und `loeschen.ts` gehören zu Reginas eigener Bewegung und nicht zum Stil. Vita kommt aus einer eigenen Vorlage ohne Lieferordner. Bei ihr steht der Ablauf in `shape.ts`, die Dichte in `detail.ts` und der Griff um den Kolben in `flask.ts` und `regrip.ts`.

Ein Netz in `NETS`:

```ts
{ name: "tuch", material: "figur-stoff", dark: "figur", parts: ["cape", "mieder", "rock", "rockfutter"], stoff: "tuch-blau" }
```

**Nebenfigur mit kurzem Haar und Cape:** Fabula (`assets-src/fabula-membrana-bibliothekarin/`) kommt mit 75.000 Dreiecken aus. Ihr Kleid war in der Lieferung ein Teil, `dressParts` in `sculpt.ts` trennt es in Rock, Oberteil und Ärmel, denn der Umhang braucht die Ärmel für sich. Ihr Haar hängt ganz am Kopf und braucht keine Ketten. Neue Teile sind oft dicker als im Entwurf, bei ihr die Buchseiten: `withReadingHand` in `lesehand.ts` hebt den Unterarm, bis die Finger aufliegen.
**Hand, die am Körper anliegt:** Dominaes linke Hand (`assets-src/dominae-feroces-klassenclown/`) liegt an der Hüfte. Seine Jacke ist weiter als im Entwurf, Daumen und kleiner Finger steckten deshalb bis zu 24 mm im Stoff, zu sehen erst von hinten. `withHipHand` in `huefthand.ts` rechnet die Drehung von Unterarm und Fingern einmal in der Ruhe und lässt sie auslaufen, je weiter die Hand weg ist. So passt sie in jedem Clip und jeder Überblendung. Nach einem Tausch gehören auch Nahaufnahmen in `szenen.json` geprüft: Die Hände der neuen Figur sind woanders als die des Platzhalters. **Gehobener Arm:** Hebt sich ein Arm über die Waagerechte, fällt der Ärmel an der Schulter zu einem Keil zusammen, am deutlichsten in `winken`. `withShoulder` in `shoulder.ts` (`assets-src/iuvare-sal-professor-alchemie/`) ergänzt am Oberarm zwei Gelenke: Eines hebt sich nur halb so weit wie der Arm, eines nimmt den größten Teil seiner Drehung um sich selbst zurück. Der Arm bewegt sich wie zuvor. Sieh dir jede Bewegung mit gehobenem Arm nah von vorn und hinten an. **Dunkler Fleck am Ärmel:** Die Verdeckung wird in der Bindehaltung gerechnet. Zeigt eine Seite, die dort am Körper liegt, in der Bewegung nach außen, bleibt sie schwarz. `pocketlight.ts` im selben Ordner nimmt die Verdeckung aus der Haltung im Stand.

## Gemeinsame Bausteine

Alle unter `assets-src/kit/figur/`. Maße in Metern, gebaut wird in der Bindehaltung.

| Datei | Wofür |
|---|---|
| `mesh.ts` | `Net`: Flächen aus einer Formel (`grid`), Stoff mit Dicke und runder Kante (`cloth`), Schnüre und Säume (`tube`) |
| `shape.ts` | Übergänge, Kurven durch Stützstellen, Profile für Falten (`fold`, `ridge`) |
| `relief.ts` | `split` teilt ein geliefertes Teil feiner, `carve` drückt Falten und Nähte hinein |
| `seams.ts` | einzelne Stiche (`seamsOn`), Abrieb an vorstehenden Kanten (`wearOf`) |
| `strands.ts` | `strand`: eine Haarsträhne mit UV, Faserrichtung und Kennzahl |
| `hairFall.ts` | [langes Haar](#langes-haar): Ketten rund um den Kopf und weiche Gewichte |
| `hand.ts`, `field.ts` | Hände aus weichen Kapseln auf den Gelenken der Figur |
| `grip.ts` | sucht die Fingerhaltung um einen Gegenstand |
| `weights.ts` | Gewichte von den nächsten Punkten der Lieferung oder aus einer Formel |
| `data.ts` | zweite UV und Tangente ins Netz (`addData`), sauberes Glas (`clearGlass`) |
| `limits.ts` | Rollen und feste Grenzen der Dreiecke |
| `density.ts` | kürzt je Teil (`thinned`), bricht über der Grenze ab (`counted`) |
| `tint.ts` | gemalte Farbe eines Teils: zählt beim Kürzen mit (`tintOf`), danach wird nachgemessen (`strayed`) |
| `smile.ts` | [lächelnde Augen](#lächelnde-augen): Bogen und seine Spuren |
| `wrap.ts` | [Umhang](#umhang) über bewegten Armen: Gewichte (`wrapSkin`) und Spuren für jeden Clip (`withWrap`) |
| `drape.ts`, `limbs.ts`, `touch.ts`, `follow.ts` | darunter: Ruhelage des Tuchs, Arme und Rumpf als Hindernis, Berührung mit dem Ärmel, beste Folge durch einen Clip |
| `pierce.ts` | misst für Tests, ob ein Ärmel (`createPierce`) oder langes Haar (`createStrandPierce`) durch das Tuch geht |
| `random.ts` | fester Zufall und Rauschen: dieselbe Quelle ergibt dieselbe Figur |

Bausteine nur ergänzen. Nach jeder Änderung Vita und Regina neu bauen und vergleichen.

**Mit eigenem `index.ts` ist die Figur ein eigenes Asset.** `npm run figur` bricht dann mit `figure.own-asset` ab und überschreibt nichts, gebaut wird mit `npm run assets -- <id>`. Meldet die Prüfung `figure.import-stale`, trägst du den Sollwert aus der Meldung selbst in `inhalt/` oder in ihre Angaben ein, denn der dort genannte Befehl läuft für sie nicht mehr. Kommt sie im Prolog vor, sind das `world3d/figuren/<id>.json` und danach `npm run spiel:figuren -- hauptspiel <id>`. Gibt es sie [nur in Kapitel 1](vertrag/schicht.md#figuren-nur-für-das-kapitel), sind es `kapitel1/world3d/figuren/<id>.json` und `npm run spiel:figuren -- kapitel1 <id>`.

## Stofffamilien

In `stoffe.json` stehen unter `fabrics` die Familien und unter `uses` die Zuordnung für Netze ohne eigene Angabe. `extras.stoff` geht vor. Eine unbekannte Familie bricht beim Laden mit `fabric.unknown` ab. Für einen neuen Stoff eine eigene Familie anlegen, nie die einer anderen Figur ändern.

Alte und neue Figuren teilen sich je Material ein Programm, der Shader rechnet nur den passenden Zweig (`WEARS` in `src/materials/fabrics.ts`). Fehlen einer alten Figur zweite UV oder Tangente, ergänzt sie das Laden mit neutralem Wert (`evenOut`).

| Regler | Wirkung |
|---|---|
| `color` | Grundton. Ein Test hält ihn dunkel, außer bei Metall |
| `fuzz`, `rim`, `rimSharp` | Flaum im Streiflicht, Lichtkante und ihre Schärfe: machen Falten im Dunkeln lesbar |
| `gloss`, `rough` | Stärke und Breite des Glanzes, im Haar das Band quer zur Strähne |
| `soft`, `through` | weicher Schatten, durchscheinender Rand |
| `bright` | hebt den hellsten Ton. Zu niedrig, und Silber wird Grau |
| `sheen` | Hauch Farbe in Flaum, Kante und Glanzband, gleich hell wie Weiß |
| `calm` | wie wenig das Raumlicht färbt |
| `wear` | an Leder Abrieb, im Haar dunkler Grund mit klaren, je Strähne versetzten Bändern. Haar ab 0,2 wird außerdem dicht an einer Lampe warm statt weiß und behält im fast dunklen Raum helle Bänder (`DAZZLE`, `WARMS`, `DUSK` in `src/materials/fabricLight.ts`) |
| `soul`, `wide` | Schein der Augen auf diesem Stoff: Stärke und Reichweite. `wide` 0 ist eng um das Auge |

**`calm` ab 0,5 nur für das eine Material, das die Figur ausmacht** (bei Regina Silber: Haar, Borte und Seide 0,5, der kleine Schmuck 0,8), die Haut höchstens 0,4, alles andere 0 bis 0,3. Auf großen Flächen wie dem Haar ist mehr als 0,5 zu viel: Mit 0,85 blieb es im warmen Gegenlicht kalt und wirkte blau. Mit hohen Werten auf allen Stoffen bringt die Figur ihr eigenes Licht mit und gehört nicht mehr in den Raum.

Im Browser ohne Neuladen stellen (nur Entwicklungsserver): `__stoffe.look` ändern, dann `__stoffe.set(__stoffe.look)`.

## Lächelnde Augen

Bleiben die Augen in einem Clip, in dem die Figur lächelt, länger als 0,4 s zu (Winken, Jubeln, Klatschen), zieht sich die leuchtende Scheibe zu einem schmalen Bogen in der Seelenfarbe zusammen und geht danach ebenso wieder auf. Ein Lidschlag bleibt ein Lidschlag, und in allen anderen Clips (Lampe löschen, Schlaf, Weinen) sind die Augen einfach zu. Fremde und die farbige Fassung zeigen nichts davon.

So bekommt es die nächste Figur (`assets-src/kit/figur/smile.ts`), in dieser Reihenfolge:

1. `const source = withSmile(plan.source)` ganz am Anfang. Das formt das Teil `augenlicht` neu und ergänzt zwei Gelenke, `smile_l` und `smile_r`. Heißt das Teil anders, seinen Namen als zweite Angabe nennen.
2. `smileClips(clips, source, SMILES)` ganz am Ende über alle fertigen Clips, vor `bindFigure`. Die eigenen Bewegungen (`withWrap`) kommen vorher, ohne sie ist `clips` gleich `source.clips`. `SMILES` nennt von Hand die Clips, in denen sie lächelt, bei Regina `winken` und `jubeln`. Den Zeitpunkt im Clip liest der Bau aus den Lidspuren der Lieferung. Gibt es einen genannten Clip nicht oder sind die Augen darin nie lange zu, bricht der Bau mit `figure.override-unused` ab.
3. `npm run check -- figuren` prüft, ob beide Gelenke da sind und jeder Clip sie bewegt (`figure.smile-tracks`). Sonst bliebe das Auge dort offen, und die Figur blinzelte nie.

- **Dieselbe Fläche, kein zweites Netz:** kein neues Material, nicht mehr Dreiecke. Die Breite, Höhe und Dicke stehen in `ARC`, das Tempo in `IN` und `OUT`.
- **Zwei Gelenke mehr** zählen zur Obergrenze der Figur ([Vertrag](vertrag/figur.md#skelett)). Bei Vita sind es jetzt 89 von 90.
- **Im Spiel** stellt `src/world/blink.ts` das Auge nach dem neuen Gelenk. Ein fremder Betrachter der GLB zeigt den Bogen deshalb schmaler.
- Der Schein im Gesicht sinkt dabei auf 30 % (`SMILE_LIGHT`).

## Langes Haar

Haar, das bis auf die Schultern oder tiefer fällt, soll beim Bücken im Bogen über die Schulter gleiten und beim Gehen weich schwingen. Mit wenigen steifen Gliedern bricht es dagegen wie gefaltetes Papier um. So macht es Regina (`assets-src/kit/figur/hairFall.ts`):

1. **Ketten festlegen** (`CHAINS` in `hair.ts`): sechs rund um den Hinterkopf mit je fünf Gliedern, dazu je Seite eine mit vier für die Strähnen vor der Brust (`alone`). Die Punkte liegen auf der Haarfläche, ein Glied ist 6 bis 7 cm lang.
2. `withHairChains(source, CHAINS)` vor `freshParts` aufrufen. Es rückt die Gelenke `hair_*` der Lieferung an ihren Platz und ergänzt fehlende. Regina hat damit 136 von 140 Gelenken.
3. **Gewichte** aus `hairSkin(CHAINS, bone)`: Jede Strähne wechselt über ein ganzes Glied hinweg vom einen Gelenk zum nächsten, so wird aus der Kette eine glatte Kurve. `early` verschiebt das je Strähne um ein, zwei Zentimeter, damit nicht alle auf derselben Höhe biegen. **Nie ein Stück einer Strähne an die Brust hängen:** Oben und unten schwingt sie, dazwischen steht sie, und genau das gibt den Zickzack.
4. **Schwung** in `world3d/figuren/<id>.json`, Kette `hair`: weich (`stiff` 60 und 30), schwer (`weight` 0,9), `bend` 24 und ein Ring um den Hinterkopf (`rings`), damit die Mähne zusammenbleibt. Kapseln für Rücken, Schultern, Oberarme und Kopf mit `"only": "hair"`. In der Ruheform darf keine Kette in einer Kapsel stecken.
5. **Über einem Umhang** brauchen die Ketten Kapseln, die mit dem Tuch gehen: quer von einer Bahn zur nächsten (`umhang_1_0` nach `umhang_2_0`), mit `offset` knapp unter die Fläche gerückt, links gespiegelt. Hängt der Arm, liegen sie unter dem Tuch und stören nicht. Hebt er sich, gleitet das Haar hinter den Arm, statt hindurchzufallen. Regina hat drei je Seite. `createStrandPierce` (`pierce.ts`) zählt die Strähnen, die durch das Tuch gehen.
6. **Kürzen:** In `density.ts` brauchen mehrere Haltungen `swing` (Regina ±20 und ±24). Sonst sieht das Kürzen nur gerades Haar und lässt gerade die Punkte weg, an denen es sich im Spiel krümmt.

`hair.test.ts` misst den Winkel zwischen benachbarten Stücken von 2 cm je Strähne in Bewegung (höchstens 50°, vorher 168°) und prüft, dass das Haar nach einem Ortswechsel ruhig hängt.

## Umhang

Ein Umhang liegt auf Schulter und Oberarm, in jeder Haltung: Hand in der Hüfte, Winken, Jubeln, Beugen. Die Lieferung gibt ihm nur starre Bahnen aus Gelenken (`umhang_0` bis `umhang_5`). `wrap.ts` sucht für jedes Bild jedes Clips, wie diese Bahnen liegen müssen, damit das Tuch auf dem Arm aufliegt, seine Länge behält und sonst fällt wie entworfen. Das geschieht beim Bau, im Spiel laufen fertige Spuren.

So bekommt es die nächste Figur mit Umhang:

1. Die Fläche des Tuchs als Formel (`Surface`): `u` von einer Öffnung vorn rundum zur anderen, `v` vom Hals zum Saum. Borte und Futter liegen auf derselben Fläche.
2. Eine Angabe `Wrap` wie `CAPE` in Reginas `capeMotion.ts`. `lanes` verteilt die Bahnen: je Seite eine vorn, eine über dem Arm, eine hinten. `falls` beginnt am Kragen und endet auf halber Höhe. Beginnt es tiefer, drückt ein erhobener Arm an der Schulter durch.
3. `net.part([], wrapSkin(CAPE, bone))` für jedes Netz des Umhangs, `withWrap(source, parts, CAPE)` für die Clips. Beides vor `bindFigure`.
4. Ein Test wie `capeMotion.test.ts`. Er misst, wie weit Punkte des Ärmels vor dem Tuch liegen.

- **Kein Stoff hängt mit Gewichten am Arm.** Zwei weit verdrehte Knochen mischen sich zu einem Wulst, der Saum schrumpft.
- **Die Arme fahren beim Rechnen in kleinen Schritten aus der Ruhe in ihre Haltung** und nehmen das Tuch mit. Fährt eine Hand schnell unter dem Saum hervor, gibt es oft zwei gültige Lagen. Dann wählt `follow.ts` die Folge, bei der am wenigsten Ärmel durchkommt.
- **Hängende Arme bewegen das Tuch nicht.** Dort bleibt der Entwurf, wie er ist.
- **Langes Haar darüber** braucht eigene Kapseln an den Bahnen ([Langes Haar](#langes-haar), Punkt 5). **Offen:** Beim Winken und Jubeln mit dem Arm über der Schulter gehen die Strähnen vor der Brust noch durch das Tuch.
- Danach `npm run check -- figuren`: Der Umhang ändert die Breite, `maxWidth` muss noch stimmen.

## Was das Modell mitbringen muss

1. **Je Stoff ein eigenes Netz**, höchstens 20 je Figur. Feines und Schweres trennen: Bluse, Tuch, Strumpf.
2. **UV in Metern**, ohne Verzerrung und ohne Rücksprung. Nähte liegen hinten, ihre Punkte doppelt. Sonst drängt sich das Gewebe zu einem hellen Streifen.
3. **Haar:** U entlang der Strähne von der Wurzel zur Spitze, dieselbe Richtung als Tangente. Auch Flächen aus `grid` brauchen sie, sonst verschiebt sie sich bei allem danach. Zweite UV: x von 0 (Wurzel) bis 1 (Spitze), y eine feste Zahl je Strähne.
4. **Punktfarbe:** RGB ist die Farbe der farbigen Fassung, A die Verdeckung gegen die ganze Figur (1 frei).
5. **Leuchtendes bleibt für sich**, seine Farbe steht nur an einer Stelle.
6. **Haar in drei Größen:** wenige breite Strähnen, darauf mittlere, darauf wenige schmale. Gleich dünne Fäden wirken wie Bast.
7. **Falten beginnen an einem Zugpunkt** (Naht, Bündchen, Gelenk) und laufen in eine ruhige Fläche aus. Quer zum Grat braucht das Netz mindestens drei Punkte.
8. **Stoffkanten haben rund 1 mm Dicke**, Säume und Nähte sind Form.
9. **Keine Texturen, kein gemaltes Licht.** Gewebe, Narbung und Lichtkante macht der Stoff.

Verdeckung, Abrieb, zweite UV und Tangente setzen die Bausteine.

## Grenzen

Wie viele Dreiecke eine Figur haben darf, folgt aus ihrer Rolle: [Vertrag](vertrag/figur.md#dreiecke-und-rolle). Die Grenze ist fest. Jede Figur im neuen Stil bekommt eine `density.ts` (bricht darüber den Bau ab) und einen Test nach Reginas Muster.

**Die Rolle steht an zwei Stellen:** `role` in `density.ts` gilt beim Bau und ist dort Pflicht, `role` in `world3d/figuren/<id>.json` gilt bei der Prüfung und heißt ohne Angabe `neben`. Beide sind gleich, das hält der Test fest.

Fein bauen, dann kürzen: zuerst unter Kleidung, an Unterseiten und Innenflächen.

**Gemalte Augen bleiben rund.** Pupille, Irisrand und Lippen stehen oft nur in den Punktfarben, im Netz gibt es dort keine Kante. `thinned` rechnet die Farbe deshalb neben Form und Verdeckung mit. Steht danach auf mehr als 1 % der Fläche eines Teils eine falsche Farbe, bricht der Bau mit `figure.color-frayed` ab: Gib dem Teil in `density.ts` mehr Dreiecke. Reginas Iris kommt mit 1.100 von 2.016 aus. Nach dem Kürzen ein Bild beider Augen von ganz nah neben die feine Fassung legen.

**Feine Fassung:** `index.ts` baut beide, `assets-src/<id>-fein/index.ts` ruft sie mit `"fein"` auf ([Vertrag](vertrag/figur.md#normale-und-feine-fassung)). Die Fassung nie über eine Umgebungsvariable wählen: Der Zwischenspeicher der Assets kennt nur Quelldateien und gäbe die falsche aus.

### Umstieg von der alten Vorlage

Für Figuren, die nach Reginas früherem Stand begonnen wurden. Der Bau meldet dann `figure.role-missing`.

1. **`density.ts`:** In `PLAN` `limit` streichen, dafür `role: "wichtig"` (oder `"spielfigur"`, `"neben"`). `DETAIL` entfällt.
2. **`world3d/figuren/<id>.json`:** dieselbe `role` eintragen.
3. **Typ `Detail`** kommt aus `kit/figur/limits.ts`, nicht mehr aus `kit/figur/density.ts`.
4. **`index.ts`** baut über eine Funktion mit der Fassung, bei Regina `regina(detail)`, und endet mit `export default regina("normal")`. Gekürzt und gezählt wird darin, `budget.triangles` ist `limitFor(PLAN.role, detail)`.
5. **`density.test.ts`** neu von Regina übernehmen. Eine feine Fassung ist freiwillig.

## Befehle

Aus `engine3d/`:

| Befehl | Wofür |
|---|---|
| `npm run assets -- <id>` | baut eine Figur und nennt Dreiecke, Netze und Größe |
| `npm run figurenraum` | Figur in Räumen, Haltungen und Stufen ansehen |
| `npm run figurenvorschau -- <id>` | Form und Umriss in wenigen Sekunden als Bild, ohne Browser und Grafikkarte. `kopf`, `beine` und andere Ausschnitte, `--netz <name>` für einzelne Teile |
| `npm run figurenbilder -- <id>` | feste Prüfansichten im Raumlicht als Bilder, ohne selbst zu klicken: ganz, von hinten, von beiden Seiten, halbnah, nah, Haar, neben Vita. `--raum`, `--bewegung`, `--zeiten`, alles mit `--help`. Braucht eine Grafikkarte |
| `npm run check -- figuren` | Vertrag, Durchdringung, Gang und Breite |
| `node --import ./tools/lib/alias.mjs --test assets-src/<id>/density.test.ts` | Grenze der Dreiecke |

## Die teuersten Fehler

1. **Erst fein gebaut, dann beleuchtet.** Im Dunkeln war eine ganze Runde Arbeit an Falten unsichtbar.
2. **Farbe geraten statt gemessen.** Ein Bild mit `?stimmung=neutral` zeigt schnell, ob ein Farbstich vom Licht oder von der Bildstimmung kommt.
3. **Ohne Grenze begonnen:** Vita war bei 223.000 Dreiecken, Regina bei 328.000.
4. **Nur nah abgestimmt.** Haar, das nah schön dunkel ist, wird halbnah schwarzgrau.
5. **Fehler der Vorlage für Fehler des Stoffs gehalten.** `glas` liest in der Punktfarbe Verdeckung, Abnutzung, Schmutz und Tönung. Steht dort eine Farbe, wirkt es staubig und orange: `clearGlass` benutzen.
6. **Griff ohne Reichweite.** Zuerst prüfen, ob Daumen und Finger den Gegenstand umfassen können, notfalls den Gegenstand anpassen.
