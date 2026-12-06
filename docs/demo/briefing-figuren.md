# Briefing für Claude Design: Figuren

> **Abgleich offen:** Teilnamen, Drehpunkte und Animationen stammen aus dem Vertrag des Demo-Pakets und dem Gerüst unter `demo/characters/`. Nach der Integration werden sie gegen die fertigen `character.json` und `animations.json` abgeglichen.

Teil des [Briefings für Claude Design](briefing-uebersicht.md). Regeln und Fehlercodes: [Asset-Vertrag: Figur](../architektur/asset-vertrag/figur.md).

Der [Figuren-Styleguide](../creative/guides/figuren-styleguide/README.md) gilt hier nur für Umriss, Silhouette und Leuchtfarbe. Er beschreibt ein anderes Rig (Hüfte 352, Sohle 773) und Farben über CSS-Klassen. Für diese Demo gelten allein die Maße und das Format unten. Die Animationen in `animations.json` rechnen mit genau diesen Drehpunkten.

## Was die Engine mit der Figur macht

- Sie zeigt je nach Blickrichtung genau eine Ansicht. Nach links spiegelt sie `view-side`.
- Sie stellt den Anker auf den Fußpunkt im Raum und skaliert die Figur mit der Tiefe.
- Die Größe kommt aus `height` in `character.json`: Lio 430, Kolben 400, Hubert 550 Raumeinheiten bei Skalierung 1. Alle drei füllen die viewBox gleich. Huberts Wucht entsteht durch Breite und Masse, die Größe macht die Engine.
- Sie dreht und verschiebt die Teile um feste Drehpunkte: stehen `idle`, laufen `walk`, sprechen `talk`, dazu eigene Animationen.

| Figur | eigene Animationen | was sich bewegt |
|---|---|---|
| Lio | `jubeln`, `klatschen` | beide Arme bis 160 Grad nach oben, kleiner Sprung |
| Kolben | `verbeugen`, `zeigen` | Oberkörper neigt sich 20 Grad, rechter Arm zeigt waagerecht nach vorn |
| Hubert | `fegen` | beide Arme schwingen, der Besen fegt mit |

## Block „Figur, gemeinsam“

Dieser Block kommt in jeder Figuren-Anfrage nach dem Block der Figur.

