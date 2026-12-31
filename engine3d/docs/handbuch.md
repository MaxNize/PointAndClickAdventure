# Die 3D-Engine auf einen Blick

Dieses Handbuch zeigt, wie du unser Spiel startest, was die Engine kann und wie sie aufgebaut ist. Du brauchst weder Programmier- noch 3D-Kenntnisse. **Engine** heißt das Programm, das aus unseren Räumen, Figuren und Texten ein laufendes Spiel macht.

Willst du nur spielen, genügt Kapitel 1. Die Kapitel 7 bis 12 stehen in [Teil 2](handbuch-teil-2.md). Willst du etwas bauen, führt dich das [Handbuch zum Arbeiten](handbuch/README.md) Schritt für Schritt weiter.

## 1. Das Spiel starten

### Was du brauchst

| Was | Welche Fassung | Wofür |
|---|---|---|
| [Node](https://nodejs.org) | 22.18 oder neuer | führt die Engine aus |
| [Git](https://git-scm.com) und [Git LFS](https://git-lfs.com) | aktuelle Fassung | holen das Projekt. Git LFS lädt die großen Lichtdateien |
| Chrome oder Edge | aktuelle Fassung | darin läuft das Spiel. In Safari können Schattenbilder an der Wand harte statt weicher Kanten haben |
| Grafikkarte | keine feste Mindestanforderung | je stärker, desto flüssiger und schärfer |

### Einmal einrichten

Öffne ein Terminal, also ein Fenster für Textbefehle, und gib diese Zeilen nacheinander ein:

```bash
git lfs install
git clone https://github.com/MaxNize/PointAndClickAdventure.git
cd PointAndClickAdventure
npm ci
cd engine3d
npm run assets
```

`npm ci` lädt die nötigen Pakete. `npm run assets` baut alle 3D-Modelle auf deinem Rechner. **Das dauert beim ersten Mal einige Zeit.** In unserem Test auf einem stark ausgelasteten Rechner waren es 17 Minuten für 194 Modelle, auf einem freien geht es schneller. Danach baut der Befehl nur noch, was sich geändert hat.

### Spielen

Du bist im Ordner `engine3d`. Wähl einen Befehl:

| Was | Befehl |
|---|---|
| Prolog | `npm run spiel -- hauptspiel` |
| Kapitel 1 (im Aufbau) | `npm run spiel -- kapitel1` |
| Kapitel 2 (im Aufbau) | `npm run spiel -- kapitel2` |
| Kapitel 3 (in Grau) | `npm run spiel -- kapitel3` |
| Demo der Engine, „Das Kabinett der Kunststücke“ | `npm run dev` |

Öffne dann `http://127.0.0.1:5301/` im Browser und warte, bis der Titel fertig geladen ist. Lass das Terminal offen, solange du spielst. `Strg + C` beendet das Spiel. Es läuft immer nur eines zur selben Zeit.

### Steuerung

| Eingabe | Wirkung |
|---|---|
| Linksklick | hingehen, durch eine Tür gehen, nächster Satz |
| Rechtsklick | zeigt, was mit einem Ding, einer Person oder einem Gegenstand im Inventar geht |
| Ziehen, Mausrad | Blick drehen, näher heran und zurück |
| Maustaste oder `Leertaste` 1 Sekunde halten | Zwischensequenz überspringen |
| `H` | Hilfe mit allen Tasten |
| `G`, `M`, `R` | Grafik einstellen, Ton aus und an, Rezeptbuch (sobald du ein Rezept kennst) |

### Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| Es ruckelt | `G` drücken, kleinere Auflösung oder Voreinstellung „Niedrig“ wählen. `L` zeigt die Bilder je Sekunde, ab 30 ist es in Ordnung |
| Graue Kästen im Raum | Fehlt nur das Modell, ist das in Kapitel 1 noch Absicht. Im Prolog und in der Demo hilft `npm run assets` |
| Räume sehen flach und falsch beleuchtet aus | Das Licht fehlt: `git lfs install`, dann `git lfs pull` |
| „Port 5301 is already in use“ | Es läuft schon ein Spiel. Beende es im anderen Terminal mit `Strg + C` |
| Nach `git pull` geht etwas nicht mehr | Im Projektordner `npm ci`, dann in `engine3d` noch einmal `npm run assets` |

### Aufhören und weiterspielen

Das Spiel sichert von selbst, sobald gerade nichts läuft. Du kannst den Tab also jederzeit schließen. Beim nächsten Mal steht im Titel „Fortsetzen“ und bringt dich in denselben Raum zurück. Hörst du mitten in einer Szene auf, siehst du sie noch einmal ganz.

Der Stand liegt nur in deinem Browser. In einem anderen Browser oder im privaten Fenster fängst du von vorn an. Mehr dazu, auch zu „Neues Spiel“: [Aufhören und weiterspielen](handbuch/02-spielen-und-pruefen.md#aufhören-und-weiterspielen).

## 2. Was die Engine kann

![Der Vorplatz der Akademie am Abend](bilder/vorplatz.jpg "Vorplatz der Akademie, der erste Raum des Prologs.")

| Funktion | Was du davon siehst |
|---|---|
| Räume in 3D | Du drehst den Blick, gehst umher und fährst mit der Kamera durch Türen |
| Vorberechnetes und bewegtes Licht | Warme Lampen, kühle Ecken, Lichtbahnen durch Fenster, Schatten, die mitgehen |
| Farbwelten | Jedes Kapitel hat eigene Farben, auch in Räumen, die wiederkehren |
| Figuren mit Skelett | Sie gehen, sprechen, greifen und schauen dich an. Rock und Haar schwingen mit |
| Kamera mit Regie | Ruhige Fahrten, Schnitte im Gespräch, Kinobalken |
| Rätsel und Gegenstände | Ansehen, nehmen, kombinieren, benutzen |
| Dialoge | Antworten zur Wahl, auch gesperrte mit einem Schloss |
| Rezeptbuch | Ein Buch zum Blättern, in dem du Tränke herstellst |
| Effekte | Funken, Dampf, Flammen, Feuerwerk, nasser Boden, Stoffe, die sich verwandeln |
| Räumlicher Klang | Schritte klingen je nach Boden anders, der Nachbarraum dringt gedämpft durch die Wand |
| Einstellbare Grafik | Drei Voreinstellungen und einzelne Schalter |

### Was es heute zu spielen gibt

| Spiel | Räume | Stand |
|---|---|---|
| Demo | Rotunde, Werkstatt, Galerie, Bühne, Maschinenraum | fertig, gut zum Zeigen der Engine |
| Prolog | Vorplatz, Vitas Zimmer, Korridor, Prüfungssaal | von Anfang bis Ende spielbar, ausgestaltet |
| Kapitel 1 | Lehrgang, Lehrsaal, Platz am Incendium, Professorenzimmer, Bibliothek, Magazin, Festsaal, Tore, dazu Räume aus dem Prolog | spielbar, aber noch nicht überall ausgestaltet |

So weit sind die Räume von Kapitel 1:

- **Ausgestaltet:** Lehrgang (der Gang vor dem Lehrsaal), Lehrsaal, Professorenzimmer, Bibliothek, Magazin und Festsaal.
- **Vorläufig:** Am Platz am Incendium und an den Toren stehen erste Formen, die Feinarbeit folgt.

## 3. Wie alles zusammenhängt

Das Spiel besteht aus drei Teilen. Jeder kennt nur seine Aufgabe:

- **Der Spielkern** entscheidet, was geschieht. Er weiß, wo jemand steht, was im Inventar liegt und welche Rätsel gelöst sind. Er kennt weder Browser noch Bild.
- **Die Darstellung** zeigt es in 3D: Räume, Figuren, Licht, Kamera, Klang. Menüs, Dialoge und Inventar liegen darüber.
- **Die Inhalte** sind Dateien. Räume, Dialoge und Rätsel stehen in Textdateien, Modelle entstehen aus kurzen Bauanleitungen im Code.

```mermaid
flowchart LR
  Du["Du klickst"] --> Darstellung["Darstellung in 3D"]
  Darstellung -- "Befehl" --> Kern["Spielkern"]
  Kern -- "Ereignis" --> Darstellung
  Inhalte["Inhalte als Dateien"] --> Kern
  Inhalte --> Darstellung
  Darstellung --> Bild["Bild und Ton"]
```

### Vom Klick zum Ergebnis

Ein Beispiel: In einem Raum steht ein Fass, das sich öffnen lässt. Du klickst darauf und wählst „Öffnen“:

1. Die Darstellung prüft, welches Ding unter dem Mauszeiger liegt, und schickt dem Kern den Befehl „Fass öffnen“.
2. Der Kern sucht den Weg dorthin und prüft die Bedingungen, zum Beispiel ob du vorher gefragt hast.
3. Er merkt sich das Ergebnis und meldet: „Das Fass ist offen.“
4. Die Darstellung lässt den Deckel aufschwingen und spielt den Klang dazu.

**Was bringt die Trennung?** Ein Rätsel lässt sich ohne Grafikkarte automatisch durchspielen. Und ein Raum kann neu aussehen, ohne dass ein Rätsel kaputtgeht.

Die Technik darunter: Alles ist in TypeScript geschrieben. Die Bibliothek three.js zeichnet, die Oberfläche entsteht mit React. Mehr dazu im [Überblick](handbuch/01-ueberblick.md).

## 4. Räume, Licht und Farbwelten

![Der Korridor am Tag](bilder/korridor-tag.jpg "Korridor der Akademie am Tag. Der polierte Boden spiegelt Fenster und Figuren.")

![Der Korridor am Abend](bilder/korridor-abend.jpg "Derselbe Korridor am Abend, mit Mondlicht und Kerzen.")

**Ein Raum** hat eine Hülle aus Wänden, Boden und Decke. Darin stehen Möbel und Dinge zum Anklicken. Fehlt ein Modell noch, zeigt die Engine einen grauen Kasten. So lässt sich ein Raum früh spielen und erst danach ausgestalten.

**Licht** entsteht auf zwei Wegen. Das meiste rechnet der Rechner einmal vorher aus und speichert es, das nennt man **gebackenes Licht**. Dazu gehören weiche Schatten und das Licht, das von Wänden zurückkommt. Einige Lampen rechnet das Spiel in jedem Bild neu, damit Schatten den Figuren folgen.

**Farbwelten** geben jedem Kapitel seine Stimmung. Der Prolog ist violett und glutrot, Kapitel 1 silbern, Kapitel 2 schwefelgelb mit schieferblauen Schatten, Kapitel 3 kupferrot mit braunen Schatten. Kommt ein Raum in mehreren vor, kann die Engine sein Licht umfärben, ohne es neu zu backen. Leuchtfarben wie das Grün von Vitas Kolben bleiben dabei gleich. Im Prolog fehlt nur noch der Prüfungssaal, er leuchtet noch in den alten warmen Farben. Die Regeln stehen im [Vertrag für Farbwelten](vertrag/farbwelten.md).

![Der Lehrsaal in Silber](bilder/lehrsaal-hell.jpg "Der Lehrsaal in Silber, der Farbwelt von Kapitel 1.")

![Der verdunkelte Lehrsaal](bilder/lehrsaal-dunkel.jpg "Derselbe Saal mit geschlossenen Läden. Jetzt leuchten Kessel, Gefäße und Planeten.")

Räume lädt die Engine nach Bedarf: zuerst den, in dem du stehst, dann im Hintergrund die Nachbarn. Mehr: [Licht und Bild](licht-und-bild.md), [Lichtbahnen](lichtbahnen.md), Licht im [Korridor](licht-korridor.md), im [Lehrgang](licht-lehrgang.md), im [Lehrsaal](licht-lehrsaal.md), im [Krankenflügel](licht-krankenfluegel.md), in der [Halle](licht-halle.md), im [Büro](licht-buero.md), im [Kellerflügel](licht-kellerfluegel.md) und im [Salon](licht-anwesen.md), aus Kapitel 3 im [Ausgang](licht-rampe.md), im [Labor](licht-labor.md) und im [Versteck](licht-versteck.md).

## 5. Figuren und Bewegung

![Eine Figur im Prüfungssaal](bilder/figur.jpg "Professor Gutta. Figuren sind dunkel und heben sich mit einer Lichtkante vom Raum ab.")

Unsere Figuren sind fast schwarz, mit heller Lichtkante und leuchtenden Augen. **Wie viel du erkennst, hängt davon ab, wie gut Vita die Person kennt:** Es gibt die Stufen fremd, angesprochen und bekannt. Einige Figuren bleiben trotzdem dunkle Umrisse mit silberner Kante.

- **Skelett:** In jeder Figur stecken Gelenke. Bewegt sich ein Gelenk, bewegt sich der Körper mit.
- **Bewegungen:** Stehen, Gehen und Sprechen hat jede Figur. Dazu kommen Gesten wie Winken oder Jubeln. Eine Prüfung achtet darauf, dass beim Gehen kein Fuß rutscht.
- **Stoff und Haar:** Röcke, Mäntel und Zöpfe schwingen nach.
- **Blick:** Figuren drehen Kopf und Oberkörper, statt starr geradeaus zu schauen.

![Der Figurenraum](bilder/figurenraum.jpg "Der Figurenraum: Regina und Vita im Licht der Rotunde.")

Im **Figurenraum** kannst du jede Figur im Licht der echten Räume ansehen, drehen und bewegen. Creative zieht dort auch eigene Figuren hinein und bekommt gleich gesagt, ob etwas fehlt. Start: `npm run figurenraum`. Anleitung: [Figur im Licht ansehen](../../docs/creative/guides/figur-im-licht-ansehen.md).

## 6. Kamera und Inszenierung

![Unter dem Gefährt hindurch](bilder/eroeffnung.jpg "Aus der Eröffnung: Die Kamera fährt unter dem Gefährt hindurch.")

Die Kamera folgt der Spielfigur ruhig durch den Raum. Für alles andere gilt eine Regel: **eine ruhige Fahrt oder ein klarer Schnitt, nie ein Ruck.** Tests messen Fahrten nach.

| Moment | Was die Kamera tut |
|---|---|
| Tür | Sie fährt mit der Figur in einem Zug in den nächsten Raum |
| Gespräch | Sie schneidet auf die Person, die spricht, der Hintergrund wird unscharf |
| Zwischensequenz | Sie folgt einer Liste von Einstellungen, mit Schrift, Kinobalken und Wegen der Figuren |
| Eröffnung | 54 Sekunden ohne einen einzigen Schnitt, vom Zitat bis zum ersten spielbaren Bild |
| Beginn von Kapitel 1 | Eine gerade Fahrt vom Fenster des Lehrgangs zurück bis vor die Tür des Lehrsaals |

Alle Szenen laufen live in der Engine, nichts davon ist ein Video. Wem Kamerafahrten unangenehm sind: Mit „Bewegung verringern“ in den Einstellungen des Betriebssystems zeigt das Spiel Schnitte statt Fahrten. Mehr: [Kamera](kamera.md), [Eröffnung](eroeffnung.md).

Weiter mit [Teil 2](handbuch-teil-2.md): Rätsel und Dialoge, Klang, Grafik, Inhalte bauen, Prüfungen, Glossar.
