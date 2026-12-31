# Licht und Bild

Wie das Licht der Räume entsteht, wie man es einregelt und wie man es prüft. Alle fünf Räume haben gebackenes Licht. Alle fünf sind eingeregelt. Ein Raum ohne eigene Werte bekommt die Lampen des Graukastens (`src/world/greyLight.ts`). Der Korridor mit seinen zwei Farbwelten steht in [licht-korridor.md](licht-korridor.md), aus Kapitel 1 der Lehrsaal in [licht-lehrsaal.md](licht-lehrsaal.md), der Gang davor in [licht-lehrgang.md](licht-lehrgang.md), der Hof der Tore in [licht-tore.md](licht-tore.md), das Professorenzimmer in [licht-professorenzimmer.md](licht-professorenzimmer.md), die Bibliothek in [licht-bibliothek.md](licht-bibliothek.md), der Festsaal in [licht-festsaal.md](licht-festsaal.md) der Platz am Incendium in [licht-platz.md](licht-platz.md) und aus Kapitel 2 der Krankenflügel in [licht-krankenfluegel.md](licht-krankenfluegel.md), die Halle in [licht-halle.md](licht-halle.md), der Wachgang in [licht-wachgang.md](licht-wachgang.md), das Büro in [licht-buero.md](licht-buero.md), der Kellerflügel in [licht-kellerfluegel.md](licht-kellerfluegel.md) und der Salon in [licht-anwesen.md](licht-anwesen.md), aus Kapitel 3 der Ausgang in [licht-rampe.md](licht-rampe.md), das Labor in [licht-labor.md](licht-labor.md) und das Versteck in [licht-versteck.md](licht-versteck.md).

## Licht backen

```bash
npm run assets                          # zuerst: Das Licht gehört zu genau diesen GLB
npm run licht                           # alle Räume, an denen sich etwas geändert hat, je Raum einige Minuten
npm run licht -- werkstatt --entwurf    # zum Einregeln, rund eine Minute, mit etwas Rauschen
```

`npm run licht` rechnet die Räume aller Spiele, die in `lights.json` ein `look` haben, auch die des Hauptspiels.

Der Rechenschritt läuft in Node auf allen Kernen (`--kerne 8` begrenzt), ohne Browser und Grafik. Ergebnis: `assets-out/licht/<raum>.{json,bin}`, je Raum bis rund 16 MB. Sie gehören ins Git, die Zahlen (`.bin`) in Git LFS: Wer etwas ändert, wovon das Licht abhängt, committet das neue Licht mit.

**Neu backen** nach `npm run assets` und nach jeder Änderung an Lampen oder an der Lage von Assets. Wurde eine GLB neu gebaut, nimmt nur dieses Asset die Messpunkte, die Konsole nennt es (`bake.stale`). Im Kopf der Datei steht ein Fingerabdruck von Lampen, Lagen, GLB und Rechenschritt (`tools/licht/key.mjs`). `look.picture` zählt nicht dazu: Belichtung, Leuchten und Vignette ändern sich ohne neues Backen. Stimmt er, überspringt `npm run licht` den Raum (`--neu` rechnet trotzdem), sonst ist `npm run check -- licht` rot (`light.stale`, ohne Datei `light.missing`). Auch ein Entwurf ist dort ein Fehler (`light.draft`). Eine Lichtdatei älterer Fassung wird abgelehnt (`light.load-failed`), der Raum hat dann sein altes Licht.

**Während des Laufs nichts ändern.** Werte und Schlüssel stammen vom Anfang des Laufs. Haben sich die Eingaben eines Raums bis zum Schreiben geändert, meldet er `bake.changed` und verwirft das Ergebnis.

**Steht ein Schritt**, bricht der Lauf mit `bake.stuck` ab und nennt den Schritt und das Netz (`tools/licht/watch.ts`): 30 Minuten für einen Rechengang, 5 für einen Schritt auf einem Kern, 1 je Netz beim Aufteilen der Karte. Die bisherige Lichtdatei bleibt liegen.

**Nach einer Änderung an den Materialrezepten** misst `node tools/licht/measureAlbedo.mjs` die mittleren Farben neu, von denen das Licht abprallt. Danach neu backen. `npm run check -- farbtabelle` meldet eine veraltete Tabelle und misst jedes Material zusätzlich mit viermal so feinen Bildpunkten: Weicht das ab, stimmt die Messung selbst nicht.

## Was woher kommt

| Teil | Träger |
|---|---|
| Ruhendes | ein Wert je Ecke |
| Wände, Boden, Werkbank, Presse und andere große Flächen mit großen Dreiecken | Karte, 1024 × 1024 Bildpunkte, 22 bis 32 je Meter, Netze ab 60 m² mit 70 % davon. Der Rechenschritt zerlegt jedes Netz einmal in Inseln und nimmt zuerst, was je Bildpunkt am meisten bringt. Der Rest steht als „ohne Karte“ im Protokoll und behält Werte je Ecke |
| Bewegtes, Figuren, Gegenstände, Graukästen | Messpunkte im Raum, Gitter 0,5 m, unten und oben getrennt |
| Dampf und Rauch | die Messpunkte am Austritt (`src/render/baked/air.ts`), dazu die Lampen in Echtzeit |
| Türen | das Licht der Wand rechts und links daneben, unten und oben. Es blendet mit dem Raum über, in dem gespielt wird |
| `glas*`, `leuchten-*`, `schnitt`, `wasser`, `himmel`, `bild` | nichts, das Licht geht hindurch |