```
Technische Vorgaben Figur (verbindlich):
- Gib genau eine SVG-Datei aus: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 800">.
  Die viewBox ist exakt diese. Die Engine berechnet daraus die Größe.
- Direkt unter <svg> stehen nur <defs> und genau drei Gruppen in dieser Reihenfolge:
  <g id="view-side"> Seitenansicht, Blick nach rechts
  <g id="view-front"> Vorderansicht
  <g id="view-back"> Rückansicht
- Die drei Ansichten stehen deckungsgleich: Mittelachse x 200, Fußsohlen auf y 796 bis 799,
  Kopf- oder Haaroberkante zwischen y 40 und y 110. Alle drei gleich groß und gleich massiv.
- In jeder Ansicht genau diese Teile als <g data-part="name">, jedes genau einmal:
  koerper, kopf, mund, arm-links, arm-rechts, bein-links, bein-rechts, dazu das Zusatzteil der Figur.
  Keine weiteren data-part-Namen.
- Verschachtelung: kopf liegt in koerper, mund liegt in kopf.
  arm-links, arm-rechts, bein-links, bein-rechts liegen direkt in der Ansichtsgruppe, nicht in koerper.
  Das Zusatzteil liegt in arm-links und bewegt sich mit dem Arm.
- Inhalt: koerper ist Rumpf, Hals, Kleidung und Rock- oder Mantelsaum. kopf ist Kopf, Haare, Hut.
  mund ist eine kleine Form am Mund (in side die Kinnlinie), in back unsichtbar in Figurfarbe.
- Zeichenreihenfolge in der Ansichtsgruppe, hinten zuerst:
  view-side:  arm-rechts, bein-rechts, bein-links, koerper, arm-links, Anker
  view-front: bein-links, bein-rechts, koerper, arm-links, arm-rechts, Anker
  view-back:  bein-rechts, bein-links, koerper, arm-rechts, arm-links, Anker
- Links und rechts nach Bildlage: arm-links und bein-links liegen in view-front links im Bild,
  in view-back rechts im Bild und in view-side vorn, dem Betrachter zugewandt.
- Drehpunkte (x,y), exakt einhalten, die Animationen rechnen damit:
  side:  kopf 200,230 koerper 200,530 arm-links 200,270 arm-rechts 210,270 bein-links 190,530 bein-rechts 210,530
  front: kopf 200,230 koerper 200,530 arm-links 124,270 arm-rechts 274,270 bein-links 176,530 bein-rechts 224,530
  back:  kopf 200,230 koerper 200,530 arm-links 274,270 arm-rechts 124,270 bein-links 224,530 bein-rechts 176,530
- Ruhepose: Jeder Arm hängt senkrecht unter seinem Schulterpunkt, jedes Bein senkrecht unter seinem Hüftpunkt.
  Die Arme stehen leicht vom Körper ab, damit sie im Scherenschnitt nicht mit dem Rumpf verschmelzen.
- Überlappung an Gelenken, damit beim Drehen keine Lücke aufgeht:
  Jeder Arm beginnt mit einer runden Schulterkappe um seinen Schulterpunkt, Oberkante etwa y 250.
  Jedes Bein beginnt bei y 515, also 15 über dem Hüftpunkt. Rock, Mantel oder Bauch decken den Ansatz.
  Der Hals gehört zu koerper und reicht von y 256 hinauf bis y 212. Der Kopf überdeckt das obere Halsende.
- Bewegungsumfang: Arme drehen bis 160 Grad nach oben, Beine bis 18 Grad in side,
  Beine heben sich in front und back um 10, koerper neigt sich in side um 20 Grad um 200,530.
  Nichts darf dabei abreißen oder eine Lücke zeigen.
- Anker: in jeder Ansicht als letztes Element genau <circle data-part="anchor" cx="200" cy="799" r="1" fill="none"/>.
- Kein transform-Attribut an den Ansichtsgruppen, an Teilen und an Gruppen dazwischen. Alle Koordinaten absolut.
- Keine <filter>-Elemente. Leuchten nur über radialGradient in <defs>, Deckkraft 85 % nach 0.
- Farben: Figur #140e10. Hintere Gliedmaßen dürfen etwas heller sein, #1d1417.
  Die hellste Stufe der Figur ist höchstens #26191d. Keine Lichtkante, kein Gesicht.
  Leuchtfarbe nur an den genannten Trägern.
- Verwende keine <style>-, <text>-, <image>-, <script>- oder <foreignObject>-Elemente.
- Setze Farben nur als Attribute (fill, stroke) oder im style-Attribut des Elements.
- Keine on*-Attribute. href nur auf eine id in derselben Datei (#name).
- IDs nur aus Kleinbuchstaben, Ziffern und Bindestrich, mit dem Namen der Figur vorn (z. B. lio-glas).
  Jede ID nur einmal.
```

## Lio

Spielfigur. Zusatzteil: keines. Sprechfarbe und Leuchtfarbe `#7fe3ff`. Zielpfad: `demo/characters/lio/character.svg`.

```
Lio, Volontär im Museum. Neugierig, trocken, immer einen halben Schritt zu nah am Exponat.
Schmal und jugendlich, Anime-Proportionen, großer Kopf.
Langer Mantel, der unten leicht ausschwingt, Saum bei etwa y 640. Schmale Hose, flache Schuhe.
Zerzauste Haare mit einer Strähne, die oben absteht wie eine Antenne.
Runde Brille, die Gläser leuchten #7fe3ff. Am Mantel ein Volontärsausweis an einem Band,
ebenfalls schwach leuchtend #7fe3ff. Sonst keine Leuchtfarbe.
Kein Zusatzteil.
Umriss erkennbar an: abstehender Strähne, langem Mantel, Brille im Profil.
Er soll wirken wie jemand, der gleich fragt, ob man das anfassen darf.
```

## Kolben

Kuratorin Kassandra Kolben, führt durch alle fünf Räume. Zusatzteil: `klemmbrett` in `arm-links`. Sprechfarbe und Leuchtfarbe `#ffcf6b`. Zielpfad: `demo/characters/kolben/character.svg`.

