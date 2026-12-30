# Farbwelten

Jedes Kapitel hat seine eigene Farbwelt: der Prolog Schwarzviolett mit roter Glut (Nigredo), Kapitel 1 Silber (Albedo), Kapitel 2 Schwefelgelb mit schieferblauen Schatten (Citrinitas), Kapitel 3 Kupferrot mit umbrabraunen Schatten (Rubedo). Sonne, Himmel und Schatten bekommen je Farbwelt eine andere Farbe. Ein Raum, der in mehreren Kapiteln vorkommt, wird trotzdem nur einmal gebacken: Die Engine rechnet sein Licht beim Mischen um.

**Leuchtfarben bleiben immer, wie sie sind.** Leuchtsteine, Kolben, Splitter und ihr Schein haben deshalb keine Rolle.

## `world3d/effekte/farbwelten.json`

Je Spiel eine Datei. Sie nennt die Farbwelten und wann welche gilt. Die Demo hat keine.

```json farbwelten
{ "schemaVersion": 1,
  "palettes": {
    "albedo": { "sonne": ["#c6dcff", 1], "himmel": ["#93b6ee", 1], "nacht": ["#8c9ce8", 1], "schatten": ["#4448c0", 1], "dunst": ["#98b8ec", 1], "lampe": 0.5, "glas": 0.4, "kante": ["#b4c4e4", 0.62] },
    "albedo-winter": { "base": "albedo", "sonne": ["#b8d2ff", 1.05], "himmel": ["#84a8f0", 1.1] } },
  "rules": [
    { "palette": "albedo", "when": { "flag": "kapitel1.begonnen" } },
    { "palette": "albedo-winter", "when": { "flag": "zeit.s1w19" } }] }
```

