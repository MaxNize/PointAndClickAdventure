# Licht in der Halle

Ergänzt [Licht und Bild](licht-und-bild.md) um die Halle von Kapitel 2. Farben und Stil folgen dem [Krankenflügel](licht-krankenfluegel.md): blasses gelbes Licht auf Kalk, dunkler Sockel, dunkle Figuren davor. Das Bild trägt ein einziger Lichtfleck: Die Sonne fällt durch das Bogenfenster links auf die goldene Statue in der Nische.

## Zeiten und Schichten

Geschaltet wird in `licht.json`, die Bildstimmungen in `effekte.json`. Es gilt immer genau ein Stand der Sonne, `src/world/halle.test.ts` zählt für Kapitel 2 und 3 nach.

| Zeit | Hauptlicht | Schichten | Trifft |
|---|---|---|---|
| Tag | `sonne` | `tag-sonne`, `tag-himmel` | Statue und Nische |
| Abend | `abendsonne`, Stand von `sonne` | `abend-sonne`, `abend-lampen` | obere Statue und Büste, links die warme Türlampe |
| Nacht | `mond`, Stand von `sonne` | `nacht-mond`, `nacht-luft` | Statue und rechte Seite der Nische |

- **Rollen statt Endfarben:** `look.palette` ist `vorlage`, jede Lampe hat eine Rolle, erst die [Farbwelt](vertrag/farbwelten.md) färbt. Ausgenommen ist nur eine der beiden Vorratslampen.
- **Die Türlampe** am Abend besteht aus `tuerlampe` (mit Schatten) und `lampenschein` in Echtzeit, dazu `tuerhof` gebacken. Die beiden `leuchter` an den Pfeilern sind nur gebacken.
- **Vorrat, in Kapitel 2 aus:** `sockellampe` und `schwellenglut`.
- **`ruhe-links` und `ruhe-rechts`** sind immer an und halten Gewölbe und Ecken lesbar, `treppengang` hellt den Gang hinter dem Treppenbogen auf.
- **`postlicht`** gibt es nur am Tag. Es hebt Posttisch und Bank gerade so weit an, dass man ihre Form sieht. Rechts bleibt es dunkel, sonst trägt der Lichtfleck an der Statue das Bild nicht mehr.
- **Gesichter in der Nacht** hellt `mondgesicht` von links vorn auf. Es trifft nur Figuren und steht hinter der linken Wand, damit niemand dicht daran vorbeigeht und zu hell wird. Die Kante von links hinten macht weiter `saum-mond`.
- **`bloom` steht auf 0,14.** Mehr macht das Gold der Statue in der Sonne zu einer hellen Fläche ohne Zeichnung.

## Milchglas statt Aussicht

Hinter dem Bogenfenster ist nichts gemalt. Die Scheiben sind Kalk auf `stein`, werfen keinen Schatten (`castShadow: false`) und werden von `scheibenlicht`, `abendscheibe` oder `nachtscheibe` hell gebacken. Die Sonne geht hindurch, Pfosten und Ruten zeichnen sich an Wand und Boden ab. So passt das Fenster zu jeder Zeit und jeder Farbwelt.

## Schatten und Vertrauen in der Nacht

Das Treffen an der Statue ändert nur Licht, Belichtung und Kontrast, je in 900 ms. Der Mond bleibt immer an, sonst springt das Bild.

| Zustand | `nacht-luft` | `vertrauen` | Stimmung |
|---|---|---|---|
| Nacht | an | aus | `halle-mond` |
| `dicht-1`, `dicht-2` | aus | aus | `halle-tiefer-1`, `halle-tiefer-2` |
| `hell-1` | an | an | `halle-mond` |
| `hell-2`, `stumm` | an | an | `halle-lichter` |

`vertrauensschein` hat die Rolle `sonne`, nicht `nacht`: Vertrauen ist wärmer als der Mond. Die Stimmungen tönen nicht, in einem Raum mit Farbwelt ist das verboten (`palette.mood-tint`). `halle-nacht` tönt, sie gehört der Rampe in Kapitel 3.

## Kapitel 3

Die Halle bekommt dort weder eigene Lampen noch gebackenes Licht. Kapitel 3 schaltet um, was Kapitel 2 mitbringt, `src/world/halleKapitel3.test.ts` prüft es:

