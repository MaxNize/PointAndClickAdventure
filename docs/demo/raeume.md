# Demo-Räume: technischer Vertrag

Stand: Gerüst des Demo-Pakets „Das Kabinett der Kunststücke“ unter `demo/`. Diese Datei hält je Raum fest, wo Fläche, Löcher, Ebenen, Türen, Spawns und Platzierungen liegen und wo die noch fehlenden Hotspots, Raumteile und Animationen hinkommen. Sie ist die Grundlage für das Grafik-Briefing. Formate: [Asset-Vertrag: Raum](../architektur/asset-vertrag/raum.md), Stil: [Artstyle](../creative/guides/artstyle.md).

## Regeln für alle Räume

- Koordinaten in Raumeinheiten, viewBox `0 0 1920 1080`. Boxen als `x von–bis, y von–bis`, Punkte als `(x,y)`.
- Nach einem SVG-Tausch dürfen sich nur `walkable`, `walkTo`, `spawns`, `origin`, Basislinien und Platzierungen ändern. IDs, Teilnamen und Flags bleiben.
- Jeder Spawn, jedes `walkTo`, jede Figurenposition und jeder geplante Punkt unten liegt in der Fläche, außerhalb der Löcher und mindestens 10 Einheiten vom Rand. Jeder ist vom Eintritts-Spawn aus erreichbar (geprüft mit `findPath` der Engine).
- Was hinter einem Objekt verschwinden soll, steht in einer Mittelebene (Zeichenreihenfolge, FA-E-02). Niedrige Objekte im Hintergrund (Vitrinen) sind nicht höher gezeichnet, als ihr Loch tief ist. So überdeckt sie niemand falsch.
- Raumteile (FA-E-23) und Raumanimationen (FA-E-24) brauchen ein `data-part` im SVG und einen Eintrag in `parts` oder `animations`. Ein Teil ohne Eintrag ist ein Fehler (`room.part-unmapped`).
- Kolben ist in jedem Raum platziert, Figuren stehen mit `x`/`y` in der Fläche, damit Zwischensequenzen sie bewegen können.
- Status in den Tabellen: **da** = im Gerüst angelegt, **geplant** = Lage festgelegt, legt der Raum-Agent an.

## Flags im Gerüst

| Flag | gesetzt in | gelesen in |
|---|---|---|
| `foyer.intro-gesehen` | Stub `cutscenes/intro.json` | `onEnter` Foyer |
| `foyer.tor-offen` | Stub `cutscenes/finale.json` | noch nicht |
| `hubert.in-werkstatt` | Stub `cutscenes/hubert-rundgang.json` | `visibleIf` Hubert und Ölkanne, `onEnter` Werkstatt |
| `hubert.erlaubnis` | Werkstatt, Hubert `give.oelkanne` | Foyer, `exit.if` der Maschinenraum-Tür |
| `buehne.vorhang-offen`, `buehne.stueck-gesehen` | Stub `cutscenes/theaterstueck.json` | noch nicht |
| `galerie.besucht`, `werkstatt.besucht`, `buehne.besucht`, `maschinenraum.besucht` | `onEnter` des Raums | `onEnter` des Raums |

Die Dialoge `kolben-foyer`, `kolben-buehne`, `hubert-werkstatt` und die Sequenz `applaus` sind Stubs ohne Flags.

## foyer „Die Rotunde“

[room.json](../../demo/rooms/foyer/room.json), [room.svg](../../demo/rooms/foyer/room.svg). Tiefe: far `y 740, scale 0.62`, near `y 1060, scale 1.0`. Lichtquelle: Wandverlauf hinter dem Tor.

| Ebene | Basislinie | Inhalt |
|---|---|---|
| `layer-mid-saeule-links` | 820 | Säule x 444–560, y 122–828 |
| `layer-mid-saeule-rechts` | 820 | Säule x 1360–1480, y 122–828 |
| `layer-mid-brunnen` | 900 | Becken x 780–1140, y 848–934, Mittelsäule mit Figur x 890–1030, y 620–860 |
| `layer-foreground` | – | Geländerenden x 0–124 und 1796–1920, y 852–1080 |

- Fläche `outer`: `[[140,740],[1780,740],[1880,1060],[40,1060]]`
- Loch Brunnen: `[[820,840],[1100,840],[1140,930],[780,930]]`
- Loch Säule links: `[[450,795],[550,795],[556,830],[444,830]]`, Loch Säule rechts: `[[1370,795],[1470,795],[1476,830],[1364,830]]`
- Spawns: `start` (960,1000) back, `von-galerie` (300,805), `von-werkstatt` (670,805), `von-buehne` (1250,805), `von-maschinenraum` (1630,805), alle front

