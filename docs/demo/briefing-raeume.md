# Briefing für Claude Design: Räume

> **Abgleich:** Galerie, Werkstatt, Bühne und Maschinenraum sind mit den fertigen `room.json` und `room.svg` abgeglichen. Die Foyer-Vorlage wird nach Fertigstellung des Foyers abgeglichen.

Teil des [Briefings für Claude Design](briefing-uebersicht.md). Diese Datei enthält, was für alle fünf Räume gilt. Die Räume selbst stehen in je einer Datei: [foyer](briefing-raum-foyer.md), [galerie](briefing-raum-galerie.md), [werkstatt](briefing-raum-werkstatt.md), [buehne](briefing-raum-buehne.md), [maschinenraum](briefing-raum-maschinenraum.md). Jede Raumvorlage enthält zusätzlich die Raumdaten aus der `room.json` (Logik, Bedingungen, Animationen). Sie sind für das Team gedacht, nicht für Claude Design. Regeln und Fehlercodes: [Asset-Vertrag: Raum](../architektur/asset-vertrag/raum.md).

## Was die Engine mit der Raum-SVG macht

Das erklärt, warum die Vorgaben so streng sind.

- **Ebenen:** Die Engine zeichnet `layer-background`, dann alle Figuren, Gegenstände und Mittelebenen sortiert nach Basislinie, dann `layer-foreground` (FA-E-02).
- **Basislinie:** Steht der Fuß einer Figur höher im Bild (kleineres y) als die Basislinie einer Mittelebene, verschwindet die Figur hinter ihr. Steht der Fuß tiefer, steht sie davor.
- **Löcher:** Die begehbare Fläche hat Löcher. Dort kann niemand stehen. Im Bild muss an genau dieser Stelle ein Hindernis stehen, sonst läuft die Figur um unsichtbare Dinge herum.
- **Hotspots:** Unsichtbare Formen in der Gruppe `hotspots`. Ein Klick darauf löst die Aktion aus. Liegen zwei übereinander, gewinnt die spätere in der Datei.
- **Raumteile** (FA-E-23): Gruppen mit `data-part`. Die Engine blendet sie je nach Spielzustand ein und aus. Zwei Zustände eines Objekts sind zwei Teile an derselben Stelle.
- **Raumanimationen** (FA-E-24): Die Engine dreht, skaliert, verschiebt oder blendet ein Teil um einen festen Drehpunkt (`origin`). Der Drehpunkt steht im JSON und bleibt. Die Grafik muss sich um ihn herum aufbauen.
- **Aufnehmbare Gegenstände und Figuren** setzt die Engine selbst ein. Sie gehören nicht in die Raum-SVG.

## Block „Raum, gemeinsam“

Dieser Block kommt in jeder Raum-Anfrage nach dem Block des Raums.

```
Technische Vorgaben für jeden Raum (verbindlich):
- Gib genau eine SVG-Datei aus: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">.
  Die viewBox ist exakt diese, Seitenverhältnis 16:9.
- Direkt unter <svg> stehen nur <defs> und die oben genannten obersten Gruppen in der genannten
  Reihenfolge. Keine weitere Gruppe, keine Gruppe ohne id, keine Form direkt unter <svg>.
- Hotspots: Übernimm den Block <g id="hotspots"> von oben Zeichen für Zeichen als letzte Gruppe.
  Hotspots bleiben unsichtbar (fill="transparent"). Was man sieht, gehört in die Ebenen.
  Jedes gezeichnete Objekt liegt genau unter seiner Hotspot-Form.
- Teile: Jedes genannte Teil ist eine Gruppe <g data-part="name"> in der genannten Ebene.
  Genau die genannten Teilnamen: keiner mehr, keiner weniger, keiner doppelt.
  Kein data-part in <g id="hotspots">. Kein data-part als Schmuck an anderen Elementen.
  Ein Teil enthält nur, was mit ihm erscheint oder sich mit ihm bewegt.
  Zwei Zustände eines Objekts liegen als zwei Teile deckungsgleich übereinander.
  Am Teil selbst kein transform-, opacity-, display- oder visibility-Attribut.
  Transparenz gehört an die Formen im Teil. Zeichne jedes Teil im hellsten, vollen Zustand.
- Drehpunkte: Ein Teil, das sich dreht oder skaliert, ist um seinen Drehpunkt gezeichnet:
  Zahnräder genau zentriert, Pendelndes hängt am Drehpunkt, Flammen stehen mit dem Fuß darauf.
- Kein transform-Attribut an Ebenen, Teilen und Gruppen dazwischen. Alle Koordinaten absolut.
  Innerhalb eines Teils darf ein Element ein transform tragen, z. B. ein schief hängender Stempel.
- Boden: Die begehbare Fläche ist freier Boden ohne Gegenstände.
- Löcher: Jedes Loch der Fläche ist ein sichtbares Hindernis, das mit seinem Fuß genau im Loch steht.
- Mittelebenen: Lage und Maße des Objekts wie im Raumblock, sein Fuß steht auf dem Loch.
  Es liegt in der Gruppe seiner Ebene und nirgends sonst.
- Zeichne keine Personen und keine aufnehmbaren Gegenstände in den Raum.
  Gemalte Bilder, Statuen und Büsten sind erlaubt, sie sind Exponate.
- layer-foreground endet mit einer Vignette über das ganze Bild:
  <rect x="0" y="0" width="1920" height="1080" fill="url(#vignette)"/>,
  radialGradient Mitte (960,540), Schwarz, innen 0 %, außen 25 % Deckkraft.
- Schilder: Museumsschild in #4a2c33 mit Kupferrand #c9824a und drei angedeuteten Zeilen als Pfad.
- Mauerwerk und Nieten als Muster in <defs> mit 35 % Deckkraft, nicht als einzelne Formen.
- Leuchtfarben nur an Hotspot-Objekten und Raumteilen. Leuchten nur über radialGradient.
- Verwende keine <style>-, <text>-, <image>-, <script>- oder <foreignObject>-Elemente.
- Setze Farben nur als Attribute (fill, stroke) oder im style-Attribut des Elements.
- Schreibe Text als Pfade, nicht als <text>. Keine eingebetteten oder verlinkten Bilder, keine Schriftarten.
- Keine on*-Attribute. href nur auf eine id in derselben Datei (#name).
- IDs nur aus Kleinbuchstaben, Ziffern und Bindestrich, auch für Verläufe und Muster.
  Jede ID nur einmal.
- Verläufe, Muster und Masken in <defs> sind erlaubt.
```

