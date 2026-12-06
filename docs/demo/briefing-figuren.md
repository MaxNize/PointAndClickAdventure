# Briefing für Claude Design: Figuren

Teil des [Briefings für Claude Design](briefing-uebersicht.md). Regeln und Fehlercodes: [Asset-Vertrag: Figur](../architektur/asset-vertrag/figur.md). Abgeglichen mit `demo/characters/*/character.svg`, `character.json` und `animations.json`.

Der [Figuren-Styleguide](../creative/guides/figuren-styleguide/README.md) gilt hier nur für Umriss, Silhouette und Leuchtfarbe. Er beschreibt ein anderes Rig (Hüfte 352, Sohle 773) und Farben über CSS-Klassen. Für diese Demo gelten allein die Maße und das Format unten.

## Der heikelste Teil

Die drei Figuren sind fertig gezeichnet. Ihre Animationen in `animations.json` sind aus genau dieser Zeichnung erzeugt: Drehwinkel, Verschiebungen und die Schrittweite beim Laufen passen zu den gezeichneten Gelenken und Gliederlängen. Eine neue `character.svg` funktioniert deshalb nur, wenn sie die Geometrie unten exakt trifft. Weicht ein Gelenk ab, reißen Arme ab, Füße rutschen beim Laufen, der Besen schwebt über dem Boden.

- Reihenfolge: erst Gegenstände und Räume, die Figuren zuletzt.
- Eine Figur je Anfrage. Vor der nächsten jede Animation in der Figuren-Vorschau `/?dev=figuren` prüfen.
- Trifft eine Zeichnung die Geometrie nicht, wird sie nicht übernommen. `pivots` im JSON nachzuziehen reicht nicht, die Keyframes rechnen mit der alten Zeichnung.
- Neue Animationen für eine neue Zeichnung sind eine eigene Aufgabe, nicht Teil dieses Briefings.

## Was die Engine mit der Figur macht

- Sie zeigt je nach Blickrichtung genau eine Ansicht. Nach links spiegelt sie `view-side`.
- Sie stellt den Anker auf den Fußpunkt im Raum und skaliert die Figur mit der Tiefe.
- Die Größe kommt aus `height` in `character.json`: Lio 430, Kolben 400, Hubert 550 Raumeinheiten bei Skalierung 1. Alle drei füllen die viewBox gleich. Huberts Wucht entsteht durch Breite und Masse, die Größe macht die Engine.
- Sie dreht und verschiebt die Teile um feste Drehpunkte: stehen `idle`, laufen `walk`, sprechen `talk`, dazu eigene Animationen.

| Figur | eigene Animationen | was sich bewegt |
|---|---|---|
| Lio | `jubeln`, `klatschen` | beide Arme nach oben, kleiner Sprung; Klatschen vor dem Körper |
| Kolben | `verbeugen`, `zeigen` | Oberkörper neigt sich um (200,530), der untere Rock bleibt stehen; rechter Arm zeigt nach vorn |
| Hubert | `fegen` | beide Arme schwingen, der Besen fegt mit eigenen `x`/`y`-Spuren |

## Geometrie, die jede Zeichnung trifft

Die Werte gelten für alle drei Figuren und alle drei Ansichten, wenn nichts anderes steht.

| Maß | Wert | so in den fertigen Figuren |
|---|---|---|
| viewBox, Anker | `0 0 400 800`, Anker (200,799) | alle |
| Drehpunkte side | kopf 200,230 · koerper 200,530 · arm-links 200,270 · arm-rechts 210,270 · bein-links 190,530 · bein-rechts 210,530 | `pivots.side` |
| Drehpunkte front | kopf 200,230 · koerper 200,530 · arm-links 124,270 · arm-rechts 274,270 · bein-links 176,530 · bein-rechts 224,530 | `pivots.front` |
| Drehpunkte back | kopf 200,230 · koerper 200,530 · arm-links 274,270 · arm-rechts 124,270 · bein-links 224,530 · bein-rechts 176,530 | `pivots.back` |
| Bein | Hüfte y 530 bis Sohle y 797, also 267 lang, senkrecht unter dem Hüftpunkt | Lio, Kolben 797, Hubert 798 |
| Arm | Schulter y 270, Hand endet zwischen y 520 und 555 | Lio 551, Kolben 520, Hubert 542 |
| Hals | Teil von koerper, etwa x 190–214, von y 196 bis y 260. Hubert hat keinen sichtbaren Hals, sein Rumpf beginnt bei y 212 | Lio, Kolben |
| Kopf | Kinn bei y 215 bis 234, Oberkante Lio y 36–44, Kolben y 30–40, Hubert y 112 | `kopf` |
| Mittelachse | x 200, alle drei Ansichten deckungsgleich auf dem Anker | alle |