| Hotspot | Box | `walkTo`, Blick | Status |
|---|---|---|---|
| `hotspot-tuer-galerie` | x 206–374, y 436–742 | (290,775) back | da, `exit` galerie / `von-foyer` |
| `hotspot-tuer-werkstatt` | x 586–754, y 436–742 | (670,775) back | da, `exit` werkstatt / `von-foyer` |
| `hotspot-tuer-buehne` | x 1166–1334, y 436–742 | (1250,775) back | da, `exit` buehne / `von-foyer` |
| `hotspot-tuer-maschinenraum` | x 1546–1714, y 436–742 | (1630,775) back | da, `exit` mit `if` `hubert.erlaubnis` |
| `hotspot-schild-foyer` | x 1478–1548, y 560–640 | (1510,780) back | da |
| `hotspot-tor` | x 800–1120, y 290–742 | (960,775) back | geplant |
| `hotspot-siegeltafel` | x 866–1054, y 236–306 | (880,780) back | geplant |
| `hotspot-brunnen` | x 780–1140, y 620–934 | (960,975) back | geplant |

| Teil | Lage | Sichtbarkeit / Animation |
|---|---|---|
| `siegel-galerie`, `siegel-werkstatt`, `siegel-buehne`, `siegel-maschinenraum` | Mulden r 18 in der Siegeltafel bei (896,271), (939,271), (982,271), (1025,271) | jeweiliges Siegel-Flag |
| `tor-zu`, `tor-offen` | Torflügel x 828–1092, y 334–742 | `not foyer.tor-offen` / `foyer.tor-offen` |
| `kronleuchter` | x 860–1060, y 20–170 | `rotate`, `origin` (960,0) |
| `wasser` | Strahl x 900–1020, y 700–872 | `scaleY`, `origin` (960,872) |
| `staub-1`, `staub-2` | Lichtbahnen x 600–880 und 1040–1320, y 120–700 | `opacity`, `delay` 0 und 1.3 |
| `flamme-links`, `flamme-rechts` | über den Wandhaltern, Flammenfuß (781,440) und (1139,440) | `scaleX`/`scaleY`, `origin` am Flammenfuß |
| `feuerwerk-1` bis `feuerwerk-4` | Mitten (640,300), (1280,300), (820,140), (1100,140), je r 90 | `scale` + `opacity`, `origin` = Mitte |

Platzierung: `kolben` (1170,780) left, `walkTo` (1080,800). Intro-Ziel Kolben (1090,975) Blick left. Finale: Kolben `walkTo` `hotspot-tor` (960,775).

## galerie „Saal der Tiefe“

[room.json](../../demo/rooms/galerie/room.json), [room.svg](../../demo/rooms/galerie/room.svg). Tiefe: far `y 620, scale 0.45`, near `y 1060, scale 1.1`. Lichtquelle: Oberlicht x 870–1050, y 40–120.

| Ebene | Basislinie | Inhalt |
|---|---|---|
| `layer-mid-statue-links` | 830 | Sockel x 540–690, y 790–830, Statue bis y 540 |
| `layer-mid-statue-rechts` | 930 | Sockel x 1230–1410, y 880–930, Statue bis y 574 |
| `layer-foreground` | – | Vorhang rechts ab x 1600–1660 bis 1920, Kordelpfosten bei x 380 und 640, y 952–1080 |

- Fläche `outer`: `[[660,620],[1260,620],[1840,1060],[80,1060]]`
- Loch Vitrine 1: `[[990,665],[1130,665],[1138,715],[982,715]]`
- Loch Vitrine 2: `[[740,750],[920,750],[928,815],[732,815]]`
- Loch Vitrine 3: `[[940,850],[1140,850],[1150,925],[930,925]]`
- Loch Sockel links: `[[550,790],[680,790],[690,830],[540,830]]`, Loch Sockel rechts: `[[1240,880],[1400,880],[1410,930],[1230,930]]`
- Spawn: `von-foyer` (380,985) right

| Hotspot | Box | `walkTo`, Blick | Status |
|---|---|---|---|
| `hotspot-tuer-foyer` | Tür in der linken Wand, x 150–330, y 590–1007 | (300,950) left | da, `exit` foyer / `von-galerie` |
| `hotspot-schild-tiefe` | x 440–500, y 555–640 | (480,850) left | da |
| `hotspot-gemaelde` | Rahmen x 840–1080, y 300–520 | (860,650) back | geplant |
| `hotspot-vitrine-1` | x 982–1138, y 665–715 | (1060,735) back | geplant |
| `hotspot-vitrine-2` | x 732–928, y 750–815 | (830,835) back | geplant |
| `hotspot-vitrine-3` | x 930–1150, y 850–925 | (1040,945) back | geplant |
| `hotspot-bueste` | Wandsockel x 1300–1380, y 520–690 | (1290,700) right | geplant |

