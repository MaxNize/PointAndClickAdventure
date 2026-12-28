# Licht am Vorplatz

Eröffnung und Abschied stehen in der Farbwelt des Prologs: Der Himmel ist schwarzviolett, über dem Horizont liegt tiefrote Glut. Der Vorplatz ist nicht gebacken und kommt nur im Prolog vor. Er hat deshalb kein `look.palette`, sondern feste Werte in `src/hauptspiel/forecourt/tones.ts`. Ablauf und Kulisse: [Eröffnung](eroeffnung.md).

| In `tones.ts` | Wofür |
|---|---|
| `HEAVEN` | vier Töne des Himmels, wie hoch die Glut reicht (`bands`), Sonne, Wolkenränder, das Violett unter dem Zitat |
| `LAMPS`, `GROUND` | Lampen für das Gefährt und die Gegenstände |
| `FIGURE`, `BOUNCE` | Saum und Grundlicht der Figuren, Rückwurf auf Hände und Box |
| `ON` | was Himmel, Sonne und Boden auf Erde, Gras, Laub, Mauer, Holz, Eisen und Incendium tun |
| `AFAR` | Höhenzüge, hintere Reihen der Akademie, Rauch |

- **Der Dunst rechnet mit den Tönen des Himmels** und folgt ihnen von selbst. Höhenzüge und hintere Reihen tragen ihre Abendluft in der eigenen Farbe (`AFAR`), sie ziehst du nach.
- **Tiefrot bleibt nur, was dunkel genug ist.** Ein heller roter Himmel wird lachsrosa. Wirkt er zu blass, senk die Helligkeit von `amber` und `gold`, nicht nur den Farbton. Auch die Scheibe ist deshalb viel dunkler als eine echte Sonne.
- **Schatten sind violett, nie braun.** Jedes `sky` in `ON` hat mehr Blau als Rot. Wolken sind dunkelviolett, nicht schwarz: Schwarz über Orange wird an weichen Rändern braun.
- **Umrisse heben sich vom Horizont ab.** Gehen Gefährt, Akademie oder Figuren im Himmel unter, heb Saum oder Horizont an, nicht die Belichtung.
- **Unter dem Zitat** zählt nur, wie hell der Himmel ist (`weigh`), der Ton kommt von `veil`. Wird der Himmel dunkler, zieht `weigh` nach, sonst verschwindet das Violett.
- **Nicht umgefärbt** ist alles, was selbst leuchtet: Risse des Incendiums, Wachfeuer, Fenster, Laternen, Augen, Kolben und Box.
- **Der Gang hinter der Zimmertür** (`farewell/hallway.ts`) ist gemalt und folgt dem [Korridor](licht-korridor.md): violette Wände, die Kerzen sind kleine Inseln. Ändert sich der Korridor, zieh ihn nach.
