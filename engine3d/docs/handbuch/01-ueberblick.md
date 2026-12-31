# Überblick

Wie aus einem Klick ein Bild wird, wer was entscheidet und was die Fachwörter bedeuten.

## Vom Klick zum Bild

Beispiel: Du klickst auf ein Fass, Vita geht hin und öffnet es.

```mermaid
sequenceDiagram
  participant Du
  participant Buehne as Bühne
  participant Kern
  participant Bild as Bildkette
  Du->>Buehne: Klick auf das Bild
  Buehne->>Kern: Befehl: geh zu hotspot-fass, öffne es
  Kern->>Kern: Weg suchen, Bedingung prüfen, Flag setzen
  Kern-->>Buehne: Ereignis: ein Flag hat sich geändert
  Buehne->>Buehne: Deckel schwingt auf, Klang spielt
  Buehne->>Bild: Szene mit neuer Lage
  Bild-->>Du: fertiges Bild, mindestens 30-mal je Sekunde
```

1. **Der Klick.** Die Engine verfolgt einen Strahl von der Kamera durch den Mauszeiger. Trifft er einen Klickkörper, ist das Ziel klar (`src/input`).
2. **Der Kern entscheidet.** Er liegt im Hauptordner unter `src/engine/core` und kennt weder Bild noch 3D. Er weiß, wo jemand steht, was im Inventar liegt und welche Flags gesetzt sind. Ein Flag ist ein Merkzettel wie `uebung.fass-offen`.
3. **Ereignisse.** Der Kern meldet, was geschehen ist. Er ruft nie selbst etwas in der Darstellung auf.
4. **Die Bühne** (`src/world`) hält Räume, Modelle und Figuren. Sie schaut in die 3D-Daten, was bei diesem Stand zu sehen ist: Deckel auf, Lampe an. Licht, Klang, Teilchen und Kamera sind eigene Pakete unter `src/features`.
5. **Die Bildkette** (`src/render`) zeichnet die Szene und verbessert das Bild in Schritten: Schatten in Ecken, Lichtbahnen, Schärfe, glatte Kanten, Leuchten, Farbstimmung. Reihenfolge: [Bildkette](../bildkette.md).

Darüber liegt die **Oberfläche** (`src/ui`) aus React: Menü, Dialog, Inventar.

**Warum die Trennung?** Ein Rätsel lässt sich ohne Grafikkarte durchspielen und prüfen. Und ein Raum kann sein Aussehen ändern, ohne dass ein Rätsel kaputtgeht.

## Ein Raum hat zwei Seiten

| Seite | Datei | Beispiel |
|---|---|---|
| Was geschieht | `content/rooms/<raum>/room.json` | „Das Fass lässt sich erst öffnen, wenn man gefragt hat.“ |
| Wie es aussieht | `world3d/<raum>/base.json` und weitere | „Das Fass steht hinten rechts, der Deckel dreht sich um 40 Grad.“ |