- **Unter [`inheritedSignals`](vertrag/schicht.md#geerbte-signale)** stehen `tag`, `abend`, `nacht` und `nacht-luft`, dazu `abend-flammen` und `klang-abend` mit der Bedingung von `abend` und `klang-nacht` mit der von `nacht`. Wer eines ändert, ändert alle. `schwellenglut` folgt einem Flag, `sockellampe` hat dieselbe Bedingung wie das Raumteil `k3-lampe`: ohne Lampe kein Schein. Ihr Licht steht fest an derselben Stelle wie `halle-lampe` in `beigabe.json`. Wer die Lampe verschiebt, verschiebt `sockellampe` mit und backt neu.
- **Unter `inheritedParts`** steht die Kellertür. Sie ist offen, wenn der Klicktext es sagt oder ein Mitschüler sie geöffnet hat, sonst zu. Den Spalt gibt es nicht mehr.
- **Zweiter Sockel** (`halle-sockel`): Er ist geschaltet und deshalb nicht gebacken, sein Schatten fehlt im Boden. Links und rechts steht er mit dunklen Lagern auf, den Schmutzrand am Fuß trägt das Modell selbst. Vorn in der Mitte bleibt ein Spalt, sein dunkler Boden gehört zum Modell.

## Klang

`sounds.json` nutzt nur vorhandene Bausteine. Hall, Schritte und ein leiser Raumton laufen immer. Abends kommen Wind und Türlampe dazu, nachts der Nachtwind. Der Tropfen am Hahn läuft im Takt `hahn-takt` aus `dinge.json`, damit er mit dem Bild aufschlägt. Eimer, Mopp, Kellertür und Flugblatt klingen je einmal.

## Kellertür und Treppe

- **Drei Stellungen der Kellertür** schaltet `moebel.json` über die Raumteile aus `room.json`: `halle-tuer-zu`, dazu im Spalt `halle-spalt` (dreht das geschlossene Blatt um 6 Grad und zeigt den Keil), und `halle-tuer-offen`. Ganz offen steht sie in Kapitel 2 nie. Das Blatt liegt vor dem Gewände auf: Säße es darin, verdeckte die Laibung aus der Kamera der Runde den Spalt.
- **Der Gang hinter der Treppe** gehört zu `halle-treppe`, die Hülle hat dort nur ein Loch. Er wird nach oben dunkler gemalt, Licht bekommt er nur von `treppengang`.
- `src/world/halleMoebel.test.ts` prüft beides an den gebauten Möbeln, dazu die freien Wege.

## Lampen, Posttisch, Bank und Vordergrund

- **Lampen:** Jede Lampe ist um ihre Flamme gebaut. Die Orte stehen in `halle-lampen/measures.ts` und müssen zu `tuerlampe`, `lampenschein`, `leuchter-1` und `leuchter-2` in `lights.json` passen, ein Test vergleicht sie. Tank und Brenner der Türlampe werfen keinen Schatten, er läge sonst groß auf der Schwelle.
- **Flammen** zeigt das Signal `abend-flammen` in `moebel.json`, mit derselben Bedingung wie das Signal `abend` in `licht.json`. Wer den Abend in einem anderen Kapitel neu setzt, setzt beide.
- **Posttisch:** Aus der Standardkamera sieht man seine Schmalseite, deshalb hängt auch dort Papier. Weißes Papier ist Kalk auf `stein` (`white` in `halle-posttisch/mail.ts`), denn `papier` wird im Dunkeln braun. Der Brief an Salus ist das Teil `halle-brief-salus` und liegt nur da, solange der Klicktext ihn nennt.
- **Vordergrund:** Die beiden Pfeiler reichen 0,76 m in den Raum. Schmaler lägen sie immer außerhalb des Bilds. Zu sehen sind sie nur, wenn Vita ganz links oder ganz rechts steht.

## Fallen

- **Alle Stände der Sonne brauchen denselben Abstand zwischen `position` und `target`,** hier 12,5 m. `src/features/light/stands.ts` stellt jeden Stand in den Abstand des ersten. Sonst schneidet die Schattenkarte Schattenwerfer weg, und Licht läuft über den Boden. Das gilt für jeden Raum mit mehreren Ständen.
- **Die Schattenkarte reicht von 1 bis 19 m vor der Sonne.** Steht die Sonne zu weit weg, scheint sie durch die hintere rechte Ecke, steht sie zu nah, durch die linke Wand auf den Boden. Der Spielraum beträgt nur rund 0,2 m, ein Test rechnet für jeden Stand nach. Wer einen Stand entlang des Strahls verschiebt, verschiebt `position` und `target` zusammen. Reicht es an keiner Stelle, hilft nur eine andere Richtung: Je mehr das Licht nach rechts und unten zeigt, desto kürzer der Weg durch die Halle. Zur nahen Grenze hält der Test 9 cm Abstand, denn das Bild zeigt dort schon früher Licht, als die Rechnung sagt.
- **Die Hülle ist nur 11 m tief,** denn die Schattenkarte der Sonne reicht nicht weiter. Weiter vorn läge ungeschattetes Licht auf dem Boden.
- **Der Mond trifft die Statue, aber nicht den Platz rechts daneben.** Wer dort steht, bleibt im Schatten. Wer Mond, Fenster oder Statue verschiebt, prüft beides, der Test rechnet nach.
- **`licht.json` und `base.json` zählen Zeichen für Zeichen zum gebackenen Licht.** Auch wer dort nur eine Schaltung ändert, muss neu backen.

## Kameras

| Ansicht | Wann |
|---|---|
| `standard` | steht tief und sieht leicht nach oben, damit das Gewölbe im Bild ist. Sie folgt Vita, Kellertür und Treppe erscheinen erst, wenn sie zu einer Seite geht |
| `runde` | solange die Runde des Hausmeisters läuft: Hahn, Eimer, Büste und Kellertür zugleich |
| `vor-der-statue` | erster Besuch, an Statue und Flugblatt |
| `treffpunkt` | in der Nacht an der Statue |
| `gespraech-r09-…` | nachts mit Fides: er allein vor dem Mondlicht der Nische, bei der Auswahl beide von oben. Das Flugblatt liegt hinter keinem Kopf |

Die nahen Ansichten schließen sich über ihre Bedingungen aus. Tests prüfen, dass alle genannten Dinge frei im Bild liegen.
