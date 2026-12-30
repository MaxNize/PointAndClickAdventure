# Fehlercodes: Licht, Farbwelten und Effekte

Teil der [Fehlercodes](fehlercodes.md). Dort steht, wie eine Meldung aussieht und was Fehler, offen und Hinweis heißen.

## Prüfung: Licht

Schritte `room3d` und `licht`, Regeln in [licht.md](licht.md).

| Code | Bedeutung |
|---|---|
| `light.look-missing` | Der Raum hat eine `lights.json` oder Lampen, aber kein `look` |
| `light.position-missing` | Lampe ohne Ort |
| `light.shadow-missing` | Der Raum hat ein `look`, aber kein Hauptlicht: In `lights.json` hat keine Lampe `shadow`, oder die erste davon wird getragen |
| `light.file-wrong` | Lampe steht nicht in `lights.json` und ist kein Blitz eines Effekts. Im Spiel bliebe sie aus |
| `light.dim-unknown` | `look.dim` nennt eine Lampe, die es nicht gibt |
| `light.with-unknown`, `light.seat-unknown` | `with` oder `seat` nennt keine passende Lampe |
| `light.carried-unknown` | `carried` nennt keine Übergabe aus `gives` dieses Raums |
| `light.glass-unseated` | `glass` an einer Lampe, die nicht das Hauptlicht ist, oder das Hauptlicht ist kein `spot` |
| `light.glass-unknown` | Den Knoten aus `glass` gibt es in keinem Asset des Raums. Fehlen noch gebaute Assets, ist der Fund offen |
| `light.slots-full` | Mehr Lampen in Echtzeit, als es Plätze gibt |
| `light.shadow-unseated` | Lampe mit `shadow`, die gar nicht in Echtzeit rechnet |
| `light.missing` | Gebackene Lichtdatei fehlt |
| `light.pointer` | Statt der `.bin` liegt nur der Verweis von Git LFS da. Holen mit `git lfs checkout <datei>`. In der CI kein Fehler, sie lädt die Dateien nie |
| `light.stale`, `light.draft` | Gebackenes Licht passt nicht mehr zum Raum, oder es ist nur ein Entwurf |
| `light.large` | Lichtdatei über 10 MB (Hinweis) |

## Prüfung: Farbwelten

Schritt `room3d`, Regeln in [farbwelten.md](farbwelten.md#regeln).

| Code | Bedeutung |
|---|---|
| `palette.unknown` | `look.palette`, `base`, eine Regel oder ein Knoten `palette:` nennt eine Farbwelt, die es nicht gibt |
| `palette.base-nested` | `base` zeigt auf eine Farbwelt, die selbst eine hat |
| `palette.role-missing` | Einer Farbwelt fehlt auch mit `base` eine Rolle außer `kante` und `putz` |
| `palette.plaster-bright` | `putz` einer Farbwelt ist zu hell: Die Wand gäbe mehr als 80 % des Lichts zurück |
| `palette.home-missing` | Lampe mit `role`, oder der Raum schaltet ein Teil mit gemalten Fassungen, aber `look.palette` fehlt |
| `palette.layer-mixed` | Gebackene Lampen einer Schicht haben verschiedene Rollen, oder nur ein Teil hat eine |
| `palette.mood-tint` | Der Raum hat eine Farbwelt und benutzt eine Stimmung, die das ganze Bild tönt |
| `palette.node-missing` | Einem Teil fehlt die gemalte Fassung für eine Farbwelt aus den Regeln, der Raum schaltet das Teil nicht mit `show`, oder keine Regel gilt ohne `when`. Zu sehen ist dann die erste gemalte Fassung |
| `palette.coarse` | Ein Farbanteil wächst gegen die gebackene Farbe auf mehr als das 4-Fache, es drohen Streifen (Hinweis) |

## Prüfung: Effekte

Schritt `room3d`, Regeln in [effekte.md](effekte.md) und [figur-im-schatten.md](figur-im-schatten.md).

| Code | Bedeutung |
|---|---|
| `effects.file-unknown` | Unbekannte Datei in `world3d/effekte/` |
| `room3d.effects-only` | Eintrag gehört nicht in `effekte.json`, oder `covers`, `dissolves`, `shades` oder `snow` steht in einer anderen Datei |
| `mood.unknown` | Stimmung gibt es nicht |
| `change.look-unknown` | Stoff der Verwandlung gibt es nicht |
| `change.node-missing` | Was sich verwandeln soll, gibt es nicht |
| `change.origin-missing` | Startpunkt der Verwandlung gibt es nicht |
| `liquid.node-missing` | Knoten der Flüssigkeit gibt es nicht |
| `liquid.second-missing` | Mischen ohne zweite Farbe |
| `shade.target-missing` | Die Figur aus `shades` steht nicht im Raum |
| `shade.conflict` | Schnee, Auflösen oder ein zweiter Eintrag kann dieselbe Figur zur selben Zeit treffen |
