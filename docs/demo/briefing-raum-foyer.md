# Briefing Raum: foyer „Die Rotunde“

Teil des [Briefings für Claude Design](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/foyer/room.svg`. Abgeglichen mit `demo/rooms/foyer/room.json` und `room.svg`. Die [Raumdaten](#raumdaten) unten sind die Referenz für Lage, Logik und Zustände.

## Rolle in der Demo

- Verteiler zu den vier Sälen. Hier beginnen Intro und Finale.
- Zeigt Ausgänge, eine gesperrte Tür, einen Zustandswechsel am Tor und viele kleine Raumanimationen.
- Die Siegeltafel ist der Fortschrittsbalken des Spiels: Jedes gefundene Siegel erscheint in seiner Mulde. Mit allen vier glänzt die Tafel.
- Im Finale geht das Tor auf, es wird Nacht, der Putto bekommt einen Partyhut, und ein Feuerwerk steigt.

## Block „Foyer“

```
Die Rotunde: Eingangshalle eines kleinen, stolzen Museums. Festlich, erwartungsvoll, leicht verstaubt.
Blick frontal auf die runde Rückwand, darüber der Ansatz einer Kuppel mit Rippen und zwei kleinen Bogenfenstern.
In der Mitte das Große Tor, ein hoher Rundbogen mit schweren Flügeln, Messingbeschlägen und zwei Türringen.
Im Schlussstein des Torbogens ein Kupferstern. Hinter dem Tor liegt die Lichtquelle des Raums:
Durch den Mittelspalt dringt goldenes Licht, die Wand glüht um das Tor am hellsten und wird zu den Rändern dunkel.
Über dem Tor die Siegeltafel mit vier runden, leeren Mulden, darüber eine kleine Bogenkrone mit Stern,
darunter eine Konsole. Die Tafel wirkt wie ein Versprechen.
Links und rechts je zwei Rundbogentüren zu den Sälen, über jeder ein Medaillon mit Bildzeichen in Kupfer:
Bilderrahmen (Galerie), Zahnrad (Werkstatt), Theatermaske (Bühne), Blitz (Maschinenraum).
Die Maschinenraumtür trägt zusätzlich ein kleines Schild mit erhobener Hand: nur für Personal.
Zwei Wandfackeln flankieren das Tor. Vom Kuppelscheitel hängt ein Kronleuchter, eine Kerze fehlt.
Durch die Kuppel fallen zwei schräge Lichtbahnen, in denen Staub tanzt.
Vor dem Tor ein Brunnen: flaches Becken, Mittelsäule mit Schale, darauf ein steinerner Putto mit Flügeln,
der mit einer Lupe zum Tor späht und ein winziges Klemmbrett unter dem Arm trägt.
Aus der Schale steigen drei Wasserbögen ins Becken. Wasser in #5ac8ff, halbtransparent.
Zwei schlanke Säulen tragen die Kuppel. Vorn links und rechts enden die Geländer einer Treppe.
Der Boden ist ein Mosaik aus Ringen um den Brunnen, ein roter Läufer führt nach vorn.
Siegel-Motiv: rote Wachsscheibe (#ff6a5a, Schatten dunkler) mit welligem Rand und zwei Bändern,
darin ein goldenes Medaillon #ffcf6b mit fünfzackigem Stern in Kupfer #c9824a.
Finale: Hinter dem offenen Tor eine Nacht mit Mond, Hügeln und Sternen. Über den ganzen Raum legt sich
von oben ein Nachtschleier. Feuerwerk: Funkensterne in Gold, Grün, Blau und Violett, mit weichem Schein.

Technische Vorgaben Raum foyer (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-saeule-links,
  layer-mid-saeule-rechts, layer-mid-brunnen, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Wand und Kuppel bis y 190. Hellster Punkt der Wand um (960,430).
  Kuppelfenster als Rundbögen x 604–696 und x 1224–1316, y 14–94.
  Teil staub-1: Lichtbahn x 612–880, y 135–700, halbtransparent.
  Teil staub-2: Lichtbahn x 1040–1308, y 135–700, halbtransparent.
  Wandsockel y 650–742, Wandpfeiler links und rechts der Säle und neben den Fackeln.
  Vier Türen als Rundbögen genau auf den Formen ihrer Hotspots, Öffnung dunkel #2a181d, Schwelle y 742–752.
  Medaillons mittig über jeder Tür, Ellipse 68 × 48 um (x,424), darin das Bildzeichen.
  Personal-Schild x 1610–1650, y 586–632 auf der Maschinenraumtür.
  Torrahmen genau auf der Form von hotspot-tor (x 800–1120, Bogenscheitel y 380).
  Schlussstein x 944–976, y 384–412. Toröffnung dunkel: M828,742 L828,482 Q960,334 1092,482 L1092,742 Z.
  Teil tor-zu: geschlossene Torflügel, füllen die Öffnung, mit Lichtspalt in der Mitte.
  Teil tor-offen: dieselbe Öffnung mit Nachthimmel, Mond und Hügeln,
  Flügel nach innen geschwenkt (x 828–870 und x 1050–1092).
  Teil sterne: etwa 14 Sterne #fff8e0, Radius 1,6, im Nachthimmel der Toröffnung, x 856–1078, y 430–612.
  Teil tafel-glanz: goldener Schein, Ellipse 300 × 140 um (960,271), hinter Krone und Tafel.
  Krone x 918–1002, y 217–237 mit Stern. Konsole x 880–1040, y 306–314.
  Siegeltafel x 866–1054, y 236–306, Ecken gerundet, mit vier leeren dunklen Mulden,
  Radius 18, Mitten (896,271), (939,271), (982,271), (1025,271).
  Teile siegel-galerie, siegel-werkstatt, siegel-buehne, siegel-maschinenraum, von links nach rechts:
  je ein Siegel nach dem Siegel-Motiv, Scheibe Radius höchstens 18, genau auf seiner Mulde, Bänder bis y 295.
  Fackelhalter x 766–796 und x 1124–1154, Oberkante y 440, Schaft bis y 486.
  Teil flamme-links: Flamme #ffd84a innen, #ff8a2a außen, Fuß auf (781,440), etwa 60 hoch. Drehpunkt (781,440).
  Teil flamme-rechts: ebenso, Fuß auf (1139,440). Drehpunkt (1139,440).
  Teil kronleuchter: x 860–1060, y 0–185, hängt an einer Kette vom Punkt (960,0). Drehpunkt (960,0).
  Museumsschild x 1478–1548, y 560–640 rechts neben der Maschinenraumtür.
  Boden ab y 742 bis zum unteren Bildrand, Mosaikringe um (960,885), Läufer x 872–1048, y 936–1080,
  Lichtfleck vor dem Tor.
- layer-mid-saeule-links (Basislinie 820): Säule x 444–556, y 122–828.
  Sockel genau auf dem Loch (450,795) (550,795) (556,830) (444,830).
- layer-mid-saeule-rechts (Basislinie 820): Säule x 1364–1476, y 122–828.
  Sockel genau auf dem Loch (1370,795) (1470,795) (1476,830) (1364,830).
- layer-mid-brunnen (Basislinie 900), von hinten nach vorn:
  Mittelsäule x 948–972, y 790–862, Schale x 912–1008, y 776–800.
  Putto auf der Schale x 890–1020, y 672–776.
  Teil partyhut: violetter Spitzhut mit goldenen Streifen auf dem Kopf des Putto, x 944–977, y 627–693.
  Teil wasser: drei Wasserbögen x 884–1036, y 746–872, Fuß auf der Wasserfläche. Drehpunkt (960,872).
  Becken x 780–1140, y 848–934, Fuß genau auf dem Loch (820,840) (1100,840) (1140,930) (780,930).
  Wasserfläche als flache Ellipse um (960,872).
- layer-foreground, von hinten nach vorn:
  Geländerenden x 0–124 und x 1796–1920, y 818–1080.
  Teil nacht: Nachtschleier über das ganze Bild, die Toröffnung ausgespart.
  Verlauf #0e0a20 oben 84 % Deckkraft, ab halber Höhe durchsichtig, kleine Sterne im oberen Drittel.
  Teile feuerwerk-1, feuerwerk-2, feuerwerk-3, feuerwerk-4: je ein Funkenstern, klein gezeichnet
  (Radius etwa 30), Mitten (640,300), (1280,300), (820,140), (1100,140). Drehpunkt jeweils die Mitte.
  Die Engine vergrößert sie auf etwa das 4,5-Fache. Danach die Vignette.
- Begehbare Fläche, freier Boden: (140,740) (1780,740) (1880,1060) (40,1060), ohne die drei Löcher.
- Teile, genau diese 20: staub-1, staub-2, tor-zu, tor-offen, sterne, tafel-glanz, siegel-galerie,
  siegel-werkstatt, siegel-buehne, siegel-maschinenraum, flamme-links, flamme-rechts, kronleuchter,
  partyhut, wasser, nacht, feuerwerk-1, feuerwerk-2, feuerwerk-3, feuerwerk-4.
- Hotspots, wörtlich als letzte Gruppe (die spätere Form liegt oben):
<g id="hotspots">
  <path id="hotspot-tuer-galerie" d="M206,742 L206,520 Q290,436 374,520 L374,742 Z" fill="transparent"/>
  <path id="hotspot-tuer-werkstatt" d="M586,742 L586,520 Q670,436 754,520 L754,742 Z" fill="transparent"/>
  <path id="hotspot-tuer-buehne" d="M1166,742 L1166,520 Q1250,436 1334,520 L1334,742 Z" fill="transparent"/>
  <path id="hotspot-tuer-maschinenraum" d="M1546,742 L1546,520 Q1630,436 1714,520 L1714,742 Z" fill="transparent"/>
  <rect id="hotspot-schild-foyer" x="1478" y="560" width="70" height="80" fill="transparent"/>
  <rect id="hotspot-siegeltafel" x="866" y="236" width="188" height="70" fill="transparent"/>
  <path id="hotspot-tor" d="M800,742 L800,470 Q960,290 1120,470 L1120,742 Z" fill="transparent"/>
  <path id="hotspot-brunnen" d="M900,640 L1020,640 L1020,848 L1140,862 L1140,934 L780,934 L780,862 L900,848 Z" fill="transparent"/>
</g>
```

## Lage auf einen Blick

| Was | Wo | Warum |
|---|---|---|
| Türen | auf den vier Tür-Hotspots, Schwelle y 742 | Spieler klickt die Tür, Lio geht zur Schwelle (290/670/1250/1630, 775) |
| Tor | Rahmen x 800–1120, Öffnung x 828–1092, y 408–742 | Zum Öffnen geht Lio nach rechts vorn (1330,1000), nicht vor das Tor |
| Säulen | Mittelebenen, Basislinie 820, Sockel in den Löchern | Figuren an den Türen (y 775–805) laufen dahinter |
| Brunnen | Mittelebene, Basislinie 900, Becken im Loch | steht vor dem Tor, `walkTo` des Brunnens (960,975) liegt davor |
| Lio | Start (800,1000), Blick nach hinten | links vor dem Brunnen, Kolben kommt im Intro zu ihm |
| Kolben | steht bei (1170,780), im Intro bei (1120,985) | Fläche dort frei halten |
| Finale | Lio bei (590,1000), Kolben bei (1330,1000) | beide vorn, das offene Tor bleibt frei im Blick |
| Feuerwerk | in `layer-foreground`, über den Figuren | die Funkensterne wachsen über Wand und Kuppel |

`hotspot-brunnen` umfährt Putto, Säule und Becken und liegt nach `hotspot-tor`. So gewinnt der Brunnen dort, wo er vor dem Tor steht, und das Tor bleibt links und rechts davon klickbar.

## Raumdaten

Stand der `room.json`. Fläche und Löcher stehen oben im Block. Tiefe far `y 740, scale 0.62`, near `y 1060, scale 1.0`. Spawns: `start` (800,1000) back, `von-galerie` (300,805), `von-werkstatt` (670,805), `von-buehne` (1250,805), `von-maschinenraum` (1630,805), alle front. „Alle vier“ heißt unten: `item.galerie.siegel.taken`, `siegel.werkstatt`, `siegel.buehne` und `siegel.maschinenraum` sind gesetzt.

| Hotspot | Name | `walkTo`, Blick | Verben, Logik |
|---|---|---|---|
| `hotspot-tuer-galerie` | Saal der Tiefe | (290,775) back | `exit` galerie / `von-foyer`, `look` |
| `hotspot-tuer-werkstatt` | Werkstatt der Dinge | (670,775) back | `exit` werkstatt / `von-foyer`, `look` |
| `hotspot-tuer-buehne` | Bühne der Erzählung | (1250,775) back | `exit` buehne / `von-foyer`, `look` |
| `hotspot-tuer-maschinenraum` | Maschinenraum der Logik | (1630,775) back | `exit` mit `if hubert.erlaubnis`, `else`: Lio liest das Schild, Kolben verweist auf Hubert. `look` |
| `hotspot-schild-foyer` | Museumsschild | (1510,780) back | `look` erklärt Ausgänge, `take` |
| `hotspot-siegeltafel` | Siegeltafel | (880,780) back | `look` mit `if`: alle vier, mindestens eins, keins. `use`, `take`, `useItem.siegel` |
| `hotspot-tor` | Das Große Tor | (1330,1000) back | `look` mit `if foyer.tor-offen`. `open` und `use`: bei allen vier `startCutscene finale`, sonst ein Hinweis je leerer Mulde. `useItem.siegel` |
| `hotspot-brunnen` | Brunnen mit Putto | (960,975) back | `look`, `talk` mit `wait`, `use`, `take`, `useItem` funkenpulver und zahnrad |

| Teil | Ebene | Sichtbar | Animation |
|---|---|---|---|
| `staub-1`, `staub-2` | `layer-background` | immer | `opacity` 0,55 ↔ 1, 7 s, `delay` 0 / 1,3 |
| `tor-zu`, `tor-offen` | `layer-background` | `not foyer.tor-offen` / `foyer.tor-offen` | – |
| `sterne` | `layer-background` | `foyer.tor-offen` | `opacity` 1 ↔ 0,45, 3 s |
| `tafel-glanz` | `layer-background` | alle vier | `opacity` 0,6 ↔ 1, 2 s |
| `siegel-galerie` bis `siegel-maschinenraum` | `layer-background` | je ihr Siegel-Flag, sonst die leere Mulde | – |
| `flamme-links`, `flamme-rechts` | `layer-background` | immer | `scaleX`/`scaleY`, 0,62 s / 0,54 s, `origin` (781,440) / (1139,440) |
| `kronleuchter` | `layer-background` | immer | `rotate` ±1,4 Grad, 6 s, `origin` (960,0) |
| `partyhut` | `layer-mid-brunnen` | `foyer.tor-offen` | – |
| `wasser` | `layer-mid-brunnen` | immer | `scaleY` 0,96 bis 1,07, 1,4 s, `origin` (960,872) |
| `nacht` | `layer-foreground` | `foyer.tor-offen` | `opacity` 0 → 1 in 2,5 s, dann bleibt sie (Dauer 600 s) |
| `feuerwerk-1` | `layer-foreground` | `any[foyer.feuerwerk-gross, foyer.feuerwerk-klein]` | `scale` 1 → 4,1 → 4,5 und `opacity` 1 → 0, 2,2 s, `origin` (640,300) |
| `feuerwerk-2` bis `feuerwerk-4` | `layer-foreground` | `foyer.feuerwerk-gross` | wie `feuerwerk-1`, `delay` 0,3 / 0,7 / 1,1, `origin` = Mitte |

Während ihres `delay` zeigt die Engine die Feuerwerksteile in der Ruhepose, also klein und voll sichtbar.

Platzierung: `kolben` (1170,780) left, `walkTo` (1080,800). `look`, `talk` startet den Dialog `kolben-foyer`, `give` funkenpulver, siegel und oelkanne mit je einem Satz.

`onEnter`: Ohne `foyer.intro-gesehen` startet die Sequenz `intro`. Sonst, bei allen vier und noch geschlossenem Tor: Kolben zeigt auf das Tor und drängelt.

Sequenz `intro`: Kolben läuft zu (1120,985), Lio blickt nach rechts, Kolben nach links. Begrüßung, `verbeugen`, `zeigen`, Erklärung der Siegel und der Steuerung. Kolben geht zurück auf (1170,780), dann `setFlag foyer.intro-gesehen`.

Sequenz `finale`: `setFlag foyer.tor-offen` (Tor, Nacht, Sterne, Partyhut). Erst geht Lio nach (590,1000), dann Kolben zu `hotspot-tor` (1330,1000). Beide blicken nach hinten. Mit `hasItem funkenpulver`: `removeItem`, `setFlag foyer.feuerwerk-gross`. Sonst `setFlag foyer.feuerwerk-klein` (nur `feuerwerk-1`). `wait` 3 s, Kolbens Schlussworte nach vorn, `verbeugen`, Lio `jubeln`, `wait` 1,5 s, `endGame`.

Dialog `kolben-foyer`: Fragen zum Kabinett und zu den Siegeln, „Wo geht’s weiter?“ (solange ein Siegel fehlt, Hinweis nach Stand, liest auch `hubert.erlaubnis`), „Bringen Sie mich zur Bühne!“ (`changeRoom` buehne), „Ich habe alle vier!“ (nur mit allen vier) und Abschied.

## Abnahme-Checkliste

- [ ] Checkliste aus [Räume](briefing-raeume.md#abnahme-checkliste) bestanden.
- [ ] 20 Teile, 8 Hotspots, 3 Mittelebenen, kein weiteres `data-part`.
- [ ] Siegel in den Mulden gleichen dem Siegel-Icon (Form und Farben).
- [ ] Kronleuchter pendelt an der Kette um (960,0), nicht um seine Mitte.
- [ ] Wasser wächst aus der Wasserfläche nach oben, Flammen flackern über ihrem Halter.
- [ ] Mit allen Siegeln glänzt die Tafel, ohne Krone und Mulden zu überdecken.
- [ ] Mit offenem Tor erscheinen Nacht, Sterne und Partyhut. Die Toröffnung bleibt vom Nachtschleier frei.
- [ ] Großes Feuerwerk: Alle vier Funkensterne wachsen um ihre Mitte, ohne zu wandern, und verblassen.
- [ ] Lio bei (590,1000) und Kolben bei (1330,1000) verdecken das offene Tor nicht.
- [ ] Lio geht bei y 800 an einer Säule vorbei: Die Säule verdeckt ihn. Bei y 850 geht er davor.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Foyer“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Die aktuelle `demo/rooms/foyer/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/foyer/room.svg`.