```
Kassandra Kolben, Kuratorin. Stolz auf „ihre“ Engine, spricht in Museumsschildern, immer in Eile.
Zierlich und aufrecht, Anime-Proportionen.
Hochsteckfrisur mit einem Dutt, quer durch den Dutt steckt ein Bleistift, der #ffcf6b leuchtet.
Schmale Lesebrille an einer Kette. Bleistiftrock bis zur Wade, Saum bei etwa y 640, schmale Pumps.
Zusatzteil klemmbrett: ein Klemmbrett in der Hand von arm-links, Klemme in #ffcf6b,
in front angedeutete Zeilen in Kupfer #c9824a. Es hängt mit der Hand am Ende des Arms (etwa y 385 bis 510).
Der andere Arm, arm-rechts, ist frei, denn mit ihm zeigt sie auf Dinge.
Umriss erkennbar an: Dutt mit Bleistift, Klemmbrett, schmaler Rocksilhouette.
Sie soll wirken, als hätte sie schon drei Termine verpasst und genösse es.
```

## Hubert

Hausmeister, grantig, sucht seine Ölkanne. Zusatzteil: `besen` in `arm-links`. Sprechfarbe und Leuchtfarbe `#ff6a3c`. Zielpfad: `demo/characters/hubert/character.svg`.

```
Hubert, Hausmeister. Grantig, wortkarg, sucht seit Tagen seine Ölkanne.
Ein Hüne: breite Schultern, Fassbauch, dicke Beine, kleiner Kopf ohne sichtbaren Hals.
Der Bauch steht in side deutlich nach vorn. Schiebermütze, buschiger Schnauzbart im Profil.
Arbeitskittel bis knapp unter die Hüfte, darunter Hose und schwere Stiefel.
Am Gürtel ein Schlüsselbund, der #ff6a3c leuchtet, und eine leere Schlaufe,
in die eigentlich die Ölkanne gehört.
Zusatzteil besen: ein Straßenbesen in der Hand von arm-links. Stiel in Figurfarbe, höchstens #26191d.
Die Borsten berühren den Boden bei y 796 bis 799, die Bindung zwischen Stiel und Borsten leuchtet #ff6a3c.
Umriss erkennbar an: Mütze, Bauch, Besen.
Er soll wirken, als würde er jeden Moment „Das hab ich gerade gewischt“ sagen.
```

## Abnahme-Checkliste

- [ ] `node tools/content/validate.mjs demo`: 0 Fehler, auch kein `character.view-missing`, `character.anchor-missing`, `animation.part-unknown`, `svg.filter-in-character`.
- [ ] viewBox `0 0 400 800`, drei Ansichtsgruppen in der Reihenfolge side, front, back.
- [ ] Jede Ansicht hat alle Teile genau einmal, das Zusatzteil steckt in `arm-links`, Arme und Beine nicht in `koerper`.
- [ ] `view-side` blickt nach rechts, alle drei Ansichten stehen auf demselben Anker (200,799).
- [ ] Gelenke sitzen auf den Drehpunkten: Beim Laufen, Sprechen und in den eigenen Animationen reißt nichts ab.
- [ ] Lio `jubeln`: Arme oben ohne Lücke an der Schulter. Kolben `zeigen`: Arm waagerecht ohne Lücke. Kolben `verbeugen`: Arme bleiben an den Schultern.
- [ ] Hubert `fegen`: Besen schwingt mit dem Arm, die Borsten bleiben in Bodennähe.
- [ ] Die Figur ist in jedem Raum das Dunkelste im Bild und allein am Umriss erkennbar.
- [ ] Leuchtfarbe nur an Brille und Ausweis (Lio), Bleistift und Klemme (Kolben), Schlüsselbund und Besenbindung (Hubert).

## So übergibst du das an Claude Design

1. Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil) kopieren.
2. Block der Figur (Lio, Kolben oder Hubert) darunter kopieren.
3. Block „Figur, gemeinsam“ von oben darunter kopieren. Das Zusatzteil nennt der Block der Figur.
4. Gerüst `demo/characters/<id>/character.svg` als Lageplan anhängen.
5. Ergebnis zurück nach `demo/characters/<id>/character.svg`, `character.json` und `animations.json` bleiben.

Eine Figur je Anfrage, Reihenfolge Lio, Kolben, Hubert. Im Spiel jede Figur laufen, sprechen und ihre eigenen Animationen spielen lassen, bevor die nächste beginnt.
