# Material

Ein Material ist eine fertige Oberfläche mit einem Namen: `messing`, `holz`, `samt`. Das Asset nennt nur den Namen, das Muster rechnet die Engine selbst. Bildtexturen gibt es nicht. Tipps zum Bemalen: [Materialien der Assets](../assets-materialien.md).

## Regeln

| Regel | Prüfung |
|---|---|
| Nur Namen aus den Tabellen unten | `asset.material-unknown` |
| Große Flächen wirken so fein wie Kleinteile daneben: höchstens 1,5 Bildpunkte je Musterpunkt in der Standardansicht | Schritt `schaerfe`, Warnung |
| Zwei verschiedene Farbtöne sind **ein** Material mit anderer Tönung | selbst ansehen |

**Neue Materialien brauchen eine Freigabe.** Jedes kostet beim Laden Zeit, weil die Grafikkarte dafür ein eigenes Programm baut. Meist genügt ein vorhandenes mit anderer Tönung, Abnutzung oder mehr Schmutz.

## Vertexfarbe

Jeder Punkt eines Modells trägt vier Werte. Sie sagen dem Material, wie die Stelle aussieht:

| Kanal | Bedeutung | Wer setzt ihn |
|---|---|---|
| R | Verdeckung: In Ecken wird es dunkler | der Bau, von selbst |
| G | Abnutzung: 0 ist neu, 1 ist blank gerieben | Kanten von selbst, Griffstellen von Hand |
| B | Schmutz: je Material Rost, Patina, Öl oder Staub | von Hand |
| A | Tönung, von dunkler bis heller. Bei `stein`, `fliese`, `samt`, `pappe` und `nietenstahl-wand` wechselt die Farbe | von Hand |

**Ausnahmen:** Bei `bild`, `bild-fels` und allen `figur-…` außer `figur-hell` sind R, G und B die sichtbare Farbe selbst. A ist dort die Verdeckung, bei `bild-fels` die Rauheit der Stelle: 0 glatte Bruchfläche, 1 rauer Abschlag.

**Putz je Kapitel:** Den Ton von `putz` ändert auch die [Farbwelt](farbwelten.md), ohne neues Modell und ohne neu zu backen.

## UV

UV sagt, wie das Muster auf der Fläche liegt, immer in Metern. Es zählt nur bei Materialien mit einem Eintrag unter „Besonderes“:

- **Faser entlang U:** Holz oder Haar läuft in diese Richtung.
- **V senkrecht:** Ziegel und Fliesen liegen waagerecht.

**Ausnahme `nietenstahl-wand`:** UV ist dort der Abstand zum Rand des Blechs plus dessen Nummer (`WALL_PLATE` in [`names.ts`](../../src/materials/names.ts)).

## Alle Materialien

Name, Grundton, Metall, Rauheit und Besonderes kommen aus [`src/materials/names.ts`](../../src/materials/names.ts). Ein Test vergleicht sie. Metall und Rauheit gehen von 0 bis 1.