## Konventionen der fertigen Figuren

- **Gelenkscheiben:** Jedes Glied beginnt mit einer runden Scheibe um seinen Drehpunkt. Beim Drehen geht so keine Lücke auf. Schulter Lio r 19, Hubert r 25 bis 26, Kolben ein Puffärmel um den Schulterpunkt (y 246–310). Hüfte Lio r 16, Kolben r 13, Hubert r 22. Kolben hat zusätzlich eine Handscheibe r 11 bei y 490.
- **Ruhepose der Arme:** Die Formen eines Arms liegen in einer Gruppe mit `transform="rotate(<Grad> <Schulterpunkt>)"` innerhalb des Teils, z. B. `rotate(-3 200 270)`. So stehen die Arme 2 bis 8 Grad vom Körper ab. Erlaubt ist das nur innerhalb des Teils, nie am Teil selbst.
- **Kolbens Rock:** Der untere Rock (etwa y 500–700) ist eine Gruppe ohne `data-part` direkt in der Ansicht, zwischen den Beinen und `koerper`. Er bleibt stehen, wenn sich der Oberkörper verbeugt. `koerper` endet bei etwa y 578.
- **`kopf` in `view-back`:** In side und front steht `kopf` in `koerper` nach den Rumpfformen und liegt damit über dem Hals. In back steht `kopf` als erstes Element in `koerper`. Kragen und Schultern werden danach gezeichnet und überdecken den Hinterkopf.
- **`mund`:** In side und front liegt direkt vor `mund` ein kleiner dunkler Mundkeil in `#2c1d22`, z. B. Lio side (252,181) (266,179) (263,187). `mund` selbst ist das Kieferstück in Figurfarbe, das den Keil verdeckt. `talk` schiebt den Kiefer nach unten, dann sieht man den Keil. In back ist `mund` ein Rechteck 8 × 4 in Figurfarbe bei x 196–204.
- **Zusatzteile:** `klemmbrett` (Kolben) liegt in `arm-links` innerhalb der gedrehten Armgruppe, side x 180–234, y 474–556, Klemme in Gold. `besen` (Hubert) liegt in `arm-links` vor der gedrehten Armgruppe: Stiel von (182,330) schräg nach unten, Borsten bis y 797. Kontaktpunkte der Borstenmitte: side (285,797), front (89,797), back (309,797).
- **Ohne Drehpunkt:** `mund`, `klemmbrett` und `besen` haben keinen Drehpunkt. Ihre Spuren nutzen nur `x`, `y`, `opacity`. Der Besen hat solche Spuren in `idle`, `walk`, `talk` und `fegen`, deshalb müssen seine Kontaktpunkte genau stimmen.

## Block „Figur, gemeinsam“

Dieser Block kommt in jeder Figuren-Anfrage nach dem Block der Figur.