Beide treffen sich nur über Namen: Der Hotspot `hotspot-fass` steht in beiden. Wo die Ordner für Demo und Hauptspiel liegen: [Ein Ordner je Spiel](../vertrag/README.md#ein-ordner-je-spiel).

## Die Spiele

| Spiel | Was es ist | Start |
|---|---|---|
| `demo` | „Das Kabinett der Kunststücke“, fünf fertige Räume. Gut zum Abschauen | `npm run dev` |
| `hauptspiel` | der Prolog, von Anfang bis Ende spielbar und ausgestaltet | `npm run spiel -- hauptspiel` |
| `kapitel1`, `kapitel2`, `kapitel3` | je ein Kapitel für sich, [als Schicht](../vertrag/schicht.md) über den früheren. Durchspielbar, noch vorläufig | `npm run spiel -- kapitel1` |
| `gesamt` | [das durchgehende Spiel](../vertrag/kapitelwechsel.md): Prolog und Kapitel 1 bis 3 am Stück | `npm run spiel -- gesamt` |

Modelle, Materialien und Figuren gehören allen.

## Wer entscheidet was

| Rolle | Entscheidet |
|---|---|
| Creative | Storyboard, Stimmung, Grundidee, Aussehen der Figuren. Zeichnet dafür in 2D |
| Entwicklung | alles, was beim Umsetzen offen bleibt: Grundriss, Möbel, Licht, Kamera, Sätze beim Ansehen, kleine Ereignisse. Nichts davon widerspricht [`docs/creative/`](../../../docs/creative/README.md) |
| Testing | prüft Dialoge und Texte, nachdem sie im Spiel sind |
| Product Owner | was als Nächstes drankommt und ob eine Story fertig ist |

Eine neue Figur, ein Ereignis mit Folgen für die Handlung oder ein Hinweis auf den Twist wird vorher gefragt. Dass das Spiel in 3D entsteht, ist entschieden: [Entscheidungen](../../../docs/entscheidungen.md) vom 24.12.2026.

## Begriffe

**Dateien und Modelle**

| Begriff | In einem Satz |
|---|---|
| Asset | ein 3D-Modell mit eigenem Ordner in `assets-src/`, etwa ein Bett oder eine Tür |
| GLB | das Dateiformat des fertigen Modells. Der Rechner baut es, es liegt nicht in Git |
| Mesh, Netz | die Oberfläche eines Modells aus vielen Dreiecken |
| Material | woraus eine Fläche ist: Holz, Messing, Putz. Es bestimmt Farbe, Glanz und Muster |
| Knoten | eine benannte Stelle im Modell, die man ansprechen kann: `pivot:deckel` dreht sich, `light:docht` leuchtet |
| Klickkörper | unsichtbare Form um ein Ding, die den Klick auffängt |
| Hülle | das Modell für Boden, Wände und Decke eines Raums |
| Graukasten | grauer Platzhalter, bis das Modell da ist |
| Clip | eine fertige Bewegung einer Figur, etwa Gehen oder Winken |
| Skelett | Gelenke in einer Figur. Bewegt sich ein Gelenk, bewegt sich die Haut mit |
| Antrieb | was ein Zustand im Raum auslöst: zeigen, bewegen, leuchten, klingen |

**Licht**

| Begriff | In einem Satz |
|---|---|
| Licht in Echtzeit | wird in jedem Bild neu gerechnet, damit sich Schatten bewegen. Teuer, deshalb wenige Lampen |
| Gebackenes Licht | wird einmal vorher gerechnet und gespeichert. Kostet im Spiel fast nichts, stimmt aber nur, solange nichts verrückt wird |
| Abpraller | Licht, das von einer Wand zurückkommt und das Dunkel aufhellt |
| Lampenplatz | einer der festen Plätze für Lampen in Echtzeit. Jeder Raum hat gleich viele, damit beim Betreten nichts ruckelt |
| Hauptlicht | die erste Lampe mit Schatten, meist Fenster oder große Lampe |
| Schattenkarte | ein Bild aus Sicht der Lampe. Was die Lampe nicht sieht, liegt im Schatten |

**Bild und Leistung**

| Begriff | In einem Satz |
|---|---|
| Hauptpass | der erste und teuerste Schritt eines Bildes: alle Modelle mit Material und Licht zeichnen |
| Bildkette | alle Schritte vom Hauptpass bis zum fertigen Bild |
| FSR | rechnet ein kleineres Bild scharf auf volle Größe hoch und glättet Kanten. Bringt mehr Bilder je Sekunde |
| Nativ | ohne Hochrechnen, jeder Bildpunkt wird gezeichnet |
| Frametime | Zeit für ein Bild. 33 Millisekunden ergeben 30 Bilder je Sekunde |
| Shader, Programm | kleines Programm für die Grafikkarte. Entsteht eines erst mitten im Spiel, ruckelt es |
| WebGPU, WebGL2 | zwei Wege des Browsers zur Grafikkarte. WebGPU ist die Vorgabe, WebGL2 der Ersatz |
| three.js | die Bibliothek, mit der wir zeichnen |

Maße, IDs und die Begriffe der Daten stehen im [Vertrag](../vertrag/README.md#begriffe).
