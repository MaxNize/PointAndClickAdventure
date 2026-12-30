# Kapitel als Schicht

Ein späteres Kapitel benutzt Räume des Prologs, aber mit anderen Figuren, Sätzen und Dingen. Dafür liegt es als **Schicht** über dem Prolog: Das Spiel lädt beide und führt sie zusammen, bevor der Spielkern sie sieht. Bis zu einem Flag gelten die Einträge des Prologs, danach die der Schicht. Der Prolog bleibt dabei Datei für Datei gleich.

**Die Schicht ist ein Baugerüst.** Zieht das Kapitel ins Hauptspiel um, schreibt der Umzug das zusammengeführte Ergebnis einmal in dessen Dateien und setzt `since`, bevor der Prolog in den Startraum des Kapitels wechselt. Danach entfallen `over`, `schicht.json`, `beigabe.json`, `src/world/layer.ts`, `layerRules.ts`, `layerHotspots.ts`, `layerStack.ts`, `layerWorld.ts`, `layerSignals.ts`, `signalHome.ts`, `extraChecks.ts` und diese Seite. [Beigaben](#beigaben) stehen dann in den Dateien ihres Raums, die Räume werden dabei einmal neu gebacken. Die Angaben der [Figuren nur für das Kapitel](#figuren-nur-für-das-kapitel) wandern aus `kapitel1/world3d/figuren/` in den gemeinsamen Vorrat `world3d/figuren/`. `tools/figuren/specFile.ts` kennt dann nur noch den Vorrat. Das Hauptspiel nimmt dann auch Spielstände von Kapitel 1 an, also dessen Schlüssel und `game` ([Spielstand](spielstand.md#wenn-kapitel-1-ins-hauptspiel-umzieht)).

Unten heißt **Grundspiel**, was unter der Schicht liegt. Für Kapitel 1 ist das der Prolog. Ein Kapitel darüber hat den Prolog samt Kapitel 1 als Grundspiel, siehe [Mehrere Schichten](#mehrere-schichten).

## Einrichten

- `over: "hauptspiel"` am Eintrag des Kapitels in [`tools/lib/games.mjs`](../../tools/lib/games.mjs). Unter diesem Spiel dürfen noch zwei Schichten liegen, mehr nicht.
- `schicht.json` neben dem Ordner `content/` des Kapitels:

```json schicht
{ "schemaVersion": 1,
  "since": "kapitel1.begonnen",
  "start": { "flags": ["prolog.ende", "tag.abend"], "inventory": [{ "item": "bindeleim", "count": 1 }] } }
```

`since` ist das Flag, ab dem die Schicht gilt. `start` ist der Spielstand, mit dem das Grundspiel endet. Startet man das Kapitel allein, setzt sein Startraum zuerst diesen Stand und dann `since`. Kommt man aus dem Grundspiel, muss `since` schon vor dem Raumwechsel gesetzt sein, sonst liegen dessen Gegenstände doppelt im Inventar. Zum Endstand gehört auch der Stand eines [Handlungszählers](../../../docs/architektur/asset-vertrag/handlungszaehler.md): Nur in `start.flags` darf ein Flag deshalb mit `counter.` oder `scale.` beginnen, ein `setFlag` im Inhalt der Schicht bleibt ein Fehler (`content.flag-reserved`). Der Startraum aus `game.json` gehört deshalb der Schicht (`layer.invalid`). Im durchgehenden Spiel `gesamt` gilt `start` nicht: Dort beginnt ein Kapitel mit dem echten Endstand des vorigen ([Kapitelwechsel](kapitelwechsel.md)).

## Mehrere Schichten

Höchstens vier Spiele liegen übereinander, zum Beispiel zwei weitere Kapitel über `kapitel1` über `hauptspiel` (`game.layer-depth`). Sie werden von unten nach oben zusammengeführt, je zwei nach den Regeln dieser Seite. Was dabei herauskommt, ist für die nächste Schicht das Grundspiel.

- **Es gilt immer genau eine Ebene:** vor dem ersten Flag das unterste Spiel, danach die oberste Schicht, deren `since` gesetzt ist. Ausgenommen ist, was die Tabelle unten „immer“ nennt.
- **`start` einer Schicht nennt das `since` jeder Schicht darunter,** nicht nur der nächsten. Sonst gäbe deren Startraum ihren Anfang noch einmal, und Gegenstände lägen doppelt im Inventar. Für jedes, das fehlt, meldet sich `layer.invalid` mit dem Namen des Flags. Flags mit `counter.` und `scale.` darf nur der `start` der obersten Schicht nennen.
- **Ein Raum einer Schicht zählt für jede darüber als Raum des Grundspiels:** Sie ergänzt ihn und stellt [Beigaben](#beigaben) hinein, `base.json` und Lampen bleiben, wie sie sind.
- **Beigaben mehrerer Schichten im selben Raum** wachsen zusammen. Denselben Schlüssel gibt es nur einmal (`room3d.duplicate-key`).
- **Fehlt eine `schicht.json`,** nennt `layer.invalid` ihren Pfad, und das Spiel startet nicht. Liegen Spiele im Kreis übereinander, meldet sich `game.layer-loop`.
- Zum Prüfen gibt es zwei winzige Spiele als dritte und vierte Ebene, `pruefspiel/` und `pruefspiel-oben/` in `e2e/fixtures/`. Nur Tests laden sie.
- **Der Browser hat für jede Ebene unter dem Spiel ein festes Paar von Aliasen** (`@base…`, `@bottom…`, `@ground…` in `tools/lib/alias.mjs`), denn Vite sammelt Dateien nur über feste Pfade ein. Wer die Grenze ändert, ergänzt auch dort, in `src/app/gameFiles.ts` und in `src/world/worldFiles.ts` ein Paar.

## Inhalt

| Datei der Schicht | Was gilt |
|---|---|
| `game.json`, `walkthrough.json` | immer die der Schicht |
| Datei, die es nur auf einer Seite gibt | unverändert |
| `rooms/<raum>/room.json` auf beiden Seiten | eine **Ergänzung**, siehe unten |
| jede andere Datei auf beiden Seiten | Fehler `layer.file-duplicate`, auch wenn beide gleich sind. Figuren und Gegenstände des Grundspiels sind schon da |

**Ein Raum ohne Ergänzung bleibt auch im Kapitel der des Grundspiels**, mit Figuren, Sätzen und `onEnter`. Jeder Raum, in den das Kapitel führt, braucht deshalb eine, mindestens mit `schemaVersion`, `id` und einem Ausgang, zum Beispiel `"hotspots": { "hotspot-tuer-korridor": {} }`. Ein Test prüft das für Kapitel 1.

Eine Ergänzung nennt `schemaVersion`, `id` und davon, was sie braucht: `spawns`, `hotspots`, `characters`, `parts`, `inheritedParts`, `onEnter`. `A` heißt: `since` ist gesetzt.

| Teil | Einträge des Grundspiels | Einträge der Schicht |
|---|---|---|
| `characters` | nur ohne `A` | nur mit `A` |
| `items` | nur ohne `A` | noch nicht möglich |
| Hotspot nur auf einer Seite | nur ohne `A` | nur mit `A`, in voller Form |
| `onEnter` | nur ohne `A` | nur mit `A` |
| `parts` | immer, denn Licht hängt daran. Mit `A` anders, wenn die Schicht das Teil unter `inheritedParts` [neu setzt](#geerbte-raumteile) | neue Namen, nur mit `A` |
| `spawns` | immer | neue Namen, immer |

Merke: Ein fehlendes **Feld** bleibt, ein fehlender **Hotspot** verschwindet, auch eine Tür.

Die eigene Bedingung eines Eintrags gilt dazu. Denselben Namen bei `spawns` und `parts` gibt es nicht (`layer.file-duplicate`). Form und Zeichnung des Raums kommen vom Grundspiel: `name`, `walkable`, `depth`, `layers`, `animations`, `props` (`layer.shape-fixed`).

### Geerbte Raumteile

Ein Raumteil des Grundspiels gilt im Kapitel weiter. Wer nur verlangt, dass ein Flag fehlt, steht dort also immer. Soll es sich ändern, nennt die Ergänzung es unter `inheritedParts`, mit neuer Bedingung:

```json ergaenzung
{ "schemaVersion": 1, "id": "zimmer",
  "inheritedParts": { "abend": { "visibleIf": { "flag": "zeit.abend" } }, "tag": { "visibleIf": { "not": { "flag": "kapitel1.begonnen" } } } } }
```

- **`parts` legt an, `inheritedParts` ändert.** Unter `parts` stehen nur neue Namen (`layer.file-duplicate`), unter `inheritedParts` nur solche, die es im Grundspiel gibt (`layer.part-unknown`). So fällt ein Tippfehler auf, und ebenso, wenn das Grundspiel ein Teil umbenennt oder später eines mit demselben Namen bekommt.
- **Ab `A` zählt nur die neue Bedingung,** davor nur die alte. Die Bedingungen werden nicht verknüpft.
- **Soll das Teil ganz weg,** nimm das Gegenteil des eigenen `since` wie oben bei `tag`.
- **Nur `visibleIf` lässt sich setzen.** Was das Teil in 3D bewegt oder zeigt, bleibt. Jedes andere Feld ist ein Fehler (`content.schema`), ebenso ein Kasten oder Antrieb einer Beigabe an einem geerbten Teil (`room3d.extra-part`).

### Hotspot auf beiden Seiten

Die Schicht nennt nur, was sich ändert: `verbs`, `visibleIf`, `useItem`, `exit.if`, `exit.else`.

- **Fehlt ein Feld in der Schicht, gilt das des Grundspiels vor und nach `A`.** Eine Tür ohne `exit` in der Ergänzung öffnet sich also im Kapitel unter der Bedingung des Prologs.
- **Steht ein Feld da, ersetzt es das alte ab `A` ganz.** Die alte Bedingung zählt dann nicht mehr mit.
- `verbs` nennt dieselben Verben wie im Grundspiel, sonst stünde ein leeres Verb im Menü (`layer.verbs-differ`).
- **`useItem` gilt je Gegenstand.** Ein genannter bekommt ab `A` die neuen Effekte, ein nicht genannter behält seine. Kannte das Grundspiel den Gegenstand dort nicht, gilt davor der Standardsatz `defaults.useItem`. Soll ein alter Eintrag weg, steht dort derselbe Standardsatz als `say`.
- `name`, `walkTo`, `facing`, `lookFromAfar`, `exit.room` und `exit.spawn` bleiben (`layer.shape-fixed`).
- **[`lookFromAfar`](../../../docs/architektur/asset-vertrag/raum.md#roomjson) kommt vom Grundspiel** (FA-E-89). Die Schicht kann es an einem geerbten Hotspot weder setzen noch abschalten. Hat er es, läuft auch deine neue `look`-Liste, wo die Spielfigur gerade steht: Schreib nichts hinein, was Nähe braucht, etwa `pickUp` oder einen Satz über Wärme. Neue Hotspots und Figuren der Schicht dürfen es selbst nennen.

```json ergaenzung
{ "schemaVersion": 1, "id": "zimmer",
  "parts": { "waage": { "visibleIf": { "flag": "zimmer.waage" } } },
  "hotspots": {
    "hotspot-tuer-korridor": { "exit": { "if": { "flag": "zeit.morgen" } }, "useItem": { "bindeleim": [{ "type": "say", "text": "Die Tür klemmt nicht." }] } },
    "hotspot-waage": { "name": "Waage", "walkTo": { "x": 850, "y": 285 }, "verbs": { "look": [{ "type": "say", "text": "Eine Waage." }] } } } }
```

## 3D-Seite

Zu einem Raum des Grundspiels darf die Schicht `sounds.json`, `cameras.json`, `figuren.json`, `effekte.json` und `szenen.json` haben. Sie zählen nicht zum gebackenen Licht. Gleichnamige Dateien wachsen Abschnitt für Abschnitt zusammen, denselben Schlüssel gibt es nur auf einer Seite (`room3d.duplicate-key`). Jede andere Datei dort, auch `base.json`, ist ein Fehler (`game.base-light`), ebenso in `sounds.json`, `cameras.json` und `figuren.json` jeder Abschnitt, der nicht dorthin gehört, etwa eine Lampe. 3D-Einträge beider Seiten gelten unabhängig von `since`: Was erst im Kapitel wirken soll, braucht eine eigene Bedingung. Ausgenommen sind [geerbte Signale](#geerbte-signale), die die Schicht neu setzt. Schneefall des Grundspiels hört im Kapitel auf, wenn `effekte.json` der Schicht seinen Emitter mit `emit` schaltet, unter `when` mit dem Gegenteil von `since`. In `effekte/stimmungen.json` und `effekte/farbwelten.json` gelten die Einträge beider Seiten, die Regeln der Schicht folgen auf die des Grundspiels. Bei den [Farbwelten](farbwelten.md) gewinnt die letzte erfüllte Regel, also das Kapitel.

### Geerbte Signale

Ein Signal des Grundspiels schaltet im Kapitel weiter nach seinen alten Flags. Soll es sich ändern, nennt `effekte.json` der Schicht es unter `inheritedSignals`, mit neuer Bedingung. Das ist `inheritedParts` für die 3D-Seite:

```json geerbt
{ "schemaVersion": 1,
  "inheritedSignals": {
    "regen": { "when": { "flag": "zeit.herbst" } },
    "wind": { "when": { "not": { "flag": "kapitel.begonnen" } } } } }
```

- **Nur in `effekte.json` einer Schicht, zu einem Raum des Grundspiels,** egal in welcher Datei das Signal dort steht. Anderswo ist der Schlüssel unbekannt (`room3d.invalid`).
- **Ab `A` zählt nur die neue Bedingung,** davor nur die alte. Setzen zwei Schichten dasselbe Signal, gilt die obere ab ihrem Flag, bis dahin die darunter.
- **Nur `when` lässt sich setzen.** Was das Signal schaltet, bleibt. Jedes andere Feld ist ein Fehler (`room3d.invalid`).
- **Nur Namen, die es im Grundspiel gibt** (`layer.signal-unknown`). Ein neues Signal steht unter `signals`, dort ist ein vorhandener Name ein Fehler (`room3d.duplicate-key`).
- **Soll das Signal ganz weg,** nimm das Gegenteil des eigenen `since` wie oben bei `wind`.
- **Eine Sonne schaltet man ganz um:** Nennt die Schicht einen Stand, nennt sie alle, auch die an Raumteilen (`inheritedParts`). Sonst sind zwei zugleich an oder keiner ([licht.md](licht.md)).
- **Was ohne Signal läuft,** etwa ein Klang ohne Antrieb, lässt sich so nicht ändern. Dafür legt die Schicht ein eigenes Signal an.
- **Ein Signal, das eine Flasche am Prüfungstisch zeigt, nicht neu setzen:** Die nahe Kamera dort liest den Gegenstand direkt aus `when`.
- **Beim Umzug** stehen alte und neue Bedingung zusammen im Signal. Liegt es in einer Datei, die zum gebackenen Licht zählt, wird der Raum dabei einmal neu gebacken.

### Figuren nur für das Kapitel

Kennt der Prolog eine Figur nicht, stehen ihre Angaben in `world3d/figuren/<id>.json` im Ordner des Kapitels, nie im gemeinsamen Vorrat. Der geht ganz in den Build des Prologs und verriete sie. Das gilt für Platzhalter und gelieferte Figuren.

- **`npm run figur` findet den Ort selbst** und nennt ihn. Eine vorhandene Datei bleibt, wo sie ist. Gibt es keine, zählt der Inhalt: Hat nur das Kapitel `characters/<id>/`, gehört sie dorthin, sonst in den Vorrat.
- **Kommt die Figur später auch im Prolog vor,** zieht die Datei von Hand in den Vorrat um.
- **Stofffamilien** stehen für alle in `world3d/figurenlook/stoffe.json`, auch im Prolog. Ihr Name sagt, wie der Stoff aussieht, nie, wer ihn trägt.
- **Beim Umzug ins Hauptspiel** wandern alle diese Dateien in den Vorrat `world3d/figuren/`.
- **Geprüft:** Der Schritt `figuren` vermisst gelieferte Figuren auch hier. Dass nichts von ihnen im Prolog landet, prüft `tools/auslieferung/auslieferung.test.mjs` am Build (FA-E-61).

### Beigaben

`beigabe.json` stellt Dinge in einen gebackenen Raum. Sie kennt `assets`, `hotspots`, `passages`, `motions` und `parts` wie [`base.json`](raum.md).

```json beigabe
{ "schemaVersion": 1,
  "assets": [{ "id": "waage", "at": [850, 150], "grey": [{ "box": [0.36, 0.75, 0.36], "at": [0, 0.375, 0], "hotspot": "hotspot-waage", "part": "waage" }] }],
  "hotspots": { "hotspot-waage": { "node": "hotspot:hotspot-waage" } },
  "motions": { "waage-kippt": { "type": "pose", "node": "pivot:waage-balken", "a": {}, "b": { "rz": 17 }, "hz": 0.9, "damping": 0.28 } },
  "parts": {
    "waage": { "drives": [{ "do": "show", "node": "part:waage" }] },
    "waage-schief": { "drives": [{ "do": "pose", "motion": "waage-kippt" }] } } }
```

- **Beigaben sind nie gebacken.** Sie nehmen ihr Licht von den Messpunkten des Raums und werfen keinen gebackenen Schatten. Nimm sie nur für kleine, freie Dinge, nie für Wände, Böden oder Lampen. Der Lichtschlüssel bleibt gleich.
- **Jeder Kasten nennt ein `part`**, das die Schicht unter `parts` in ihrer Ergänzung anlegt, mit Bedingung (`room3d.extra-part`). Sonst stünde die Beigabe auch vor dem Kapitel im Raum. Die Kästen bleiben, auch wenn es ein Modell gibt: Ohne GLB springen sie ein.
- **Im gebauten Modell liegt jedes sichtbare Netz unter einem Knoten `part:…`**, und jeden dieser Knoten schaltet unter `parts` ein `show` (`room3d.extra-part`). Was sich nur bewegt oder leuchtet, ist ein `pivot:` darin. Klickkörper (`hotspot:…`) dürfen daneben liegen, sie sieht man nie.
- **Nur klickbar, nie zu sehen:** Gehört ein Klickziel zu etwas, das schon im Raum steht, etwa ein Fenstergriff, bleibt es bei Kästen ohne Modell. Ihr `part` bekommt eine Bedingung, die im Kapitel nie zutrifft: `{ "not": { "flag": "<since>" } }`. Der Klick geht trotzdem, denn ihn schalten nur die Bedingungen des Hotspots.
- **`parts` nennt nur Raumteile der Schicht.** Erlaubte Antriebe sind `show`, `pose`, `motion`, `clip`, `glow` und `sound`. Stimmungen, Verwandlungen und Flüssigkeiten stehen in `effekte.json`, Lampen und Funken gibt es nicht.
- **Eine Beigabe ändert nur, was sie selbst mitbringt** (`room3d.extra-node`): Knoten und Clips ihrer Modelle, Bewegungen aus derselben Datei, Klänge aus `sounds.json` der Schicht. Sonst stünde im gebackenen Raum etwas anders als in seinem Licht. Phasen gibt es nicht, also auch kein `cycle`.
- **Stufenloses wie der Ausschlag einer Waage** ist eine Bewegung [`gauge`](messwert.md) auf einem eigenen Knoten. Sie braucht kein Raumteil und keinen Antrieb.
- Nur in einer Schicht und nur zu einem Raum des Grundspiels (`room3d.extra-only`). In eigenen Räumen gehören Assets nach `base.json`.
- **Beim Umzug** bleiben die Dinge geschaltete Teile. Das Backen lässt sie aus wie jeden Knoten mit `show`, sie nehmen ihr Licht also weiter von den Messpunkten. Ihre Modelle zählen dann aber zum Lichtschlüssel des Raums: Jede Änderung an einem Kapitelmodell macht sein gebackenes Licht veraltet, der Raum muss neu gebacken werden. Offen ist dann noch, dass auch der Prolog ihre Modelle lädt.

## Prüfen

`inhalt` und `room3d` prüfen das zusammengeführte Spiel. Was im Modell einer Beigabe steckt, sieht nur `room3d`, denn dafür muss die GLB gebaut sein. `licht`, `npm run licht`, `schaerfe` und die Rundgänge nehmen aus einer Schicht nur deren eigene Räume und die Beigaben, denn die Räume des Grundspiels sind mit ihm dran.