| Teil | Lage | Animation |
|---|---|---|
| `lichtkegel` | Trapez (880,40), (1040,40), (1100,660), (820,660) | `opacity`, `inOut` |
| `kordel` | zwischen den Pfosten (388,968) und (632,968), durchhängend bis y 1000 | `rotate`, `origin` (388,968), `linear` |

Platzierungen: `siegel` (960,640), `walkTo` (960,660). `kolben` (560,930) right, `walkTo` (650,950). `hubert` (1450,990) left, `walkTo` (1360,1000), `visibleIf` `not hubert.in-werkstatt`.

Wegpunkte `hubert-rundgang`: Start (1450,990) vor der rechten Statue, dann (1320,860) hinter ihr (Basislinie 930, Verdeckung wechselt), dann (1770,1040) hinter dem Vorhang. Dort ist Hubert ganz verdeckt (Bildprüfung).

## werkstatt „Werkstatt der Dinge“

[room.json](../../demo/rooms/werkstatt/room.json), [room.svg](../../demo/rooms/werkstatt/room.svg). Tiefe: far `y 760, scale 0.7`, near `y 1060, scale 1.0`. Lichtquelle: Bogenfenster x 760–1160, y 110–330.

| Ebene | Basislinie | Inhalt |
|---|---|---|
| `layer-mid-werkbank` | 860 | Werkbank x 690–1230, Platte y 640–702, Beine bis y 860 |
| `layer-foreground` | – | Kette mit Haken x 1798–1834, y 0–330, Kiste x 0–170, y 960–1080 |

- Fläche `outer`: `[[120,760],[1800,760],[1900,1060],[20,1060]]`
- Loch Werkbank: `[[700,800],[1220,800],[1230,860],[690,860]]`
- Spawn: `von-foyer` (1640,830) left

| Hotspot | Box | `walkTo`, Blick | Status |
|---|---|---|---|
| `hotspot-tuer-foyer` | x 1590–1750, y 440–762 | (1670,790) back | da, `exit` foyer / `von-werkstatt` |
| `hotspot-schild-dinge` | x 900–1020, y 370–430 | (960,890) back | da |
| `hotspot-spender` | an der Wand x 180–320, y 430–650 | (250,800) back | geplant |
| `hotspot-fass` | x 360–480, y 610–760 | (420,800) back | geplant |
| `hotspot-siegelpresse` | x 1260–1480, y 360–760 | (1370,800) back | geplant |

| Teil | Lage | Sichtbarkeit / Animation |
|---|---|---|
| `presse-steht`, `presse-laeuft` | Stempel x 1310–1430, y 420–600 | `not` / `werkstatt.presse-repariert`, `presse-laeuft` mit `y` |
| `quietsch-linien` | x 1240–1500, y 380–460 | `not werkstatt.presse-repariert`, `scaleX`, `origin` (1370,420) |
| `zahnrad-wand` | Mitte (510,250), r 80 | `rotate`, `origin` (510,250) |
| `funken` | x 1300–1440, y 560–640 | `opacity` |

Platzierungen: `oelkanne` (560,935), `walkTo` (480,945), `visibleIf` `hubert.in-werkstatt`. `kolben` (330,890) right, `walkTo` (420,900). `hubert` (1480,920) left, `walkTo` (1380,930), `visibleIf` `hubert.in-werkstatt`.

## buehne „Bühne der Erzählung“

[room.json](../../demo/rooms/buehne/room.json), [room.svg](../../demo/rooms/buehne/room.svg). Tiefe: far `y 560, scale 0.55`, near `y 1060, scale 1.0`. Lichtquelle: Bühnenöffnung.

| Ebene | Basislinie | Inhalt |
|---|---|---|
| `layer-mid-buehnenrand` | 700 | Brüstung mit Rampenlicht x 560–1360, Oberkante y 600, Wand bis y 790, Souffleurkasten x 880–1040, y 566–692 |
| `layer-mid-stuhlreihe` | 960 | zehn Lehnen x 552–1366, y 846–955 |
| `layer-foreground` | – | Logenvorhänge x 0–190 und 1730–1920 |

- Fläche `outer`: `[[600,570],[1320,570],[1480,690],[1480,800],[1820,800],[1900,1060],[20,1060],[100,800],[440,800],[440,690]]`. Bühne y 570–690, Seitenstufen x 440–560 und 1360–1480 von y 690 bis 800, Zuschauerraum y 800–1060.
- Loch Bühnenrand mit Souffleurkasten: `[[560,690],[890,690],[890,640],[1030,640],[1030,690],[1360,690],[1360,790],[560,790]]`
- Loch Stuhlreihe: `[[560,900],[1360,900],[1372,955],[548,955]]`
- Spawn: `von-foyer` (330,860) right
- Eine Figur auf der Bühne ist unterhalb der Brüstungskante y 600 verdeckt, bei y 670 etwa bis zur Hüfte.