## Zustände

Welcher Zustand wann zu sehen ist, steht in jeder Raumvorlage in der Teile-Tabelle unter „Raumdaten“, Spalte „Sichtbar“ (beim Foyer noch in der Tabelle „Zustände“). Drei Arten kommen vor:

- **Paar:** Zwei Teile an derselben Stelle, die Engine zeigt genau eines (z. B. `presse-steht` und `presse-laeuft`, `schalter-aus` und `schalter-an`). Beide Teile zeichnen.
- **Ruhend und bewegt:** Ein Paar aus derselben Zeichnung, nur das bewegte Teil hat eine Animation (z. B. `zahnrad-gross-steht` und `zahnrad-gross`). Beide deckungsgleich zeichnen.
- **Nur an:** Ein Teil, das erscheint (z. B. eine leuchtende Lampe). Der Aus-Zustand ist feste Grafik in derselben Ebene darunter, ohne `data-part` (z. B. die dunkle Fassung). Für den Aus-Zustand gibt es keinen eigenen Teilnamen.

Für die Grafik zählt: Alle Zustände eines Objekts passen an dieselbe Stelle.

## Abnahme-Checkliste

Für jeden Raum, zusätzlich zur Checkliste in der Raumvorlage:

- [ ] `node tools/content/validate.mjs demo`: 0 Fehler, auch kein `room.part-unmapped`, `room.part-unknown`, `room.hotspot-missing-in-svg`, `svg.hotspot-unmapped`, `room.unknown-layer`.
- [ ] viewBox `0 0 1920 1080`, oberste Gruppen genau wie in der Vorlage, `hotspots` zuletzt.
- [ ] Hotspot-Block unverändert übernommen.
- [ ] Jede Hotspot-Form liegt über ihrem Objekt, jede Tür unter ihrem Tür-Hotspot. Prüfen: die SVG im Browser öffnen und in den Entwicklertools die Formen in `hotspots` mit der Maus überfahren (eine Hotspot-Anzeige im Spiel, FA-DEV-05, gibt es noch nicht).
- [ ] Jedes Loch der begehbaren Fläche zeigt ein Hindernis. Kein Hindernis steht auf freiem Boden.
- [ ] Figur läuft hinter und vor jeder Mittelebene durch: Die Verdeckung wechselt, wenn ihr Fußpunkt die Basislinie kreuzt.
- [ ] Jedes animierte Teil bewegt sich um seinen Drehpunkt, ohne zu springen oder zu wandern.
- [ ] Beide Zustände jedes Paars passen deckungsgleich an dieselbe Stelle.
- [ ] Keine Personen und keine aufnehmbaren Gegenstände im Bild.
- [ ] Keine verbotenen Elemente, keine `transform`-Attribute an Ebenen und Teilen.
- [ ] Licht kommt aus der genannten Quelle, Leuchtfarben nur an Spielrelevantem.

## So übergibst du das an Claude Design

1. Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil) kopieren.
2. Block des Raums aus seiner Vorlage darunter kopieren.
3. Block „Raum, gemeinsam“ von oben darunter kopieren.
4. Die aktuelle SVG des Raums als Lageplan anhängen. Den Abschnitt „Raumdaten“ nicht mitschicken.
5. Ergebnis unter `demo/rooms/<raum-id>/room.svg` ablegen und den [Rückweg](briefing-uebersicht.md#rückweg) gehen.

Ein Raum je Anfrage. Erst den nächsten Raum beginnen, wenn der Validator 0 Fehler meldet.
