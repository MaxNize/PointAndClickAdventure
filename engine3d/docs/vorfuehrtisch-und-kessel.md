# Vorführtisch und Kessel im Lehrsaal

Alles, woran im Lehrsaal gearbeitet wird. Verdrahtet in `kapitel1/world3d/lehrsaal/vorfuehrung.json`, die Flüssigkeiten in `effekte.json`.

## Kessel (`assets-src/kessel-dreibein`)

Neben dem Ofen das zweite Licht im Saal: unten Glut und zwei Flammen, oben der blaue Sud.

- **Sud:** Man sieht eine feste Haut (`haut.ts`, `pivot:kesselhaut` und `pivot:kesselschlieren`), 4 mm darunter liegt die Flüssigkeit `pivot:kesselinhalt`. Deren Höhe sagt `fill` (0,95). Ändert sie sich, stimmt `LEVEL` in `pot.ts` nicht mehr, der Test meldet es. Soll der Füllstand im Spiel wechseln, muss die Haut mit.
- **Warum eine Haut:** Als ebener Spiegel wurde der Sud in der Standardkamera weiß, denn die Sonne steht tief hinter dem Kessel, und Leuchtendes nimmt keinen Schatten an. Die Normalen der Haut kippen um 36° von der Sonne weg. Wer Sonne oder Kessel dreht, passt `away` an. Der Test prüft jede Kamera, die den Kessel im Bild hat.
- **Boden:** Innen endet der Guss bei 0,93 m knapp unter dem Sud. Wer den Sud absenkt, braucht das Innere wieder.
- **Blasen:** Jede Runde des Rührens (K1-R03) hat ihre eigenen, in `part:kesseltakt-1` bis `-3`, je Schlag genau eine. Sie hängen an denselben Phasen wie der Klang (`klang-kessel` und `klang-kessel-lang` in `sounds.json`) und platzen, wenn man sie hört. Welche Runde zu sehen ist, schalten die Signale `blasen-takt-1` bis `-3`. Schweigt der Kessel, ruht auch der Sud. Wer am Takt etwas ändert, ändert `at` in `sounds.json`, die `keys` in `vorfuehrung.json` den Text in `raetsel-r03-ruehren` und `slots` samt Text in `content/timings/r03-ruehren.json`. `kapitel1Klang.test.ts` vergleicht Bild und Klang auf 0,05 s, `kesselspiele.test.ts` beide mit den Regeln. Im Zeitspiel gelten eigene Kurven, dann steht die Blase genau auf dem Schlag oben (`keys` in `szenen.json`, [zeitspiel.md](vertrag/zeitspiel.md)).
- **Schild:** `part:schild-nicht` („Nicht anfassen“) und `part:schild-schon` („Heute schon“, solange das Projekt läuft).
- **Licht:** `kesselfeuer` liegt in der Schicht `glut` und atmet mit dem Ofen. `kessel` und `kessel-nacht` sind der Schein des Suds.
- **Für die Minispiele:** `r03-kesselinhalt` trägt Schaum und Stein, Ursprung wie der Kessel. Vor der Vorderseite steht zwischen den Beinen nichts.

## Vorführtisch (`assets-src/vorfuehrtisch`)

Die Platte liegt auf 0,819 m, Gefäße stehen auf 0,82 m. Rechts der Mitte ist ein Feld aus Schiefer für Heißes, dort steht Honors Schale. Auf der Zarge sitzen die sieben Zeichen der Metalle, Gold in der Mitte.

**Nur von vorn gebaut:** Alle Kameras stehen auf der Seite der Klasse. Rückseiten, Unterseiten und die Innenseite des Tuchs fehlen (`visible` aus `kit/hidden.ts`). Eine Kamera hinter dem Tisch braucht sie wieder.

**Brandflecken** (`brand.ts`, Liste `burns` in `top.ts`): Der verkohlte Kern ist aus dem Stoff der Tafel, und seine Normalen kippen zur Klasse. Sonst spiegelt sich die tiefe Sonne auch in schwarzem Holz.

| Raumteil | Knoten | Asset |
|---|---|---|
| `r02-tisch` | `part:r02-schale`, `part:r02-notizen` | Schale mit Blei, Honors Notizen |
| `r02-trueb`, `r02-klumpen`, `r02-zinn` | gleicher Name | in `r02-schale` |
| `r02-spaene` | `part:r02-spaene` | Eisenspäne auf Filterpapier |
| `r03-projekt` | `part:r03-staender`, `part:r03-topf` | Rezept, Topf der zweiten Gruppe |
| `r03-kruemel` | `part:r03-kruemel` | Splitterkrümel unter der Glocke |
| `r03-schaum`, `r03-stein` | gleicher Name | in `r03-kesselinhalt` |
| `leuchtstein-an` | `part:leuchtstein-an` | Druse und Adern im Stein |

## Regal

**Regal in wählbarer Breite:** `kit/rack.ts`. `rack(kit, { w, h, d, seed, levels, doors, ajar, sag, rails })` baut das Möbel: `levels` sind die Oberkanten der Böden, `doors` die Schranktüren darunter, `sag` der Durchhang je Boden. `stock(kit, möbel, [{ level, books, glass, front, to }])` räumt es ein, Bücher in Gruppen, Gläser und Dosen dazwischen. Gläser kosten je rund 1.000 Dreiecke, Bücher 130: Für die Bibliothek also `books` nahe 1. Unleserliche Handschrift auf Zetteln: `scrawl` in `kit/scrawl.ts`. Vorlage: `lehrsaal-regal`.