| Hotspot | Box | `walkTo`, Blick | Status |
|---|---|---|---|
| `hotspot-tuer-foyer` | x 200–340, y 500–802 | (270,830) back | da, `exit` foyer / `von-buehne` |
| `hotspot-schild-erzaehlung` | x 1600–1680, y 560–640 | (1640,840) back | da |
| `hotspot-vorhang` | Portalöffnung x 520–1400, y 170–600 | (960,1010) back | geplant |
| `hotspot-scheinwerfer` | an der Traverse x 1500–1600, y 80–200 | (1500,850) back | geplant |
| `hotspot-souffleurkasten` | x 880–1040, y 566–692 | (960,820) back | geplant |

| Teil | Lage | Sichtbarkeit / Animation |
|---|---|---|
| `vorhang-zu`, `vorhang-offen` | Portalöffnung x 520–1400, y 170–600, offen gerafft x 520–640 und 1280–1400 | `not` / `buehne.vorhang-offen` |
| `spot` | Lichtkegel von (1550,200) auf die Bühne, Box x 640–1560, y 180–690 | `buehne.scheinwerfer-an`, `opacity`, `inOut` |
| `kulisse-sterne` | Bühnenrückwand x 600–1320, y 180–480 | `y`, `delay` |
| `girlande` | Portal oben x 520–1400, y 140–220 | `rotate`, `origin` (960,170) |

Platzierung: `kolben` (1620,900) left, `walkTo` (1520,910). Theaterstück: Kolben auf die Bühne nach (760,670), Blick front (halb verdeckt, Bildprüfung), danach zurück nach (1620,900).

## maschinenraum „Maschinenraum der Logik“

[room.json](../../demo/rooms/maschinenraum/room.json), [room.svg](../../demo/rooms/maschinenraum/room.svg). Tiefe: far `y 780, scale 0.68`, near `y 1060, scale 1.0`. Lichtquelle: Wandverlauf Mitte, Glut im Kessel.

| Ebene | Basislinie | Inhalt |
|---|---|---|
| `layer-mid-rohre` | 800 | Kessel x 250–570, y 380–850 mit Feuerloch, Rohre bei x 100, 330–620 (Abzug), 760 und 1880 |
| `layer-foreground` | – | Gitterrost x 0–236 und 1684–1920, y 894–1080 |

- Fläche `outer`: `[[100,780],[1820,780],[1900,1060],[20,1060]]`
- Loch Kessel: `[[240,792],[580,792],[600,850],[220,850]]`
- Spawn: `von-foyer` (1680,850) left

| Hotspot | Box | `walkTo`, Blick | Status |
|---|---|---|---|
| `hotspot-tuer-foyer` | x 1640–1800, y 500–782 | (1720,810) back | da, `exit` foyer / `von-maschinenraum` |
| `hotspot-schild-logik` | x 1530–1600, y 430–510 | (1565,820) back | da |
| `hotspot-hebel-a`, `-b`, `-c` | Pult x 880–1140, y 520–760, Hebel x 905–955, 985–1035, 1065–1115, y 600–720 | (930,830), (1010,830), (1090,830) back | geplant |
| `hotspot-schalter` | x 1180–1260, y 560–720 | (1220,830) back | geplant |
| `hotspot-schautafel` | x 1290–1490, y 290–470 | (1390,830) back | geplant |
| `hotspot-schacht` | x 1320–1440, y 560–720 | (1380,850) back | geplant |

| Teil | Lage | Sichtbarkeit / Animation |
|---|---|---|
| `hebel-a-oben` bis `hebel-c-unten` | in den Hebelboxen | Hebel-Flags |
| `lampe-und`, `lampe-oder`, `lampe-nicht` | r 22 bei (930,470), (1010,470), (1090,470) | `all[a,b]`, `any[b,c]`, `not c` |
| `zahnrad-gross`, `zahnrad-klein` | Mitte (720,420) r 100, Mitte (790,290) r 48 | `maschinenraum.laeuft`, `rotate`, `origin` = Mitte |
| `dampf-1` bis `dampf-3` | über dem Kessel bei x 300, 410, 520, y 240–380 | `y` + `opacity`, `delay` 0 / 0.4 / 0.8 |
| `warnlampe` | auf der Kesselschulter (520,420), r 16 | `opacity` |
| `siegel-im-schacht` | in der Schachtöffnung x 1350–1410, y 640–700 | Bedingung wie `hotspot-schacht` |

Platzierung: `kolben` (1450,920) left, `walkTo` (1350,930).
