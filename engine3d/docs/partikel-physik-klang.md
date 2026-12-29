# Partikel, Physik und Klang

Bildstimmung, Verwandlung, Flüssigkeit und Hitzeflimmern stehen in [effekte.md](effekte.md).

## Effekte (`src/features/effects`)

Was es gibt, steht in `world3d/<raum>/emitters.json`, wie es aussieht, in einer Datei je Effekt. Ort und Richtung liefert der Knoten `emit:<name>` der GLB: Die Teilchen fliegen in seine Richtung +Z, so setzt sie `kit.marker("emit", name, ort, richtung)`. Fehlt die GLB noch, gilt der Ersatzpunkt in `greyPoints.json`.

| `effect` | `rate` | Knoten |
|---|---|---|
| `sparks` | Funken je Sekunde. Mit `phase` und `burst` stattdessen `count` Funken je Schlag | Mitte der Schlagfläche |
| `squeak` | Stöße je Sekunde | Mitte des quietschenden Kopfs |
| `steam` | Schwaden je Sekunde | Austritt, Richtung des Strahls |
| `breath` | **Atemzüge je Sekunde**, ruhig rund 0,25. Jeder ist ein Hauch von gut 1 s. Mit „Bewegung verringern“ läuft er weiter wie die übrigen Teilchen | Mund, Richtung des Blicks |
| `embers` | Glutpunkte je Sekunde | Mitte des Glutbetts, Richtung des Zugs |
| `flame` | **Breite des Feuers in m**, die Höhe ist etwa das 1,25-fache. Beim Anfachen schlägt es 4 s lang hoch (`surge`) | Mitte des Glutbetts, auf den Kohlen |
| `water` | Spritzer je Sekunde am Aufschlag eines Strahls, dazu Ringe und Lichtnetz (Kaustik) auf dem Grund. `color` tönt | auf dem Wasserspiegel, Richtung hoch und vom Becken weg |
| `drip` | Tropfen je Sekunde. Sie fallen auf die erste Fläche unter dem Knoten und zerspringen | Tropfkante |
| `firework` mit `burst` | **Halbmesser der Blüte in m**, `count` Sterne | Mitte der Blüte, Richtung des Aufstiegs. Start darunter auf dem Boden, ferne Raketen vom See |
| `firework` ohne `burst` | Wunderkerze: Funken je Sekunde | Fuß des Drahts, Richtung des Drahts |
| `dust` | Teilchen je m³ im ganzen Raum | beliebig |
| `heat` | Stärke des Flimmerns, dazu `size`, `offset`, `rest`. Steht in `effekte.json`, siehe [Effekte](effekte.md#hitzeflimmern) | Fuß der heißen Luft |
| `snow` | Flocken je m³, dazu `area`, `top`, `bottom`, `wind`, `figures`. Steht in `effekte.json`, siehe [Schneefall](vertrag/effekte.md#schneefall) | beliebig |

- **Zeit statt Bildrate:** Der Hauptprozessor schreibt ein Teilchen nur bei der Geburt und beim Aufprall (`ballistics.ts`), dazwischen rechnet das Vertex-Programm. Stöße kommen genau zum Zeitpunkt der Phase, auch mitten im Bild.
- **Blitz:** Ein Effekt mit `burst` bringt sein Licht mit. Farbe, Stärke und Reichweite stehen unter `lights.<name>` in `emitters.json`. Wer die Lichter des Raums baut, lässt Einträge aus, die wie ein Effekt mit `burst` heißen.
- **Feuerwerk:** `burst.at` ist der Start, die Blüte kommt 0,6 s später (`RISE` in `shells.ts`), darauf sitzt der Klang. Alle Raketen und die Wunderkerze eines Raums teilen sich eine Lampe (`lamp` in `types.ts`), ihre Werte stehen unter `lights.feuerwerk-1`. Die Formen (Kugel, Ringe, Weide, Kreuzschlag) wechseln je Schuss. Eine Phase beginnt bei 0, ein Start genau bei 0 fiele in der ersten Runde aus, deshalb `0.001`.
- **Eigener Durchgang:** Alles außer Staub, Schnee und heißer Luft zeichnet `overlay.ts` nach der Bildkette. Im Hauptpass würde Rauch Normale und Bewegung überschreiben. Leuchten (Bloom) gibt es dort nicht, der Lichthof steckt im Effekt selbst.
- **Staub** liegt im Hauptpass und nimmt nur Lichter mit `castShadow` voll an. Mehr Lichtbahnen heißt also: mehr Lichter mit Schatten, keine Änderung am Staub. Der Kantenglättung meldet er sich mit einer Maske, sonst zöge er Striche ([Kantenglättung](kantenglaettung.md)). `rate` gilt immer: `emit` schaltet ihn nicht.
- **Schnee** liegt ebenfalls im Hauptpass (`snow.ts`). Ort, Größe und Deckung jeder Flocke folgen allein aus der Zeit (`snowField.ts`), deshalb kosten Laden, Pause und Wiederkommen nichts. Er deckt, statt nur Licht zu addieren, sonst überstrahlte er vor hellem Grund. Im Schatten bekommt er das gebackene Licht aus der Mitte seiner Fläche (`air` in `types.ts`), sonst wären die Flocken dort schwarze Punkte. Lampen rechnen nur, wo ihr Licht hinkommt (`skipLamps`). Ist das Bild unscharf (Gespräch), werden kleine Flocken breiter und blasser (`LOOK.blurred`): Die Tiefenschärfe rechnet mit der Fläche dahinter und risse Punkte von zwei Bildpunkten in Fransen.
- **Neuer Effekt:** eine Datei mit einer `EffectFactory` (`types.ts`) und eine Zeile in `registry.ts`. Funkelnde Sterne: `glowingMaterial` mit eigener `color`. Aufprall: `flightLegs`, die weiteren Abschnitte bekommt `spawn` als `later`. Nasses: `wet.ts`.
- **Unsichtbare Räume** rechnen nichts. Kommt ein Raum zurück, holen die Effekte nach, was noch leben würde.

```
npm run series -- --query "room=werkstatt&flags=werkstatt.presse-repariert" --view "7.5,1.3,3.4>7,0.75,0.7@38" --step 4
npm run bench -- --scene game --case "aus=room=werkstatt&effects=0;an=room=werkstatt"
```

Bewegung beurteilt man an einer Folge, nie an einem einzelnen Bild. `series` zeigt acht Bilder im Abstand von 83 ms, dazwischen laufen echte 60 Bilder je Sekunde.

## Physik (`src/features/physics`)

In der Werkstatt rechnet Rapier die 54 Zahnräder in der Glaskugel, das Rad, das in die Schale rutscht, und die Kette mit Lasthaken. Es läuft in einem eigenen Faden (`worker.ts`), damit kein Bild darauf wartet, und nur, solange sich etwas bewegt.

- **Anstöße:** Kurbeln (`interactionStarted` am Spender) spielt den Clip `kurbeln`, wenn dabei ein Zahnrad ins Inventar kam, sonst `klonk`. Die Kette schwingt beim Eintreten und zittert bei jedem Schlag der Presse. Stärken stehen in `index.ts` und `crank.ts`.
- **Maße** kommen aus `assets-src/spender/layout.ts` und `assets-src/kette/layout.ts`. Wer dort etwas ändert, startet danach die Tests.
- **Ohne Browser prüfen:** `simulate.ts` ist der Rechenfaden ohne Faden, die Tests schicken ihm dieselben Nachrichten.

## Klang (`world3d/<raum>/sounds.json`)

Alle Klänge rechnet der Code (`src/features/sound/blocks`), es gibt keine Tondateien. Ein neuer Raum braucht nur eine `sounds.json`. Anhören: `npm run dev`, dann `http://127.0.0.1:5301/klang.html` (Hörproben mit allen Bausteinen). Mit `npm run spiel -- hauptspiel` zeigt sie auch Gänge durch die Räume des Prologs (`page/takes.ts`).

```json
{ "schemaVersion": 1,
  "signals": { "klang-licht": { "when": { "flag": "buehne.scheinwerfer-an" }, "drives": [{ "do": "sound", "sound": "licht-an" }] } },
  "sounds": {
    "hall": { "sound": "hall-theater", "gain": 0.3 },
    "boden": { "sound": "boden-teppich", "gain": 0.6 },
    "licht-an": { "sound": "scheinwerfer-an", "node": "hotspot:hotspot-scheinwerfer", "gain": 0.9 } } }
```

`sound` nennt den Baustein. Seine Art und der Schlüssel entscheiden, wann er erklingt (`loop` ist deshalb nicht nötig):

| Art des Bausteins | erklingt |
|---|---|
| Dauerklang (`brunnen`, `raumton-…`) | solange ein Drive ihn anschaltet, ohne Drive immer. Mit `phase` folgen Lautstärke und Tempo der Drehzahl |
| Geräusch mit `phase` und `at` | an diesen Stellen jeder Umdrehung |
| Geräusch, das ein Drive nennt | einmal, wenn der Drive angeht. Nicht beim Betreten des Raums. Nennt der Baustein `after`, erst wenn der Drive so viele Sekunden ohne Pause an ist (`waage-gleich-a`). Im Menü steht diese Zeit still. Wird die Sequenz übersprungen, in der es begann, endet es in 0,6 s, sobald [der Raum am Ziel steht](vertrag/szene.md#überspringen) (`oneShots.ts`) |
| anderes Geräusch | auf Zuruf, der Schlüssel ist der Name: `<ziel>-<verb>` (`use`, `take`, `open`), `<ziel>-<gegenstand>`, `<ziel>`, eine Zwischensequenz (`applaus`), eine Figurenanimation (`fegen`), `nehmen` oder `nehmen-<gegenstand>` (ein Splitter klingt nur mit eigenem Eintrag, sonst schweigt er: Seinen Klang setzt die Szene), `tuer-auf`, `tuer-zu`, für eine bestimmte Tür `tuer-auf-<nachbarraum>`. Der genauere Name gewinnt |
| Schritt (`boden-…`) | Schlüssel `boden` überall, `boden-erhoeht` auf Podest und Treppe (`frame.floor` über 10 cm), `boden-<zustand>` (`boden-nass`) überall, solange ein Drive ihn anschaltet, jeder andere nur auf den Körpern seines `node` oder Assets (`gitterroste`) |
| `hall-…`, `musik-…` | je Raum höchstens einer. `gain` ist beim Hall der Anteil am Klang |

- **Ort:** `node`, sonst der Hotspot oder das Asset, mit dessen ID der Schlüssel beginnt (`uhr-tick` → `uhr`). Ohne Ort klingt es überall.
- **Text im Dunkeln:** `caption` zeigt ein Geräusch als Text, dort, woher es kommt ([Vertrag](vertrag/geraeuschtext.md), `src/features/sound/captions/`). In einem Raum mit solchen Texten rückt das Ohr nicht mehr seitlich zur Spielfigur, damit Ton und Text immer von derselben Seite kommen.
- **Nebenan:** Räume, die ein Ausgang verbindet, sind dumpf zu hören, aber nur Klänge mit Ort. Bei offener Tür wird es heller.
- **Phasen:** `klang-werk` spiegelt die Phase eines Assets. Gibt es die echte Phase, in `sounds.json` auf sie umstellen und die Kopie löschen. Weichen die Werte ab, wird der Test rot.
- **Takt eines Clips:** Heißt eine Phase wie eine Clip-Schleife im Raum (`zucken`, Drehzahl 60 geteilt durch die Länge des Clips), zählt die Stelle im Clip. So rastet der Vogel hörbar, wenn er zuckt, auch nach erneutem Betreten. Kennt eine Figur des Raums den Clip (`wischen-ruhig` des Hausmeisters), klingt er nur, solange sie ihn zeigt, und dort, wo sie steht.
- **Höchstmenge erreicht:** `<ziel>-<verb>-voll` ersetzt das Geräusch des Griffs, wenn der Kern den Gegenstand ablehnt (`hotspot-spender-use-voll`).
- **Offener Durchgang:** Türen mit `open` in `base.json` haben kein `tuer-auf` und `tuer-zu`. Schneidet eine Tür (`how`), gibt es nur `tuer-zu` im neuen Raum (`doorSound` in `hearing.ts`).
- **Tür bei „Bewegung verringern“:** `tuer-auf` erklingt am Beginn der Blende und verklingt mit dem alten Raum, `tuer-zu` an ihrem Ende im neuen. Mit `how` gibt es auch hier nur `tuer-zu`.
- **Bewegung und Schlag:** Beginnt ein Geräusch mit einer Bewegung, steckt die Verzögerung im Baustein (`schalter-schlag`: 0,33 s, `schachtklappe`: Riegel bei 0 s, Klappe bei 0,34 s). `rooms.test.ts` vergleicht mit den Federn und Takten der Assets. Beide Klänge der Tischlampe beginnen mit `zimmer.lampe-aus`: `docht-dreht` folgt den zwei Zügen in Reginas Clip, `flamme-erlischt` endet mit dem Glühen der Flamme.
- **Klang aus einer Szene:** Kameraszenen eines Spiels stellen Dauerklänge ein und rufen einzelne Geräusche über `soundBoard` (`src/features/sound/board.ts`): `lead` für Anteile je Dauerklang und den Ort des Hörers, `play` für ein Geräusch, `hush` nach einem Sprung. Baustein und Lautstärke stehen auch hier in `sounds.json`. Schlüssel mit der Vorsilbe `szene-` gehören allein der Szene, ein solcher Dauerklang schweigt ohne sie.
- **Klang der Oberfläche:** `soundBoard.play({ key, block: true })` spielt den Baustein `key` ohne Eintrag in `sounds.json`, ohne Ort und in jedem Raum gleich, so das Rezeptbuch (`src/ui/book/sounds.ts`). Vorher einmal `soundBoard.order([…])` rufen, sonst ist der erste Einsatz stumm. Die Rückgabe von `play` bricht genau dieses Geräusch ab.
- **Kapitel 1, Leuchtstein:** Er klingt im Magazin in drei Schichten (`stein-grund`, `stein-mitte`, `stein-hell`). Jedes falsche Regal nimmt die oberste weg, `stein-erlischt` endet mit dem Licht (`STONE_OUT` in `blocks/magazin.ts` ist `offMs` in `szenen.json`). Er ist ein Ding, kein Wesen: kein Puls, kein Atem, kein Ton, der absinkt. Danach bleibt nur `raumton-dunkel`.
- **Kapitel 1, Takt des Kessels:** `klang-kessel` schlägt „Blubb, blubb, Pause“ wie in `raetsel-r03-ruehren`, eine Sekunde je Wort, am Ende eine Sekunde Luft. Der Dialog setzt `k1.r03.takt-2` und `k1.r03.takt-3`, dann wechselt der Klang mit. Solange Vita rührt, klingt statt der weichen Blase (`kessel-blubb`) ein kurzer, heller Schlag (`kessel-schlag`), der auch auf kleinen Lautsprechern trägt. Sieden und Ofen laufen dann als `kessel-leise` und `ofen-leise`, damit zwischen den Schlägen Pause ist. `kesseltakt.test.ts` misst den Abstand zum Grund: im Mittel mindestens 22 dB, über 250 Hz 19 dB. Unter 700 Hz gehört alles den Blasen: Ein neuer Dauerklang am Kessel bleibt darüber.
- **Kapitel 1, Platz:** Bis zum Gebet weht `lied` herüber (in der Ankunft mit einer Pause im Tor), von weit weg und doch zu erkennen: Dort, wo Vita steht, liegt es in seinem Tonbereich (280 bis 620 Hz) 0 bis 4 dB über Wind und Feuer. Wer einen davon ändert, prüft das mit `platzKlang.test.ts`. Jedes Feuer hat einen eigenen Baustein (`feuer`, `feuer-2` bis `feuer-4`), sonst knackten alle zugleich.
- **Kapitel 1, Ankunft am Platz:** Vor dem Tor hört man Wind, Krähen und ferne Stimmen (`draussen`), dazu das `lied`. Mit der Marke `im-tor` in `szenen.json` bricht beides ab, genau wenn das Tageslicht (`torlicht`) aus dem Bild geht. Im Tor bleibt nur das Summen von `incendium`. Lied und Feuer kommen mit `auf-dem-platz`, wenn das Bild auf die singenden Kinder schneidet, der Wind des Platzes nach der Szene. Alle hängen an der laufenden Szene: Wer sie überspringt oder später lädt, hört gleich den Platz. Wer die Kamerafahrt oder `torlicht` ändert, stellt die Marke nach, `platzLuftKlang.test.ts` rechnet den Anteil des Lichts im Bild aus.
- **Kapitel 1, Wache am Platz:** Alle zwei Minuten setzt fern eine Wache ihre Lanze auf, zweimal kurz nacheinander (`lanze`, `lanze-wieder`), der Nachhall steckt im Baustein. In Ankunft, Gebet, dem Gespräch danach und nachts bleibt sie still. Der Baustein ist nach zwei Sekunden verklungen, damit nichts in eine Szene hineinreicht, die gerade beginnt.
- **Kapitel 1, Nacht am Platz:** Statt `wind` weht nur `wind-nacht`, deutlich schwächer, und die Feuer schweigen. Die Klangfarben (`blocks/platzLuft.ts`) sind nach Hörproben angenommen. Der Name eines Bausteins ist der Startwert seines Zufalls: Umbenannt klänge er anders.
- **Kapitel 1, Lehrgang:** Je Jahreszeit klingt genau ein `fenster-…`, geschaltet mit denselben Flags wie die Stimmung in `effekte.json`. Ein Test hält beide zusammen. `saal-wartet` und `vorlesung` kommen dumpf aus der Tür zum Lehrsaal und nur, wenn dort Unterricht ist. Gutta pfeift das Lied vom Platz mit zu hoher Terz (`GUTTA_SHARP` in `blocks/lehrgang.ts`), aber nur, wenn er in seinem Zimmer ist. Beim Streit am Fenster schweigt erst das Haus, ab `plus.vorgestellt` treten Wind, Raumton und der Lehrsaal nebenan zurück. Die Schlüssel stehen in `sounds.json` nach Gruppen: Raum, Fenster, hinter den Türen, Türen, Dinge, Boden. Eine Treppe zu einem neuen Raum braucht `tuer-auf-<nachbarraum>` und `tuer-zu-<nachbarraum>` bei den Türen, ihre Stufen `boden-erhoeht` hinter `boden`.
- **Kapitel 1, Professorenzimmer:** Der Professor klopft beim ersten Betreten (`klopfen`), danach alle 25 bis 30 s (`klopfen-wieder`), bis der Hausmeister auftritt. Ab dann bleibt er still, auch bei offener Lagertür. Die Phase `klang-klopfen` hängt an der Bewegung `nicken`: Sie steht, bis das Signal angeht, und beginnt mit dem ersten Klopfen. Ohne diese Bewegung liefe sie dauernd, und zwei Klopfen könnten ineinanderfallen. `nicken` hebt und senkt das Auge im Schlüsselloch um 1 mm.
- **Kapitel 1, Bibliothek:** `seite-fliegt` beginnt mit der Bewegung der Seite auf dem Pult und legt sie nach `PAGE_FLIGHT` (2,2 s) hin, `fabula-blaettert` raschelt 1,6 s nach dem Abheben. Beide hängen wie die Bewegung an der Phase `lesen`. Wer das Tempo der Seite ändert, ändert alle drei, `bibliothekLicht.test.ts` vergleicht sie. Der Zufall im Baustein hat einen festen Startwert, denn genau diese drei Fassungen sind angenommen.
- **Kapitel 1, Magazin:** `stapel-gang-a`, `-h` und `-g` lassen einen Bücherstapel knarren, in jedem Gang gleich oft und gleich laut, damit keiner auffällt, und nur, solange der Stein leuchtet. Sie hängen an der Phase `klang-regale`, also an der Zeit und nicht an Vitas Schritten: Einen Auslöser „geht vorbei“ gibt es nicht.
- **Kapitel 1, Festsaal:** `regen` klingt genau dann, wenn der Regen im Fenster zu sehen ist, `stimmen` nur beim Fest (`blocks/festsaal.ts`). Beide stehen ohne Ort und tragen den Nachhall des Saals in sich, einen eigenen `hall-…` hat der Raum deshalb nicht. Sobald der Brief übergeben ist, bleibt der Regen als `regen-leise` im Hintergrund. In `feier-honor` und `feier-regina` setzt der erste Schritt `k1.s2.feier-gespraech`, der letzte löscht es, so lange gilt `stimmen-leise`. Die Klangfarbe ist nach Hörproben angenommen, `festsaalKlang.test.ts` hält sie fest. `fest-stimmen` hat eine höhere Grenze für Spitzen (`crest`), sonst klängen Becher und Bänke platt.
- **Kapitel 1, Unfall in Woche 6:** `unfall` spielt `kolben-birst` (`blocks/unfall.ts`): Schlag, Glas, ab `HUSH` (0,7 s) Stille mit einzelnen Scherben. Solange `k1.r06.knall` gesetzt ist, schweigen auch Ofen, Planetenwerk und Kessel. Wer das Flag früher löscht, holt den Raum mitten in die Stille zurück. Der Knall ist das lauteste Geräusch im Raum. Mit `gain` 0,7 greift die Begrenzung bei Lautstärke 0,7 auch dann nicht ein, wenn alles zugleich klingt.
- **Kapitel 1, Waage im Zimmer:** Jedes Ding auf der Schale schaltet neben seinem Bild auch seinen Klang (`waage-legt-…` am Teil in `beigabe.json`). Er beginnt mit dem Aufsetzen (`LANDS_AT` in `blocks/waage.ts`), der Balken kippt schon vorher (`TIPS_AT`), und die Ketten klirren in seinem Takt (`SWING`). `waage-gleich` kommt erst, wenn der Balken ruht, und gar nicht, wenn das Ding vorher wieder herunterkommt. Wer die Federn der Waage ändert, ändert die Zahlen mit, `waageKlang.test.ts` vergleicht sie. Die Klangfarbe ist nach Hörproben angenommen, und der Name eines Bausteins ist der Startwert seines Zufalls: Umbenannt klänge er anders.
- **Kapitel 1, Schwefel in der Prüfung:** `schwefel-weich` läuft, solange man ihn in der Schale köcheln sieht. Der Klang hängt in `beigabe.json` am selben Teil wie das Bild (`r05-weich`), es gibt keine zweite Bedingung. Er blendet wie jeder Dauerklang sanft ein und aus. Seine Klangfarbe ist nach Hörprobe angenommen (`schwefelKlang.test.ts`), die Blasen dürfen weiter herausragen als sonst in Schleifen (`crest`).
- **Kapitel 1, Sanduhr in der Prüfung:** `sanduhr-rinnt` hängt in `beigabe.json` am selben Teil wie der Strahl (`r05-sand-rinnt`) und schweigt deshalb in Gesprächen und Sequenzen. `sanduhr-leer` hört auf `clock.schwefel.10` und beginnt im selben Bild, in dem das Rieseln ausgeht. Wer danach lädt, hört ihn nicht noch einmal. Die Klangfarben sind nach Hörprobe angenommen (`sanduhrKlang.test.ts`).
- **Kapitel 1, Minispiele:** Die Bausteine für Kessel und Legetisch (`blocks/kesselspiele.ts`, `brauen.ts`, `legetisch.ts`) stehen noch in keinem Raum. `holz-zieht-a`, `trank-gelungen-a` und `messing-sitzt-a` sind nach Hörprobe angenommen. Das `-a` im Namen bleibt, denn der Name ist der Startwert des Zufalls: Umbenannt klängen sie anders. Zum Mitzählen bleibt `kessel-schlag`: Ein Zug mit dem Holz (`STROKE`, 0,75 s) ist vorbei, bevor der nächste Schlag kommt, auch wenn man spät rührt. `holz-ruehrt-langsam` und `-schnell` drehen je Runde in `TURN` Sekunden. Für die Hitze klingen nacheinander `kessel-siedet`, `sud-perlt` und `sud-wallt`. `pilze-plumpsen` und `mondtau-tropft` nennen ihre Zeitpunkte (`MUSHROOMS_AT`, `DEW_AT`), das Bild richtet sich danach. Am Legetisch klingt richtig und falsch gleich. `minispiele.test.ts` prüft das.
- **Kapitel 2, Kellerflügel:** Alle Kreuzungen sind derselbe Raum. Welche gerade gilt, sagt ein Flag `k2.r07.kreuzung-…`, und `kreuzungen.json` nennt je Kreuzung und Mündung einen Klang mit Text. Alles Übrige steht in `sounds.json`. Wer eine Richtung ändert, ändert Klang, Text und den Satz beim Ansehen der Mündung zusammen. `kapitel2Keller.test.ts` prüft, dass jede Richtung zu lesen ist und ein Echo leiser bleibt als das Original. Schritte, Schlüssel und Eimer sind vorhandene Bausteine als Platzhalter.
- **Tageszeit:** Je Tageszeit ein Eintrag unter `signals` in `sounds.json`, der alles anschaltet, was nur dann klingt (`klang-tag`, `klang-abend` im Korridor). Was kein Drive nennt, klingt immer.
- **Aufnahme als Datei:** `node tools/shots/hoerproben.mjs <ordner>` schreibt die Gänge als WAV, mit Orten, Weg und Nachhall wie im Spiel, und nennt Mittelwert und Spitze.
- **Pegel:** `npm run check -- klang` mischt jeden Raum beider Spiele im `OfflineAudioContext`, alles gleichzeitig. Bei Lautstärke 0,7 darf die Begrenzung nicht eingreifen.
- **Bedienung:** `ctx.settings.set({ muted, volume, music })`, `volume` von 0 bis 1. Alle drei bleiben über einen Neustart erhalten. Vor dem ersten Klick gibt es keinen Ton.