| Name | Grundton | Metall | Rauheit | Besonderes | Wofür |
|---|---|---|---|---|---|
| `messing` | `#c9824a` | 1 | 0,42 | – | Beschläge, Armaturen. Läuft in Vertiefungen an |
| `kupfer` | `#c9824a` | 1 | 0,35 | – | Rohre, Kessel. Schmutz wird Patina |
| `gusseisen` | `#3a242b` | 0,8 | 0,62 | – | Maschinen, Zahnräder |
| `nietenstahl` | `#4a2c33` | 0,9 | 0,5 | – | Blechboden, Maschinenteile. Schmutz wird Rost |
| `nietenstahl-wand` | `#5a4550` | 0,6 | 0,45 | – | große Blechwände. UV bedeutet etwas anderes, siehe unten |
| `stahl-blank` | `#b8c0cc` | 1 | 0,22 | – | geschliffener Stahl |
| `eisen-matt` | `#b8c0cc` | 0,6 | 0,75 | – | staubiges, trockenes Eisen |
| `ziegel` | `#9a4e44` | 0 | 0,9 | V senkrecht | gemauerte Wände |
| `holz` | `#5e353a` | 0 | 0,7 | Faser entlang U | Möbel, Balken |
| `holz-dunkel` | `#3a242b` | 0 | 0,7 | Faser entlang U | dunkle Möbel |
| `dielen` | `#5e353a` | 0 | 0,55 | Faser entlang U | Holzboden. Schmutz wird Öl |
| `glas` | `#bfe9f5` | 0 | 0,05 | durchsichtig | Scheiben, Gläser |
| `glas-alt` | `#e6dcc8` | 0 | 0,05 | durchsichtig | klare alte Fensterscheibe mit feinen Schlieren. Weiches Licht ohne Schatten spiegelt sich nicht darin, Sonne und Laternen nur schwach: Was dahinter dunkel ist, bleibt dunkel |
| `glas-rauch` | `#2a181d` | 0 | 0,05 | durchsichtig | dunkles Glas |
| `wachs` | `#ff6a5a` | 0 | 0,4 | – | Kerzen, Siegelwachs |
| `leder` | `#33202a` | 0 | 0,8 | – | Riemen, Polster |
| `stoff` | `#33202a` | 0 | 0,8 | – | Kleidung, Tücher |
| `gummi` | `#2a181d` | 0 | 0,9 | – | Kabel, Dichtungen |
| `lack-rot` | `#ff6a5a` | 0 | 0,3 | – | Hebel, Griffe |
| `tafel` | `#2a181d` | 0 | 0,85 | – | Schilder, Schiefertafel |
| `papier` | `#c98a4e` | 0 | 0,95 | – | Pläne, Zettel, Bücher |
| `stein` | `#4a2c33` | 0 | 0,85 | – | Säulen, Statuen, Brunnen |
| `putz` | `#9a4e44` | 0 | 0,9 | – | große verputzte Wände |
| `fliese` | `#5e353a` | 0 | 0,35 | V senkrecht | Boden, Mosaik. Größe in `userData.tile` |
| `samt` | `#5a2530` | 0 | 0,95 | – | Vorhänge, Polster. Braucht runde Falten |
| `gold` | `#ffcf6b` | 1 | 0,3 | – | Bilderrahmen, Fransen |
| `pappe` | `#9a4e44` | 0 | 0,95 | – | Kulissen. Bemalt ist die Seite nach +z |
| `wasser` | `#5ac8ff` | 0 | 0,05 | durchsichtig | Becken, Wasserstrahl. Schmutz wird Schaum |
| `wasser-schnee` | `#dfe6f0` | 0 | 0,95 | – | liegender Schnee, deckend. Regeln: [unten](#schnee) |
| `himmel` | `#f29a5e` | 0 | 1 | V senkrecht | Himmel hinter Fenstern, leuchtet selbst |
| `bild` | `#e0a84f` | 0 | 1 | – | gemalte Flächen ohne Raumlicht. Vertexfarbe ist die Farbe selbst |
| `bild-fels` | `#262d3c` | 0 | 1 | – | gemalter Fels, der das Bild füllt: wie `bild`, dazu Korn und Relief. A ist die Rauheit der Stelle |
| `figur` | `#140e10` | 0 | 0,85 | – | dunkle Figur |
| `figur-hell` | `#26191d` | 0 | 0,85 | – | hellere Teile der dunklen Figur |
| `schnitt` | `#140e10` | 0 | 1 | – | Schnittkanten, unbeleuchtet |
| `figur-gesicht` | `#fde0ce` | 0 | 0,75 | – | farbige Figur: Gesicht |
| `figur-haut` | `#fde0ce` | 0 | 0,62 | – | farbige Figur: Haut |
| `figur-haar` | `#f59468` | 0 | 0,5 | Faser entlang U | farbige Figur: Haar |
| `figur-stoff` | `#8a5639` | 0 | 0,82 | Faser entlang U | farbige Figur: Kleidung |
| `figur-leder` | `#4a2e20` | 0 | 0,5 | Faser entlang U | farbige Figur: Leder |
| `figur-schleier` | `#a583a3` | 0 | 0,6 | – | farbige Figur: dünner Stoff |
| `figur-glanz` | `#ffffff` | 0 | 0,1 | – | farbige Figur: Glanzpunkte |
| `glas-splitter` | `#8dffbd` | 0 | 0,05 | – | nur Splitter des Meteors. Regeln: [unten](#splitter) |

## Leuchtfarben

Sie leuchten von selbst. Wie hell, sagt der Antrieb `glow` im [Raum](raum.md#zustände-und-bewegung). Nimm sie nur für Dinge, die fürs Spiel wichtig sind.

| Name | Farbe | Wofür |
|---|---|---|
| `leuchten-gold` | `#ffcf6b` | Licht, Belohnung |
| `leuchten-kupfer` | `#c9824a` | warmes Glimmen |
| `leuchten-gruen` | `#7dffb0` | Trank, Lampe „richtig“ |
| `leuchten-orange` | `#ff9a4f` | Feuerschein |
| `leuchten-wasser` | `#5ac8ff` | Wasser, Kälte |
| `leuchten-erde` | `#c98a4e` | Erde |
| `leuchten-eisen` | `#b8c0cc` | kaltes Metall |
| `leuchten-violett` | `#c77bff` | Magie |
| `leuchten-rot` | `#ff6a5a` | Warnung |
| `leuchten-kristall` | `#ffe46b` | Kristall |
| `leuchten-flamme` | `#ffd84a` | Flamme |
| `leuchten-glut` | `#ff8a2a` | Glut, heißes Metall |
| `leuchten-eis` | `#bfe9f5` | Eis |
| `leuchten-mond` | `#fff8e0` | Mondlicht |
| `leuchten-lio` | `#7fe3ff` | nur für die Figur Lio |
| `leuchten-hubert` | `#ff6a3c` | nur für die Figur Hubert |
| `leuchten-figur` | `#ffcf6b` | nur für gelieferte Figuren. Die Farbe steht am Netz als `extras.color`, ohne sie gilt Gold. Nicht für Flüssigkeiten |

## Splitter

`glas-splitter` ist ein Edelstein, in den man hineinsieht. Das Material bricht den Blick an der Oberfläche und verfolgt ihn über höchstens vier Spiegelungen im Inneren. Dafür liest es die Ebenen aus dem Netz.

- **Form:** Je Netz ein geschlossener, konvexer Körper aus 4 bis 16 ebenen Flächen. Eine Fläche zählt ab 0,4 % der Oberfläche. Gebrochene Kanten sind erlaubt und zählen nicht als Fläche.
- **Prüfung:** `npm run check -- assets` und das Laden im Spiel melden `asset.facets`, wenn eines davon zutrifft:
  - Das Netz hat weniger als 4 oder mehr als 16 Flächen.
  - Eine Ecke liegt mehr als 0,6 mm vor einer Fläche (nicht konvex).
  - Der Körper ist offen: Die Summe seiner Flächenvektoren ist größer als 0,2 % der Oberfläche, oder das Netz hat weniger als 90 % der Oberfläche, die seine Ebenen einschließen.
  - Die Diagonale der achsparallelen Hülle ist 0,6 m oder länger. Es zählen die Maße des Netzes, eine Skalierung des Knotens nicht. So weit verfolgt das Material den Blick.
  - Das Netz steht als Instanz da (`kit.instances`). Mehrere Knoten dürfen dasselbe Netz benutzen.
- **Glas:** Der Name beginnt mit `glas`, also gelten dessen Regeln beim Backen, bei Verdeckung und Verwandlung.
- **Vertexfarbe:** Abnutzung (G) gibt Wachstumsriefen quer zu Y, Schmutz (B) macht die Stelle matt und dunkel.
- **Leuchten:** stufenlos mit `userData.glow` und dem Antrieb `glow`, 1 wie gebaut. Von selbst bewegt sich nichts.
- **Schatten:** wirft keinen und fängt keinen. Licht auf die Umgebung gibt eine eigene Lampe im [Licht](licht.md) des Raums.

## Schnee

`wasser-schnee` ist liegender Schnee: Wehen, Hauben auf Simsen, der Rand einer gefegten Gasse. Fallender Schnee ist ein [Effekt](effekte.md#schneefall). Schnee auf Figuren braucht kein Material in der GLB: Die Engine legt ihn auf `figur-stoff`, `figur-haar`, `figur-leder`, `figur` und `figur-hell` ([Regeln](effekte.md#schnee-auf-figuren)).

- **Kurze Netze:** höchstens 2,5 m lang, jedes in einem eigenen Knoten `part:`. Ohne ihn fasst der Bau alles aus demselben Material zu einem Netz zusammen. Schnee steht nicht in der Lichtdatei, jedes Netz bekommt das gebackene Licht nur an zwei Stellen, unten und oben. Eine lange Wehe läge ganz in einer Farbe.
- **Keine sichtbare Naht:** Zwei Netze, die sich berühren, haben verschiedene Farben, auch bei 1,7 m Länge sieht man die Kante. Jede Wehe ist deshalb ein Netz für sich und läuft vor der nächsten flach aus, oder die Naht liegt hinter einem Pfeiler. Einzige Ausnahme ist die flache Decke im [Hof der Tore](../licht-tore.md#boden), dort liegt ein Netz über dem ganzen Hof.
- **Licht:** Lampen in Echtzeit treffen ihn mit Schatten. Er selbst wirft keinen, und beim Backen gibt er kein Licht zurück. Wird es neben einer großen Fläche zu dunkel, hilft eine Lampe mit `"bake": "full"` im [Licht](licht.md).
- **Verdeckung rechnet der Bau hier nicht.** Dunkle Kehlen malst du mit der Tönung.
- **Korn von selbst:** nah lockere Körnung von wenigen Millimetern, ab rund 3,5 mm je Bildpunkt Klümpchen von ein bis zwei Zentimetern. So wirken auch Wehen in der Standardansicht nicht glatt. Feines Rauschen in der Tönung braucht es nicht.
- **Vertexfarbe:** Tönung (A) von Schattenblau bis hell, Abnutzung (G) gibt verharschten, glatteren Schnee, Schmutz (B) nimmt Grün und Blau weg: zertretener Schnee, und unter eisblauem Licht bleibt er damit silbern statt türkis. Viel Schmutz passt nur unter solches Licht: In weißem oder warmem wird der Schnee davon rosa und deutlich dunkler.
- **Kein Spiegelbild darauf.** Auf einem [polierten Boden](raum.md#polierter-boden) verdeckt er es, dort bleibt also Eis frei. Der Rand der Wehe liegt mindestens 1,5 cm über dem Boden oder taucht in ihn ein, sonst flackert er.
- **Warum der Name:** Was mit `wasser` beginnt, übergeht das Backen. Unter eigenem Namen bräuchte Schnee eine gemessene Farbe, und die macht das fertige Licht aller Räume ungültig. Beim nächsten vollen Backen wird er umbenannt.

## Gemalter Fels

`bild-fels` ist für Fels, der das ganze Bild füllt. Gemacht ist es für 30 bis 45 m Abstand, brauchbar ab rund 12 m. Wie man ihn malt, steht in [Materialien](../assets-materialien.md#bild-fels-gemalter-fels-mit-korn).

- **Wozu:** Bei `bild` kommt jede Einzelheit aus den Ecken des Netzes. Auf einer Wand von 60 m liegen sie zu weit auseinander, die Fläche wirkt glatt. `bild-fels` ergänzt Korn und Relief, ohne dass eine Lampe rechnet.
- **Wann nicht:** bei allem, was Raumlicht oder Schatten annehmen soll, bei Fels zum Anfassen (dafür `putz` oder `stein`) und bei einzelnen kleinen oder sehr fernen Dingen: Dort bleibt vom Korn nichts übrig, und `bild` sieht gleich aus. Splitt und Brocken, die im selben Netz neben großem Fels liegen, dürfen mitlaufen.
- **Relief:** Das Licht kommt immer von links oben, gerechnet in den Achsen des Modells (−X, +Y, dazu etwas +Z). Drehst du das Modell oder einen benannten Teil, dreht sich das Relief mit und ist dann falsch herum beleuchtet. Stell solchen Fels ungedreht auf.
- **Umgebungsverdeckung:** A regelt sie hier nicht, das Material meldet immer den Anteil 0. Die Bildkette liest diesen Wert noch nicht, bis dahin wirkt ihre Verdeckung auf `bild-fels` wie auf alles.
- **Kosten:** zwei zusätzliche Griffe in die Rauschtextur je Bildpunkt gegenüber `bild`, ein eigenes Grafikprogramm. Aus der Ferne liest das Korn die halb so feine Stufe der Textur: In voller Feinheit kostet dieser eine Griff am Platz rund 2 ms je Bild, zu sehen ist der Unterschied nicht. Backen und Messpunkte wie bei `bild`.

## Neues Material

1. Zeig zuerst, warum Tönung, Abnutzung und Schmutz nicht reichen.
2. Nach der Freigabe: Name und Grundwerte in `src/materials/names.ts`, Rezept daneben, Zeile hier.
3. Schärfe neu messen: `npm run schaerfe -- messen`.
4. Farbe fürs gebackene Licht neu messen: `node tools/licht/measureAlbedo.mjs`. Danach alle betroffenen Räume neu backen.