```
Technische Vorgaben Figur (verbindlich). Die Animationen sind an diese Geometrie gebunden:
- Gib genau eine SVG-Datei aus: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800">.
- Direkt unter <svg> stehen nur <defs> und genau drei Gruppen in dieser Reihenfolge:
  <g id="view-side"> Seitenansicht, Blick nach rechts
  <g id="view-front"> Vorderansicht
  <g id="view-back"> Rückansicht
- Die drei Ansichten stehen deckungsgleich: Mittelachse x 200, Fußsohlen auf y 797 (Hubert 798), gleich groß und gleich massiv.
- In jeder Ansicht genau diese Teile als <g data-part="name">, jedes genau einmal:
  koerper, kopf, mund, arm-links, arm-rechts, bein-links, bein-rechts, dazu das Zusatzteil der Figur.
- Verschachtelung: kopf liegt in koerper, mund liegt in kopf.
  arm-links, arm-rechts, bein-links, bein-rechts liegen direkt in der Ansichtsgruppe, nicht in koerper.
  Das Zusatzteil liegt in arm-links.
- Zeichenreihenfolge in der Ansichtsgruppe, hinten zuerst:
  view-side:  arm-rechts, bein-rechts, bein-links, koerper, arm-links, Anker
  view-front: bein-links, bein-rechts, koerper, arm-links, arm-rechts, Anker
  view-back:  bein-rechts, bein-links, koerper, arm-rechts, arm-links, Anker
  In view-back steht kopf als erstes in koerper, Kragen und Schultern überdecken ihn.
- Links und rechts nach Bildlage: arm-links und bein-links liegen in view-front links im Bild,
  in view-back rechts im Bild und in view-side vorn, dem Betrachter zugewandt.
- Drehpunkte (x,y), exakt einhalten:
  side:  kopf 200,230 koerper 200,530 arm-links 200,270 arm-rechts 210,270 bein-links 190,530 bein-rechts 210,530
  front: kopf 200,230 koerper 200,530 arm-links 124,270 arm-rechts 274,270 bein-links 176,530 bein-rechts 224,530
  back:  kopf 200,230 koerper 200,530 arm-links 274,270 arm-rechts 124,270 bein-links 224,530 bein-rechts 176,530
- Gliederlängen: Jedes Bein hängt senkrecht vom Hüftpunkt y 530 bis zur Sohle y 797 (Hubert 798).
  Jeder Arm hängt vom Schulterpunkt y 270, die Hand endet bei dem y aus dem Block der Figur.
  Hals in koerper von y 196 bis 260 (Hubert: Kopf sitzt direkt auf dem Rumpf), Kinn bei y 215 bis 234.
- Gelenkscheiben: Jedes Glied beginnt mit einer runden Scheibe um seinen Drehpunkt
  (Schulter r 19 bis 26, Hüfte r 13 bis 22). Rock, Mantel oder Bauch decken den Beinansatz.
- Ruhepose: Arme dürfen 2 bis 8 Grad abstehen, über eine Gruppe mit rotate um den Schulterpunkt
  innerhalb des Arm-Teils. Sonst kein transform an Ansichten, Teilen und Gruppen dazwischen.
- mund: in side und front ein Kieferstück in Figurfarbe über einem kleinen dunklen Mundkeil #2c1d22,
  der Keil liegt direkt vor mund im kopf. In back ein Rechteck 8 x 4 bei x 196–204 in Figurfarbe.
- Bewegungsumfang: Arme drehen bis 160 Grad nach oben, Beine bis 18 Grad in side,
  koerper neigt sich in side um 20 Grad um 200,530. Nichts darf dabei abreißen oder eine Lücke zeigen.
- Anker: in jeder Ansicht als letztes Element genau <circle data-part="anchor" cx="200" cy="799" r="1" fill="none"/>.
- Keine <filter>-Elemente. Leuchten nur über radialGradient in <defs>, Deckkraft 70 % nach 0.
- Farben: Figur #140e10. Hintere Gliedmaßen dürfen etwas heller sein, #1d1417.
  Die hellste Stufe der Figur ist höchstens #26191d. Keine Lichtkante, kein Gesicht.
  Leuchtfarbe nur an den genannten Trägern.
- Verwende keine <style>-, <text>-, <image>-, <script>- oder <foreignObject>-Elemente.
- Setze Farben nur als Attribute (fill, stroke) oder im style-Attribut des Elements.
- Keine on*-Attribute. href nur auf eine id in derselben Datei (#name).
- IDs nur aus Kleinbuchstaben, Ziffern und Bindestrich, mit dem Namen der Figur vorn (z. B. lio-glow).
```

## Lio

Spielfigur. Zusatzteil: keines. Leuchtfarbe `#7fe3ff`. Zielpfad: `demo/characters/lio/character.svg`.

```
Lio, Volontär im Museum. Neugierig, trocken, immer einen halben Schritt zu nah am Exponat.
Schmal und jugendlich, Anime-Proportionen, großer Kopf mit Wuschelhaar und Wirbel.
Langer Mantel mit hochgeschlagenem Kragen, Saum bei etwa y 700. Schmale Hose, flache Schuhe.
Ein Schal liegt über der Schulter, seine Enden tragen zwei Streifen in #7fe3ff.
Runde Brille, die Gläser leuchten #7fe3ff. Am Mantel ein schmaler Volontärsausweis in #7fe3ff.
Geometrie: Sohle y 797, Hände enden bei y 551, Schulterscheibe r 19, Hüftscheibe r 16, Haaroberkante y 36 bis 44.
Kein Zusatzteil. Umriss erkennbar an: Wuschelhaar, langem Mantel, Brille im Profil.
```

## Kolben

Kuratorin Kassandra Kolben, führt durch alle fünf Räume. Zusatzteil: `klemmbrett` in `arm-links`. Leuchtfarbe `#ffcf6b`. Zielpfad: `demo/characters/kolben/character.svg`.