- **Die letzte erfüllte Regel gilt.** Ohne `when` ist eine Regel immer erfüllt. In einer [Schicht](schicht.md#3d-seite) stehen die Regeln des Grundspiels zuerst, das Kapitel gewinnt also.
- `base` übernimmt die Rollen, die fehlen. Nur eine Stufe tief.
- Farben und Stärken sind größer als 0. Jede Angabe steht als `[Farbe, Stärke]`, `lampe` und `glas` nur als Stärke.

| Rolle | Wofür |
|---|---|
| `sonne` | direkte Sonne, ihre Flecken und Abpraller, warme Lichtkante der Figuren |
| `himmel` | Licht vom Himmel durchs Fenster |
| `nacht` | Mond und Nachthimmel, also auch jede Abendlampe |
| `schatten` | Grundlicht (`look.ambient`, `look.baked.ambient`), dort ohne Angabe, und violette Füllung |
| `dunst` | `look.picture.haze` und `look.shaft`, ohne Angabe |
| `lampe`, `glas` | Feuer und Lampen, Buntglas: nur die Stärke ändert sich, nie die Farbe |
| `kante` (freiwillig) | Saum an den Oberkanten von Räumen und Möbeln. Ohne Angabe `#d98a62` mit Stärke 1 |
| `putz` (freiwillig) | Ton des Materials `putz` in Räumen mit `look.palette`. Ohne Angabe bleibt er, wie er ist |

**`kante` ist eine feste Farbe, kein Faktor.** Sie wird nicht [umgerechnet](#umrechnen), braucht keine `role` und gilt in jedem Raum, auch ohne `look.palette`. Auch Gegenstände im Inventar und das Rezeptbuch tragen ihn. Soll der Saum so hell bleiben wie die Vorgabe, gleich die Stärke aus: Ein helleres Silber braucht weniger als 1. Nenn `kante` in jeder Farbwelt, die nicht warm sein soll, sonst bleibt der Saum dort ohne Meldung orange.

**`putz` tönt die Wand selbst, nicht das Licht.** So wirkt ein Raum aus einem früheren Kapitel frisch gekalkt, ohne neu zu backen, zum Beispiel in Kapitel 2 mit `"putz": ["#d4ffe6", 1.36]`.

- Der Wert wird je Farbkanal und linear mit der Farbe des Putzes malgenommen, wie der Regler `tint`. Er ist also nicht die Farbe, die man am Ende sieht: Der Putz ist rötlich, erst ein grünlicher Ton macht ihn gelblich. `["#ffffff", 1]` lässt ihn, wie er ist, auch gegen die `base`.
- Er gilt für alles aus `putz` in Räumen mit `look.palette`, auch für Böden (Platz, Lehrgang, Pflaster und Mauern der Tore), auch in denen, die in dieser Farbwelt gebacken sind. Andere Materialien bleiben, auch `stein`: Daraus ist zum Beispiel das Bettzeug.
- Räume ohne `look.palette` bekommen keinen Ton, auch wenn sie neben einem getönten zu sehen sind. Türen gehören zwei Räumen und bleiben deshalb immer ungetönt, samt Schwelle.
- Die gebackenen Abpraller kennen den Ton nicht. In Ecken bleibt ein Rest der alten Wandfarbe.
- Im Mittel gibt der Putz höchstens 80 % des Lichts zurück (`palette.plaster-bright`). Neue Stufen entstehen dadurch nicht: Der Ton wird nirgends gerundet gespeichert.

## Im Raum

```json fragment
{ "schemaVersion": 1,
  "look": {
    "palette": "albedo",
    "ambient": { "sky": "#4448c0", "ground": "#34307c", "intensity": 0.7 },
    "environment": { "from": [3, 1.6, 2.5], "intensity": 0.6 },
    "picture": { "exposure": 1, "bloom": 0.4, "godrays": 0.5, "haze": "#98b8ec", "vignette": 0.3, "occlusion": 0.8 } },
  "lights": {
    "fenster": { "type": "sun", "role": "sonne", "position": [0.6, 8, -5], "target": [3, 0, 2], "color": "#c6dcff", "intensity": 17, "shadow": "static", "layer": "tag" },
    "leuchtstein": { "type": "point", "position": [2, 1, 1], "color": "#8dffbd", "intensity": 3, "range": 4, "bake": "full" } } }
```

- `look.palette` sagt, in welcher Farbwelt die Lampen dieses Raums **geschrieben und gebacken** sind. Dort ist der Faktor genau 1. **Fehlt das Feld, wird nichts umgerechnet**, der Raum sieht bis auf den Saum (`kante`) in jedem Kapitel gleich aus, auch sein Putz.
- **Eine Farbwelt, in der Räume gebacken sind, regelst du nicht einfach nach.** Leg vorher ihre alten Werte unter neuem Namen als eigene Vorlage ab und stell `look.palette` dieser Räume darauf um. Sonst rechnet die Engine mit einer Farbe zurück, in der nie gebacken wurde, und die Räume stimmen nicht mehr. **`npm run check -- licht` merkt das nicht.**
- `role` sagt, was die Lampe ist. Ohne Rolle bleibt sie immer, wie sie ist. `role` steht nur an Lampen in `lights.json`.
- `sonne` und `himmel` ändern sich schon in Kapitel 1 mit der Jahreszeit. Dämmriges Licht, das dort zu jeder Zeit gleich bleiben soll, trägt `dunst` oder `nacht`: Beide sind in jeder Jahreszeit von Kapitel 1 gleich. Die Lampen im Professorenzimmer und das Abendlicht im Lehrgang tragen `nacht`. So färbt `citrinitas-abend` sie in Woche 6 von Kapitel 2 orange, ohne die Abendsonne der Halle zu ändern.
- Beide Felder zählen nicht zum [gebackenen Licht](licht.md#gebackenes-licht). Du kannst sie ergänzen, ohne neu zu backen.
- **Eine Schicht, eine Rolle:** Gebackenes Licht einer `layer` geht zusammen in ein Bild und lässt sich nur als Ganzes färben. Alle Lampen einer Schicht haben deshalb dieselbe Rolle, oder keine hat eine. Lampen ohne `layer` bilden zusammen eine Schicht. Lampen mit `figures` oder `"bake": "none"` zählen nicht mit.
- **Keine tönende Bildstimmung:** Stimmungen in einem Raum mit `look.palette` haben kein `tint`, `shadows` und `lights` und keine `saturation` außer 1. Sie färbten auch die Leuchtfarben. Belichtung und Kontrast bleiben erlaubt.

## Wechsel

Die Engine fragt die Regeln einmal je Bild. Gilt eine andere Farbwelt, springen alle geladenen Räume im selben Bild um, ohne Überblendung. Setz Flags aus `rules` deshalb nur, solange das Bild schwarz ist. Lösch ein altes Flag und setz das neue direkt hintereinander, ohne `wait`, `say`, `walkTo`, `playAnimation` oder Dialog dazwischen, sonst gilt für diese Zeit die falsche.

Beginnt ein Kapitel [allein](schicht.md), setzt erst sein Startraum die Flags aus `start` und `since`. Das Licht zählt sie dort schon vorher mit: Der Raum hinter dem Titel steht vom ersten Bild an in der Farbwelt des Kapitels. Am Spielstand ändert das nichts.

## Umrechnen

Licht einer Rolle wird je Farbkanal und linear malgenommen mit

`Farbe jetzt · Stärke jetzt / (Farbe der Raum-Farbwelt · deren Stärke)`

Eigene Abstufungen der Lampen bleiben so erhalten. Kräftige Farben lassen sich schlecht umrechnen: `#ff8a48` enthält kaum Blau, daraus wird kein glattes Silber. Räume für mehrere Farbwelten sind deshalb in **blassen** Farben gebacken, dafür gibt es `vorlage`. Sie steht in keiner Regel.

## Aussicht und Buntglas

Gemaltes lässt sich nicht umrechnen. Unter einem Teil, das der Raum mit `show` schaltet, darf ein [Asset](asset.md#knoten) deshalb mehrere Fassungen haben: Knoten `palette:nigredo` und `palette:albedo`. Gezeigt wird immer genau eine: die der geltenden Farbwelt, fehlt sie, die ihrer `base`, sonst die erste. In JSON steht dazu nichts. Ein Raum, den es nur in einer Farbwelt gibt, malt seine Aussicht gleich passend.

- Im Baukasten heißen sie `kit.palette("nigredo", …)` und stehen direkt in `kit.part(…)`. Der Bericht des Assets nennt sie unter `palettes`, je Teil eine Liste: `{ "part:aussicht-tag": ["albedo", "nigredo"] }`.
- Eine Fassung darf leer sein, zum Beispiel `kit.palette("nigredo")` für den Prolog, wenn das Teil in dieser Farbwelt nie zu sehen ist. Sie steht dann nicht an erster Stelle.
- Wer ein Teil mit Fassungen schaltet, nennt `look.palette`. Ein Raum ohne Farbwelt darf dasselbe Asset benutzen, solange er das Teil nicht schaltet.
- **Hat eine Farbwelt eine `base`, meldet niemand eine fehlende Fassung.** Dann steht dort die der `base`: In Kapitel 3 zeigen Prüfungssaal, Lehrgang, Platz und Tore deshalb noch Silber. Sie kommen dort nicht vor. Wer einen davon betreten lässt, malt vorher seine Fassung `rubedo`.
- Eine Regel ohne `when` muss es geben, sonst steht dort die erste Fassung, solange keine Regel erfüllt ist.

## Regeln

| Regel | Fehlercode |
|---|---|
| Die Datei hat die richtige Form | `room3d.invalid` |
| Jede genannte Farbwelt gibt es: in `look.palette`, `base`, einer Regel und an einem Knoten. Bei Knoten zählen die Farbwelten aller Spiele, denn Assets gehören allen | `palette.unknown` |
| Jedes Flag in den Regeln setzt der Inhalt irgendwo, auch in denen der Bildstimmungen | `room3d.flag-never` (offen) |
| Der Bericht eines Assets nennt jede Fassung unter `palettes` | `room3d.report-invalid` |
| `base` nennt eine Farbwelt ohne eigene `base` | `palette.base-nested` |
| Jede Farbwelt hat alle Rollen außer `kante` und `putz`, selbst oder von ihrer `base` | `palette.role-missing` |
| `putz` macht die Wand nicht heller als 80 %, gemessen am Mittel des Materials | `palette.plaster-bright` |
| Ein Raum mit `role`, oder der ein Teil mit Fassungen schaltet, hat `look.palette` | `palette.home-missing` |
| Gebackene Lampen einer Schicht haben dieselbe Rolle oder alle keine | `palette.layer-mixed` |
| Keine Stimmung in einem Raum mit `look.palette` tönt das Bild, auch keine aus den Regeln für alle Räume | `palette.mood-tint` |
| Fassungen hängen unter einem Teil mit `show`, jede Farbwelt aus den Regeln hat eine, und eine Regel gilt immer. Sonst ist die erste gemalte Fassung zu sehen, auch in der falschen Farbwelt | `palette.node-missing` |
| Kein Farbanteil wächst gegen die gebackene Farbe auf mehr als das 4-Fache | `palette.coarse` (Hinweis) |