Was `features/director/fade.ts` zum Ausblenden zerschneidet (`extras.fade` in der GLB oder `fade` in `base.json`), bekommt nie eine Karte. Sie passte danach nicht mehr, und das ganze Asset fiele auf einen einzigen Messpunkt zurück.

Gespeichert sind Farbe und Hauptrichtung des Lichts. Daraus rechnet der Shader (`src/render/baked/shape.ts`), wie Fugen und Narben es brechen, dazu einen Glanzpunkt auf Metall. Die Spiegelung ist von einem Punkt des Raums aufgenommen (`environment.from`, Aufnahme: [Bildkette](hauptpass.md#aufnahmen-für-spiegelungen)). Der Shader verfolgt den Strahl bis zur Wand und sieht dort nach, deshalb sitzt das Fenster überall an der richtigen Stelle (`src/features/light/roomMirror.ts`). Als Wand gilt der Kasten um den Grundriss, in der Rotunde ein Zylinder. Möbel mitten im Raum sitzen nur ungefähr. Figuren und Türen spiegeln an der Tür je Bildpunkt den Raum, in dem er liegt. Auf allem außer Metall zählt die Spiegelung nur so weit, wie nach dem gebackenen Licht aus der gespiegelten Richtung etwas kommt (`FULL_MIRROR` in `src/materials/roomMaterial.ts`). Ohne das spiegelte die Öllache vor der Presse das helle Fenster, das die Presse verdeckt. Metall lebt von der Spiegelung allein und behält sie ganz, dazu spiegelt es mindestens einen Schein des gebackenen Lichts an seiner Stelle, in dunklen Ecken anteilig mehr als in hellen (`LEAST_MIRROR`). Von einem Punkt aus sieht die Aufnahme nicht, was um jedes Metall herum leuchtet, und die Sterne an der Kuppel fielen nachts ins Dunkel.

## Lampen einstellen

Die Werte stehen in `world3d/<raum>/lights.json`, was sie bedeuten, in `src/features/light/values.ts`. `look` gilt für den ganzen Raum: Grundlicht, gebackenes Licht (`baked`), Aufnahmepunkt der Spiegelungen, Bild, dazu `shaft`, das Fenster, durch das die Lichtbahn fällt. Unter `lights` steht jede Lampe, mit `figures: true` nur für Figuren. Die Lampe mit `shadow` ist das Hauptlicht, `sun` oder `spot`. Lichtbahnen folgen dem Hauptlicht, Sonne oder Kegel, sobald `picture.godrays` über 0 ist. Je Lampe sagt `bake`, was der Rechenschritt übernimmt:

| `bake` | direktes Licht | Abpraller | für |
|---|---|---|---|
| `bounce` (Vorgabe) | im Spiel, mit scharfem Schatten | gebacken | die Hauptlampe |
| `full` | gebacken, mit weichem Schatten (`radius` = Größe der Lampe) | gebacken | alles, was sich nicht ändert. Kostet im Spiel nichts, Figuren behalten die Lampe in Echtzeit |
| `none` | im Spiel | nein | Säume, Blitze |

Dazu diese Zusätze:

- `bakeGain`: Stärke beim Backen gegen `intensity`. So ändert sich der Raum, ohne dass die Figuren heller werden.
- `bakedOnly`: steht nur in der Lichtdatei, ohne Abpraller, auch für Figuren über die Messpunkte. Für Licht, das es ohne Backen nicht gäbe.
- `layer`: eigene schaltbare Schicht, siehe unten.
- `node` statt `position`: Die Lampe hängt an einem Knoten `light:…` der GLB. Rechenschritt und Spiel lesen den Ort dort.
- `rotate`: Bewegung aus `world3d` (`spin` oder `geared`), mit der das Ziel um die Senkrechte durch die Lampe läuft (`turning.ts`). Schatten, Figuren und Türen drehen mit. Nur mit `bake: "none"` sinnvoll, `target` ist die Richtung bei Umdrehung 0.
- `box`: halbe Kantenlänge des Schattenkastens einer `sun` in Metern, Vorgabe 6,2. Er muss den ganzen Raum fassen, was außerhalb liegt, gilt als beschienen. Die Rotunde braucht 8.
- `near`: Beginn der Schattenkarte eines Kegels in Metern ab Lampe, Vorgabe 0,5. Steht die Lampe weit weg, gehört er dicht vor das erste Teil, das Schatten wirft. Sonst lösen sich die Schatten ab und sind gemustert. Ohne Angabe beginnt er in Räumen mit Lichtbahnen bei 0,2 m (`NEAR` in `mainLight.ts`).
- `standIn`: ahmt einen Abpraller nach und entfällt, sobald der Raum eine Lichtdatei hat.

`baked` gilt für den ganzen Raum: `ambient` ist das Grundlicht beim Backen, `open` der Anteil davon, der auch in Winkeln bleibt, `reach` die Entfernung, ab der eine Fläche nichts mehr wegnimmt. `bounceTint` entfärbt die Abpraller, `bounceGain` macht die sehr dunklen Oberflächen dafür heller.

**Wofür die Lampen der Werkstatt da sind:** Die Abendsonne ist die Hauptquelle. `sonne` steht 35° hoch und 30° von links hinten, sie macht Lichtbahn und Fleck und trifft Kopf und Schultern vor der Presse. Der Raum daneben ist dunkel und violett, erst dadurch wirkt sie.

| Lampe | Quelle | wofür |
|---|---|---|
| `fensterschein`, `abendrot`, `fensterlicht` | Himmel im Fenster | warmer Hof um Fenster, Museumsschild und Schattenbrett. Klein halten, sonst verschwindet das Violett |
| `fenster-bank`, `-rad`, `-regal`, `-tuer` | Himmel im Fenster | schmale gebackene Kegel auf Werkbank und Vogel, Bauplan und Wandzahnrad, Regal, Tür |
| `fleckschein` | Sonnenfleck | Schein rund um den Fleck |
| `spender`, `spender-wand` | Leuchtzeichen am Spender | Lichtinsel, dazu der Eckpfeiler hinter der Figur am Regal, sonst verschwindet sie |
| `fass` | Funkenpulver | Schicht `fass`, flackert mit der Glut (`fass-glimmt` in `riemen.json`) |
| `tuerschild` | Schild zur Rotunde | Schild und Türbogen |
| `pressglut`, `pressschein` | glühendes Wachs unter dem Stempel | Schicht `presse`, an mit `presse-laeuft`: Der Raum antwortet auf das gelöste Rätsel |

Alle Lampen dieser Tabelle außer `fensterschein` und `abendrot` sind `bakedOnly`: Sie kosten im Spiel nichts, auch Figuren und Türen bekommen sie nur über die Messpunkte. Mit `bake: "full"` allein bräuchte der Raum ohne Lichtdatei (`licht=alt`) mehr Türlampen, als es Plätze gibt (`light.slots-full`).

`raumschein` gibt dunklen Fronten kühl etwas Form. Die beiden Säume stellen die Figuren vor jeden Hintergrund, warm vom Fenster, violett von rechts. `figurenschein` ist schwach, sonst wird Lio grau wie eine Statue.

**Was sich in der Werkstatt bewährt hat:**

- **Dunkel wird der Raum durch wenig warmes Streulicht, nicht durch wenig Violett.** Sattes Violett (`baked.ambient`) hat kaum Helligkeit: 40 % mehr davon hoben das Bild nur um 1 von 255. Zum Aufhellen den Farbton etwas heller wählen und `fensterlicht` anheben. Mit `open` 0,16 bleiben die Winkel dunkel.
- **Der Schein vom Sonnenfleck ist eine eigene Lampe** (`fleckschein`). Der gerechnete Abpraller allein verteilt sich über den Raum: Achtmal so stark machte er alles gleichmäßig oliv, nur rund um den Fleck sah man nichts. Zu stark oder zu tief gehängt überstrahlt sie den Fleck selbst.
- **`fensterlicht` in der Fensterebene** gibt lange weiche Schatten unter Werkbank und Borden.
- **Abpraller nicht zu grau rechnen.** Bei `bounceTint` 0,5 wurde orangefarbenes Sonnenlicht auf den Dielen oliv, bei 0,3 bleibt es warm.
- Jede Runde gegen `licht=alt` messen, nicht nur ansehen. Zielfarben: `stilregeln.md` im Arbeitsordner.

**Wofür die Lampen des Maschinenraums da sind:** Jede gehört zu einer sichtbaren Quelle. `deckenlampe` ist die Lichtinsel am Pult, mit scharfem Schatten. `deckenlampe-streu` und `deckenlampe-rechts` sitzen an derselben Birne und sind gebacken: Die erste streut flach in den ganzen Raum, die zweite zeigt auf Schautafel, Schild und Schacht. Zu breit überdeckt sie das Violett um die Lampentafel. `glut` steht im Feuerloch, die Türen werfen Schatten. `glutschein` davor trägt den Schein in den Raum, zu stark oder zu tief wird daraus ein greller Fleck auf dem Boden. `glut-stark` und `glutschein-stark` kommen dazu, wenn die Maschine läuft. Die drei Lampen am Pult, Schalter und Schacht haben je eine eigene Schicht, `restwaerme-*` leuchten aus den Gruben. Die Warnlampe dreht mit ihrem Spiegel und sitzt auf dem Platz `zweit`. Ihr Abfall ist mit 0,6 sehr flach, sonst brennt der Kegel einen Strich in die Kesselkuppel, während an der Wand nichts ankommt.

- **Liegen zwei Lampen in einer Schicht**, brauchen beide ein Drive. Eine ohne Drive ist immer an und hält die Schicht fest.
- **Harte senkrechte Kanten an der Rückwand** sind die Blechstöße, jedes Blech hat eigenen Ton und Winkel. Gesättigtes Grundlicht hebt sie hervor.

**Wofür die Lampen der Rotunde da sind:** Abends ist `opaion` die Hauptlampe, eine fast senkrechte Sonne durch das offene Auge der Kuppel. Sie trifft den Putto im Streiflicht und wirft rechts neben dem Brunnen einen goldenen Fleck auf das Mosaik, ihre Bahn ist der Blickfang. `opaion-streu` ist das weiche Himmelslicht aus derselben Öffnung, `kuppelfenster-*` atmen im Takt von 7 s, zusammen mit dem Himmel (`abend` in `kuppel.json`). Geht das Tor auf, erlöschen sie mit dem Lichtspalt (`tor-zu`), und in 2,5 s kommt die Nacht: `mond` durch das Opaion, `mond-streu`, `tornacht` als blauer Teppich vor dem Tor. Fackeln, Kronleuchter und Türlampen brennen immer, Kronleuchter und Türlampen nachts mit 55 %. `himmelsblau` legt am Tag das Violett auf Wände und Umgang.

**Die Nacht ist freigegeben.** Alles, was nachts wirkt, ist seitdem gleich. Wer den Tag ändert, benutzt die Schicht `tag`: Grundlicht, Fackeln, Kronleuchter und Türlampen wirken auch nachts. `fackelschein-*-nacht` und `kronleuchter-nacht` sind der Teil, der am Tag stört.

- **`grund-vita` und `grund-kolben`** (nur am Tag) hellen nur die Wand hinter den beiden auf. Eine fremde Figur antwortet kaum auf Licht, man sieht sie nur vor einem helleren Grund.
- **Das Tor ist beim Backen zu.** Eine Lampe dahinter käme nicht in den Raum, `tornacht` steht deshalb in der Laibung vor den Flügeln.
- **Der Stein ist rötlich.** Orange Lampen machen daraus Rot, das Violett kommt nur aus Grundlicht und `himmelsblau`. Deshalb sind Fackelschein und Kronleuchter am Tag schwach und die Sonne fast gelb.
- **Offene Galerietür:** `pivot:schleier` ist dort mit `glow` gedämpft, sonst ist sie der hellste Punkt im Bild.

**Wofür die Lampen der Galerie da sind:** `abendsonne` steht 14 m hinter dem Gemälde und scheint durch den Rahmen in den Saal. Sie ist die einzige Schattenlampe: Vitrinen, Statuen und Figuren werfen lange Schatten auf die Kamera zu. Alles andere ist gebacken. `gemaeldeschein` ist das weiche Licht der Bildfläche, die `oberlicht-*` kommen aus dem Oberlicht (Boden der Bahn, Säume der Statuen), die `leiste-*` aus den Vitrinen. Die `wandarm-*` an der Vorderwand sind aus dem Saal nicht zu sehen und zeigen schmal auf Büste, Schild, Statuen und Portiere. `bildleuchte` und `tuerschein` streifen den Damast.

- **Höhe der Sonne nicht ändern, ohne die Vitrinen anzusehen.** Ihre Glasdeckel sind 2,5 bis 3,4° nach vorn geneigt. Bei 5,4 m Höhe spiegelte sich die Sonne genau zur Kamera, der Schein darum verdeckte Siegel und Lineal. Ab 7 m bleibt ein feines Glitzern.
- **Viel Sonne in Echtzeit deckt das Schachbrett zu.** Im flachen Gegenlicht sieht man vor allem den Glanz, nicht die Farbe der Fliesen. Deshalb ist die Sonne schwach, und `oberlicht-boden` bringt die Farbe von oben.
- **Die Rückseite des Rahmens** bekommt die Sonne senkrecht ab und ist deshalb dunkel und verstaubt bemalt (`gemaelde/rueckseite.ts`), sonst wird sie lachsrosa. Nach jeder Änderung den Blick aus dem Gemälde ansehen.
- **`look.baked.ambient`** hebt die dunklen Wände an. Richtwerte: Wände bei 30 bis 37 von 255, Bildmittel rund 41.
- **Der Lichtschleier der Tür** ist mit `glow` gedämpft (`licht.json`), sonst ist er heller als die Rotunde dahinter.

**Wofür die Lampen der Bühne da sind:** Zwei Scheinwerfer teilen sich das Hauptlicht und den Schattenplatz. In Ruhe ist es `buehnenlicht` am Strahler links unter der Decke (`saalstrahler`), er streift über die Falten des Vorhangs. Zieht Lio an der Schnur, erlischt er, und der Verfolger `spot` rechts an der Traverse geht an (`seat`, siehe unten).

| Schicht | Lampen | an, wenn |
|---|---|---|
| `saal` | Abpraller von `buehnenlicht`, dazu `saal-*` auf Tür und Wand hinter Kolben | Signal `saallicht` in `licht.json`: nicht, solange das Stück läuft, beim Applaus wieder |
| `spot` | Abpraller des Verfolgers und von `spot-kreis`, dazu `spot-schein` | der Scheinwerfer ist an |
| `offen` | `kulisse*` | der Vorhang ist offen und der Scheinwerfer aus. Im Stück bleibt nur der Lichtkreis |

`rampe-1` bis `rampe-8`, `notausgang`, `souffleur` und `schildlampe` (Bilderlampe über dem Schild) leuchten immer. `rampe-samt` rechnet in Echtzeit, streift den Samt von unten und pulsiert mit den Birnen. So braucht die Rampe keine eigene Schicht. Das Violett kommt aus dem Grundlicht.

- **Der Lichtkreis um Kolben ist eine eigene Lampe.** `spot` steht schräg, sein Kegel läuft hinter ihr auf Pilaster und Treppe. `spot-kreis` kommt aus der Loge in der Vorderwand, ohne Schatten, und zeichnet den Kreis auf Boden und Kulisse.
- **Der Himmel der Kulisse leuchtet selbst** (`himmel`), auf ihm sähe man den Kreis nicht. Im Stück deckt ihn `part:kulisse-himmel-matt` ab, eine gemalte Pappe.
- **Zu viel Dunst macht alles cremefarben.** Über `godrays` 2,5 verloren Samt und Hügel ihre Farbe, nicht erst durch zu starke Lampen.
- **Der Strahl beginnt an der Lampe,** weil die Schattenkarte eines Kegels im Dunst schon nach 20 cm anfängt (`NEAR` in `mainLight.ts`).
- **Der Vorhang hält beim Backen kein Licht auf.** Er ist ein Skelettnetz und fehlt im Rechenschritt. Deshalb bleibt kein Schatten von ihm stehen, wenn er aufgeht. Deshalb gehört aber auch jede Lampe hinter ihm in die Schicht `offen`.

**Zwei Tageszeiten im Zimmer** (Hauptspiel, Flag `tag.abend`): Der Raum hat eine Lichtdatei, beide Stände sind Schichten darin. Das Grundlicht (`baked.ambient`) ist das des dunkleren Stands und gilt immer. Alles, was die Dämmerung heller macht, liegt in den Schichten `tag-sonne` und `tag-himmel`, Mond und Nachthimmel in `abend`, die Lampe in `lampe`. Farben und Farbwelten: [Licht im Zimmer](licht-zimmer.md). `mond` hängt mit `with` an `sonne`: gleiche Richtung, gleicher Schattenplatz. Geschaltet wird in `licht.json` über die Raumteile `tag` und `abend`, zusammen mit der Aussicht im Fenster (`part:aussicht-tag`, `part:aussicht-abend`).

- **Die Lampe steht als Licht vor dem Nachttisch,** nicht in ihrem Schirm, sonst meldet das Backen `bake.lamp-in-wall`. `lampenhof` trägt ihren Schein über die Kopfhäupter hinweg weiter in den Raum. Zu stark, und die Insel verschwindet.
- **Zwei Abpraller der Lampe gehören dazu:** `wandschein` kommt vom hellen Getäfel und Putz neben ihr und macht Reginas Bett lesbar, das sonst ganz im Schatten seines Kopfhaupts läge. `teppichschein` kommt vom Teppich und zeichnet Koffer und Box.
- **Die Lampe lässt sich löschen:** Das Flag `zimmer.lampe-aus` blendet über `lampe.json` Schirm, Flamme und alle Lichter der Schicht `lampe` aus. Danach bleiben Mond und Nachthimmel, und `mondkante` kommt in 2,6 s dazu (Signal in `szenen.json`). Sie zeichnet Reginas Silberhaar: Der Mond selbst scheint an ihr vorbei, und durchs Fenster träfe er nur ihre abgewandte Seite. Deshalb steht diese Lampe rechts neben dem Fenster und scheint von rechts oben, wie der Mondfleck auf dem linken Bett. Ihr Kegel ist eng und endet nach 2,3 m, der Raum bleibt dunkel. Tiefer gestellt werden die Bänder im Haar länger. Sie sitzt mit `"bake": "none"` auf dem zweiten Schattenplatz, die anderen Figurenplätze sind voll. Eine neue Lampe der Schicht braucht dort ihren eigenen Eintrag, sonst leuchtet sie weiter. **Licht für den Blick durch die Tür:** `waescheschein` (Lampe) und `waeschetag` (Tag) beleuchten nur die Vorderwand mit Reginas Wäsche (`waeschestange`). Beide sind Kegel, die von den Betten weg zeigen, damit sich im Zimmer selbst nichts ändert. Zu sehen ist die Wäsche nur, solange die Kamera vor ihr steht (`src/hauptspiel/farewell/laundry.ts`): Die Standardkamera blickt durch die Vorderwand hindurch. **Lichtkante der Figuren am Abend:** `saum-lampe` (`figures: true`) steht nicht in der Tischlampe, sondern vor dem hellen Putz über ihr, auf Kopfhöhe und dicht an der Rückwand. So kommt das Licht für die Raumkamera von hinten und zeichnet Kanten und große Falten, das Gesicht bleibt dunkel. Der flache Abfall (`decay` 0,9) trägt es bis zur Tür, wo eine dunkle Figur sonst vor dem dunklen Holz verschwindet. Sie geht mit der Tischlampe aus und kostet keinen zusätzlichen Platz. `saum-links` und `figurenschein` nicht stärken: Sie gelten auch am Tag.
- **Die Aussicht endet bei z −46.** Die Kamera reicht 60 m weit, dahinter wird abgeschnitten. **Das Incendium im Fenster hat denselben Ring wie auf dem Vorplatz.** `assets-src/aussicht-korridor/ring.ts` und `src/hauptspiel/forecourt/arena.ts` lesen Maße, Geschosse und Posten der Wachen aus `assets-src/aussicht-korridor/arenaPlan.ts`. Die Akademie steht rechts vom Platz, deshalb ist er um 7,6° gedreht: Tor und Turm stehen links neben dem Stein. Korridor, Zimmer und Prüfungssaal malen ihn mit ihren eigenen Farben (`LIGHT`, im Saal `RING` je Stand), `fire` macht die Wachfeuer zum Abend hin kräftiger. Der Ring wölbt sich von 37,9 bis 40,1 m Tiefe um den Stein in 39 m (`depthOf`): Diese Tiefen bleiben frei, sonst schneiden sich die Flächen. Ändert sich der Ring auf dem Vorplatz, ändern sich die drei Aussichten mit, und ihre Räume brauchen neues Licht.

**Die sinkende Sonne im Prüfungssaal** (Hauptspiel): Mit jeder Lösung sinkt sie einen Stand tiefer, vier Stände bis zur Dämmerung (`pruefung.bestanden`). `sonne` und `sonne-2` bis `sonne-4` sind Stände einer Lampe (siehe „Schichten“), geschaltet über die Signale `stand-1` bis `stand-4` in `licht.json`, die sich gegenseitig ausschließen. Stand 1 legt den Fleck auf den Boden links, Stand 2 trifft die linke Tischhälfte, in Stand 3 steht der Prüfer im Strahl, in Stand 4 Gutta. Was die Sonne im Raum nachahmt (`fleckschein`, `tischschein`, `gesicht-…`), gibt es je Stand, mit angehängter Nummer. Sechs Schichten: `sonne-1`, `sonne-2`, `sonne-3` für die Stände 3 und 4 zusammen, dazu `tag-himmel`, `abend` und `daemmerung` ([warum](licht-saal.md)). Jede kostet rund 3 MB der Lichtdatei, denn der Saal hat 467.000 Werte je Ecke. Stand 4 trägt deshalb nichts zum Gebackenen bei (`bakeGain` 0,001), seine Unterschiede sind Strahl, Himmel und Stimmung. Lampen, die immer an sind, stehen in jeder Schicht, `ruhe` bleibt leer. Der Splitter (`splitterschein`, `splitterstrahl`) scheint nur in Echtzeit und wandert mit der Hand ([getragenes Licht](vertrag/licht.md#getragenes-licht)). In der Hülle fehlt alles, was in Wand oder Boden steckt (`facing` in `stone.ts`).

- **`daemmerschein` hängt mit `with` an `sonne`.** Hat das Hauptlicht keine solche Partnerin, bleibt seine Lichtbahn stehen, auch wenn die Lampe aus ist (`src/app/lightShafts.ts`). Die Schattenkarte einer `sun` reicht 19 m ab Lampe (`rig.ts`), dahinter gilt alles als beschienen.
- **Der Himmel sinkt, statt zu wechseln.** Je Stand schieben zwei Haltungen (`himmel-sinkt-2`, `sonne-sinkt-2` und weiter) beide gleich weit nach unten und zur Mitte, sie addieren sich. In Stand 4 steht die Sonne auf dem Incendium, dann kommt die Nacht von oben nach (`assets-src/fenster-saal/sky.ts`). Nur die Landschaft wechselt, in acht kleinen Schritten, verteilt auf die Stände, im Takt der Feder (`HOURS`, `sonne.test.ts` vergleicht). Bei zwei Schritten sprang die Stadt sichtbar. Alle neun Landschaften teilen sich dieselben Ecken, je Stand kommen nur Farben dazu (`scenery.ts`): Stadt, Sternwarte und Turm sind echte Körper, ihr Gegenlicht steht je Ecke fest. Jede Farbe ist eine Funktion des Stands, deshalb gehen Fenster und Laternen (`lamp`) nach und nach an. Der Rauch hat am Rand die Farbe, die der Himmel in diesem Stand hat (`SUNK` in `sky.ts`). `fadeMs` an einem `show` blendet nicht, der Teil verschwindet nur später. Gezeichnet wird nur die vorderste Landschaft, die voll steht, und davor, was gerade geht (`covers` in `effekte.json`): In Stand 1 spart das 863.000 Dreiecke. Die Kulisse steht auf Zylindern, höchstens 45 m weit: Eine flache schnitt die Kamera bei ±18° schräg ab. Über dem Bild der Standardkamera hat der Himmel eigene Schleier (`ABOVE`): Die Einfahrt blickt von unten hinauf, dort wäre er sonst schon bei Sonne nachtblau.
- **Farbe in der Dämmerung kommt aus Paaren:** Jede `glas-*`-Lampe steht 15 cm vor ihrem Gefäß (`HEROES` in `laborregal-links` und `laborregal-rechts`, ein Test vergleicht), `schein-*` und `tisch-*` tragen sie auf Boden, Pfeiler und Tisch. `nachglut` legt den warmen Rand auf Bank und Tisch. **Kupfer und Zinn** gleichen `metalle-sonne` und `metalle-daemmerung` an: Der Zinnkörper hat gebackenes Licht und wurde im violetten Grundlicht blau, die Köpfe nehmen die Messpunkte und blieben grau. Das Rätsel verlangt, dass Kopf und Körper aus einem Metall gleich aussehen.

## Lampenplätze

Wie viele Lampen ein Raum hat und welcher Art sie sind, steckt in jedem seiner Programme. Deshalb hat jeder Raum mit Lichtdatei dieselben Plätze (`src/features/light/seats.ts`), und ein neuer Raum löst auf der Grafikkarte nichts Neues aus:

| Platz | wer dort sitzt |
|---|---|
| `haupt` | die erste Lampe mit `shadow`, Sonne oder Kegel. An ihr hängen auch die Lichtbahnen und mit `glass` [buntes Glas](vertrag/licht.md#buntes-glas) |
| `zweit` | die zweite Lampe mit `shadow`, Sonne oder Kegel |
| `sonne-1` | `sun` ohne Schatten |
| `lampe-1`, `lampe-2` | `point` oder `spot` ohne Schatten |
| `blitz` | Funken und Feuerwerk. Leuchten mehrere, gilt der hellste |

Es zählen nur Lampen, die im Spiel rechnen, also `bake: "bounce"` und `"none"`. Alles mit `full` steckt in der Lichtdatei und braucht keinen Platz. Den Platz bestimmt die Reihenfolge in `lights.json`, eintragen muss man nichts. Figuren und Türen haben zwei Schattenplätze, drei `sun` und drei `point` oder `spot`. Den Schatten leihen sie vom selben Platz des Raums.

Passt eine Lampe nicht mehr, meldet `npm run check` `light.slots-full` mit Raum und Namen, im Spiel bricht das Laden damit ab. Dann eine Lampe auf `bake: "full"` stellen (zum Schalten mit `layer`), bei Figuren auch `roomOnly`. Ohne Lichtdatei (sie fehlt, oder `licht=alt`) rechnet auch das sonst Gebackene in Echtzeit. Dann bricht nichts ab: Der Raum bekommt seine freie Liste, Figuren und Türen behalten je Art die stärksten Lampen und das Hauptlicht, `light.slots-short` nennt den Rest.

`shadow` verträgt sich nicht mit `bake: "full"`, `standIn` oder `figures`: Die Lampe hätte keine Schattenkarte und nähme einer anderen den Platz. `npm run check` meldet `light.shadow-unseated`.

- Ein leerer Platz hat Stärke 0. Der Shader überspringt ihn, und seine Schattenkarte wird nur beim Aufwärmen gezeichnet. Eine Lampe an- und ausschalten baut nichts neu. Lampen, Schattenkarten, gemischtes Licht und Spiegelung gehören dem Raumplatz (`src/world/seats.ts`), nicht dem Raum. Kommt ein Raum, schreibt `features/light` nur Werte hinein. Geht er, bleibt der Platz dunkel für den nächsten stehen. Kommt er wieder, braucht er eine frisch geladene Lichtdatei, sonst meldet sich `light.file-used`.
- Die Lampen stehen neben der Szene (`stage.lamps`), nicht darin. three zählt die Lampen der Szene in den Schlüssel jedes Programms, eine neue baute alle sichtbaren Räume neu auf.
- Räume ohne Lichtdatei und `licht=alt` haben eine freie Liste und eigene Programme. Das Spiel meldet sie einmal als `light.unbaked-room`.

## Schichten

Licht addiert sich. Die Datei hat deshalb mehrere Schichten: `grund` (Grundlicht), `ruhe` (alles, was immer an ist) und je `layer` einer Lampe eine schaltbare. Lampen mit demselben `layer` schalten zusammen. Alle Schichten rechnen mit denselben Strahlen, eine mehr kostet beim Backen wenig. Figuren bekommen schaltbare Lampen mit `bake: "full"` über die Messpunkte, sie belegen keinen Figurenplatz.

Schaltbare Schichten haben die Karte mit halber Kantenlänge (2 statt 8 MB Grafikspeicher). Im Mischer liegen alle Schichten einer Größe in zwei Texturen mit mehreren Ebenen, ihre Zahl ist damit nicht durch die Texturplätze begrenzt.

**Pegel** (`src/features/light/levels.ts`): Ein Drive `{ "do": "light", "light": "<lampe>" }` in `world3d` schaltet die Lampe und ihre Schicht. Rampe, Puls und Flackern kommen vom ersten `glow` desselben Teils, so gehen Lampe und Glühfaden zusammen an. Mit eigenem `ms` und `offMs` am Drive gilt deren Rampe. Ohne beides blendet sie in 0,3 s, flackern kann sie dann mit eigenem `flicker`. In einer Schicht gilt die hellste Lampe. Was kein Drive nennt, bleibt an. Neu gemischt wird höchstens 30-mal je Sekunde und nur in sichtbaren Räumen.

**Nacht:** `"dim": { "by": "tornacht", "to": 0.55 }` in `look` senkt `ruhe` und alle Lampen ohne eigene Schicht auf diesen Anteil, solange die Lampe `tornacht` an ist, mit deren Rampe. Im selben Maß wird der Himmel in Opaion und Kuppelfenstern Nacht (`userData.night` an `pivot:himmel`). Benutzt wird es in der Rotunde.

**Zwei Lampen durch dieselbe Öffnung:** `"with": "opaion"` statt `position` (`src/features/light/shared.ts`). Die Lampe nimmt Ort, Ziel, Schatten und Platz der genannten, braucht also keine zweite Schattenkarte. Farbe und Stärke beider addieren sich, auch in der Lichtbahn, `shaft` schwächt dort ihren Anteil. So löst der Mond in der Rotunde die Abendsonne ab. Beide haben eine eigene Schicht und ein Drive. Figuren und Gegenstände bekommen das gemeinsame Licht auf dem Platz der ersten Lampe mit deren Schatten (`share` in `figureLight.ts`), außer mit `roomOnly`. Türen zählen zum Raum und bekommen es nur von einer Sonne mit Ständen (`shareDoors` in `index.ts`). **Mehrere Stände einer Sonne** (`stands.ts`): Mit eigenem `position` und `target` ist die Partnerin ein weiterer Stand. Genau einer ist an, dazwischen gleiten Richtung, Farbe und Stärke nach ihren Anteilen, deren Summe 1 bleibt. Eine Partnerin ohne Ort scheint erst, wenn die Sonne weich ausgegangen ist (`SUNSET`), und so lange bleibt diese stehen. Solange sie wandert, zeichnet die Schattenkarte jedes Bild neu, und die Raumspiegelung wartet.

**Eine Lampe löst eine andere ab:** `"seat": "buehnenlicht"` an einem `spot` mit `layer` und `target`. Anders als bei `with` hat sie einen eigenen Ort. Solange sie an ist, gehört ihr der Platz der genannten samt Schattenkarte, Figuren und Türen ziehen mit. Erst geht die eine aus, dann wandert der Platz, dann geht die andere an (`HANDOVER` in `levels.ts`), es scheinen also nie beide. `shaft` ist die Stärke ihrer Lichtbahn gegen die der anderen. Falsche Angaben melden sich als `light.seat-unknown`.

`mixer.set(schicht, gewicht)` ändert die Stärke im laufenden Spiel. Gemischt wird nur nach einer Änderung, der Hauptpass liest immer dasselbe fertige Ergebnis. Nach dem ersten Mischen liegen die Schichten nur noch auf der Grafikkarte (`releaseLight`). Alle Räume mischen mit einem Programm (`mixProgram.ts`), höchstens 32 Schichten je Raum (`bake.layers-full`). Die Ziele des Mischers und der Knoten im Material gehören dem Platz des Raums (`seatLight.ts`, `src/world/seats.ts`).

Auf der Platte steht nur der Unterschied zu den Nachbarwerten, mit gzip gepackt (`src/render/baked/codec.ts`). Helligkeit in Schritten von 1/64 Blende, Farbanteile in 1/255, Richtung in 1/63.

## Vergleichsbilder

```bash
npm run vergleich -- --stand vorher --only werkstatt     # altes Licht im heutigen Code (licht=alt)
npm run vergleich -- --stand nachher --only werkstatt
npm run vergleich -- --blatt vorher,nachher --only werkstatt
```

Beide Stände in 1920 × 1080 nativ, gleiche Kamera, gleiche Zeit. `licht=alt` in der Adresse zeigt das alte Licht auch im Spiel.

## Glas und Samt

Beides steht im Grafikmenü, in Hoch und Ultra an, in Niedrig aus. Aus heißt: die Fassung davor, zum Vergleichen. Die Schalter liegen in `src/materials/switches.ts`. Der Schalter ist ein Wert im Shader, kein neues Programm.

**Glas** (`glas`, `glas-alt`, `glas-rauch`, `wasser`) bricht das Bild dahinter (`src/materials/glass.ts`), ohne `transmission`:

- **Eine Kopie für alle.** Vor dem ersten Glas im Bild kopiert three Farbe und Tiefe des Hauptpasses. Glas hinter Glas sieht sich deshalb nicht, steht aber noch im Bild, solange das vordere eben ist. Ohne Glas im Bild und bei ausgeschaltetem Schalter entfällt die Kopie.
- **Die Form sagt, wie stark** (`bend.ts`): Ebene Scheiben verschieben nichts, hohle Gläser stauchen das Bild am Rand, flache runde Körper sind Linsen und vergrößern. `userData.refract` am Netz (Meter) geht vor. Viele Gläser in einem Netz (Regale) brauchen es: Aus der Größe des ganzen Netzes gelesen, bräche jedes um bis zu 8 cm, und der Inhalt verschwände zur Hälfte. **Ein einzelnes großes Gefäß bekommt ein eigenes Netz:** Von der Mitte des Netzes aus entscheidet der Shader, was Außenwand ist. Vitas Kolben und das Fläschchen am Gürtel lagen in einem, dadurch brach je nach Blick nur die halbe Kugel (`assets-src/vita/glass.ts`).
- **Was vor dem Glas steht, erscheint nicht darin.** Liegt an der gebrochenen Stelle etwas näher als das Glas, bleibt dort das Bild ohne Versatz. Verglichen wird mit der Glaswand an dieser Stelle (`bulge` in `depthAt.ts`), nicht mit dem Randpunkt: Rundes Glas wölbt sich zur Mitte hin dem Betrachter entgegen. Mit der Tiefe des Rands galt schon der Trank als „vor dem Glas“, und seine Oberfläche hatte dort eine Stufe.
- **Schmutz** (B der Vertexfarbe) liegt als matter Film darauf. Die Farbe des Glases steht im Rezept (`clear`). **Feine Ränder bleiben mindestens gut einen Bildpunkt breit** und werden dafür schwächer (`steadyRim`). Licht, das hinter einem fernen Kolben steht, trifft nur einen Bruchteil eines Bildpunkts am Umriss. Ohne diese Regel hing es vom Zufall ab, ob ein Bildpunkt ihn trifft: Der Rand war gestrichelt, und die Treffer gleißten so hell, dass ihr Schein den ganzen Schrank rot füllte. Die Breite folgt aus dem Abstand und einem üblichen Halbmesser von 4 cm, nah heran ändert sich kaum etwas, ebene Scheiben und Wasser gar nichts.
- **Normale und Bewegung** bleiben die der Fläche dahinter. Nur wo das gebrochene Bild sie ersetzt, zählt die Bewegung des Glases. Die Normale gilt für alles Durchsichtige: Die Verdeckung (GTAO) liest auch die Tiefe dahinter.

**Samt** nutzt `sheen` von three (`VelvetMaterial` in `roomMaterial.ts`, Farbe und Breite im Rezept `samt`). Der Schimmer entsteht aus den Lampen und dem gebackenen Licht: Im Dunkeln bleibt der Stoff dunkel. Er hat deshalb auch keine warme Lichtkante (`edgeLight`). Der Schalter übersetzt nur die Samtmaterialien neu, das kann im Menü kurz stocken. Ausgeschaltet kostet er nichts. Dann steht der mittlere Schimmer in der Farbe (`plainVelvet`) und folgt ihr, damit Muster sichtbar bleiben.