```
Kassandra Kolben, Kuratorin. Stolz auf „ihre“ Engine, spricht in Museumsschildern, immer in Eile.
Zierlich, Wespentaille, Puffärmel, Glockenrock mit Turnüre und Schleife, schmale Pumps.
Hochsteckfrisur mit Dutt, quer durch den Dutt steckt ein Bleistift in #ffcf6b mit Kupferspitze.
Am Kragen eine Brosche und auf der Brust ein Namensschild, beide #ffcf6b.
Der untere Rock (etwa y 500 bis 700) ist kein Teil: eine Gruppe ohne data-part direkt in der Ansichtsgruppe,
zwischen den Beinen und koerper. So bleibt er stehen, wenn sie sich verbeugt. koerper endet bei etwa y 578.
Geometrie: Sohle y 797, Hand von arm-rechts endet bei y 520, Handscheibe r 11 bei y 490,
Puffärmel um den Schulterpunkt (y 246 bis 310), Hüftscheibe r 13, Klemmbrett side x 180–234, y 474–556.
Zusatzteil klemmbrett: ein Klemmbrett in der Hand von arm-links, Klemme in #ffcf6b, Zeilen in Kupfer #c9824a.
Der andere Arm, arm-rechts, endet mit ausgestrecktem Zeigefinger, mit ihm zeigt sie auf Dinge.
Umriss erkennbar an: Dutt mit Bleistift, Klemmbrett, Glockenrock.
```

## Hubert

Hausmeister, grantig, sucht seine Ölkanne. Zusatzteil: `besen` in `arm-links`. Leuchtfarbe `#ff6a3c`. Zielpfad: `demo/characters/hubert/character.svg`.

```
Hubert, Hausmeister. Grantig, wortkarg, sucht seit Tagen seine Ölkanne.
Ein Hüne im Kittel mit Fassbauch, kleiner Kopf tief zwischen den Schultern, Schiebermütze, Walrossbart,
abgespreizte Fäuste, dicke Beine, schwere Stiefel.
Auf der Seite von arm-links ein Stift in der Brusttasche und ein Schlüsselbund am Gürtel, beide #ff6a3c.
Zusatzteil besen: ein Straßenbesen in der Hand von arm-links, Stiel #1d1417, Bindung #ff6a3c.
Die Borstenmitte berührt den Boden genau bei side (285,797), front (89,797), back (309,797).
Der Besen liegt in arm-links vor der gedrehten Armgruppe, Stiel von (182,330) in side.
Geometrie: Sohle y 798, Hand von arm-rechts endet bei y 542, Schulterscheibe r 25 bis 26, Hüftscheibe r 22,
kein sichtbarer Hals, Mützenoberkante y 112.
Umriss erkennbar an: Mütze, Bauch, Besen.
```

## Abnahme-Checkliste

- [ ] `npm run validate:demo`: 0 Fehler, auch kein `character.view-missing`, `character.anchor-missing`, `animation.part-unknown`, `svg.filter-in-character`.
- [ ] viewBox `0 0 400 800`, drei Ansichtsgruppen in der Reihenfolge side, front, back, Anker (200,799).
- [ ] Jede Ansicht hat alle Teile genau einmal, das Zusatzteil steckt in `arm-links`, Arme und Beine nicht in `koerper`.
- [ ] Gelenkscheiben liegen auf den Drehpunkten, Sohlen auf y 797, Hände enden zwischen y 520 und 555.
- [ ] Figuren-Vorschau `/?dev=figuren`: In jeder Animation und Ansicht reißt nichts ab, beim Laufen rutscht kein Fuß.
- [ ] Kolben `verbeugen`: Der untere Rock bleibt stehen, der Oberkörper schließt ohne Lücke an.
- [ ] Hubert `fegen` und `walk`: Die Borsten bleiben am Boden, der Besen bleibt in der Hand.
- [ ] `talk`: Der Kiefer öffnet sich und zeigt den Mundkeil, in back bewegt sich nichts Sichtbares.
- [ ] Die Figur ist in jedem Raum das Dunkelste im Bild und allein am Umriss erkennbar.

## So übergibst du das an Claude Design

1. Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil) kopieren.
2. Block der Figur (Lio, Kolben oder Hubert) darunter kopieren.
3. Block „Figur, gemeinsam“ von oben darunter kopieren.
4. Die aktuelle `demo/characters/<id>/character.svg` anhängen und dazuschreiben: „Gelenke, Gliederlängen und Kontaktpunkte dieser Datei sind verbindlich. Gestalte neu, aber behalte diese Geometrie exakt.“
5. Ergebnis zurück nach `demo/characters/<id>/character.svg`, `character.json` und `animations.json` bleiben.

Eine Figur je Anfrage, Reihenfolge Lio, Kolben, Hubert.
