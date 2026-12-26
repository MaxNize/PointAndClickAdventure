# Figurenraum

Hier siehst du eine Figur so, wie sie im Spiel aussieht: im Licht der echten Räume, mit ihren Bewegungen, drehbar mit der Maus. Der Raum ist zum Ansehen da, er ändert keine Datei. Verliert der Browser die Grafikkarte, legt sich dasselbe Fenster mit „Neu laden“ über die Seite wie im Spiel.

## Für Creative

Creative startet ihn mit `npm run figurenraum`, Schritt für Schritt erklärt in [Eine Figur im Licht des Spiels ansehen](../../docs/creative/guides/figur-im-licht-ansehen.md). Läuft schon ein Entwicklungsserver (`npm run dev` in `engine3d/`), genügt die Seite `/figuren.html`, etwa `http://127.0.0.1:5301/figuren.html`. Der erste Aufruf eines Raums dauert einige Sekunden.

| Du willst | So geht es |
|---|---|
| eine andere Figur | oben rechts in der Liste wählen |
| ein ganz scharfes Bild | Pause drücken: Im Stillstand rechnet die Seite in voller Schärfe |
| deine eigene Figur | Ordner oder ZIP auf die Seite ziehen, oder „Ordner wählen“ und „ZIP wählen“ |
| Normal und Fein vergleichen | die beiden Knöpfe unter dem Namen. Nur das Modell wechselt, Kamera, Licht und Bewegung bleiben stehen. Auf den Knöpfen steht, wie viele Dreiecke die Fassung hat und wie viele es höchstens sein dürfen. Gibt es keine feine Fassung, ist „Fein“ grau |
| die Figur drehen | im Bild ziehen. Sie dreht sich im Licht, die Kamera bleibt vor ihr. Nach oben und unten ziehen kippt den Blick |
| näher heran | Mausrad, oder „Gesicht“ |
| um sie herumgehen | „Kamera kreist“ einschalten: Ziehen bewegt jetzt die Kamera, das Licht auf der Figur bleibt |
| eine Bewegung ansehen | auf ihren Namen klicken. Pause, einzelne Bilder (−1, +1), Zeitleiste und Tempo stehen darunter |
| prüfen, ob Füße rutschen | „Gehen“ anklicken: Unter der Figur läuft ein Band mit goldenen Strichen. Ein aufgesetzter Fuß muss auf seinem Strich stehen bleiben |
| sie wirklich laufen sehen | „Durch den Raum laufen“, dann auf den Boden klicken |
| anderes Licht | Studio (neutral) oder ein Raum des Spiels |
| sehen, wie Vita sie wahrnimmt | Fremd, Angesprochen, Bekannt. „Farbig“ zeigt die Farben der Vorlage |
| die Größe vergleichen | zweite Figur wählen, dazu „Messlatte und Größen zeigen“ |
| etwas zeigen oder besprechen | „Bild speichern“, oder den Link aus der Adresszeile kopieren: Er öffnet genau diese Ansicht |

Der Link gilt für alle, bei denen der Entwicklungsserver läuft. Eine eigene Figur steckt nicht im Link, sie liegt nur auf deinem Rechner.

Nicht im Figurenraum: Klang, Dialoge und die grauen Räume des Prologs.

## Technik

Code: `src/figurenraum/`. Die Seite steht nicht in den Eingängen von `vite.config.ts`, deshalb fehlt sie im Build (FA-DEV-06).

| Datei | Aufgabe |
|---|---|
| `address.ts` | alles, was man einstellen kann, und seine Form in der Adresse |
| `clock.ts`, `walker.ts`, `camera.ts`, `roster.ts` | Zeit, Laufen, Kamera, Auswahl. Ohne Browser, Tests in `figurenraum.test.ts` |
| `show.ts` | eine Vorstellung: Ort, Figuren, Kamera, Bildschleife. Ein anderer Raum oder eine Lieferung beginnt eine neue mit eigenem Renderer |
| `roomPlace.ts`, `onlyRoom.ts` | ein Raum des Spiels, `studioPlace.ts` das neutrale Studio |
| `body.ts`, `hero.ts` | eine Figur und was die gewählte gerade tut |
| `lieferung*.ts` | eigene Figuren: schicken, Ampel, Sätze zu den Meldungen. Die Prüfung läuft in `tools/figurenraum/`, siehe [figuren-import.md](figuren-import.md) |

**Dasselbe Licht wie im Spiel.** `roomPlace.ts` baut den Raum aus den Bausteinen von `app/startGame.ts` in derselben Reihenfolge: Bühne, Figuren, Bildkette, dann die Pakete `effects`, `light` und `mood`. Die Pakete startet er wie das Spiel mit `runFeatures`, denn Lampen, gebackenes Licht und Effekte entstehen erst, wenn sie den Raum gemeldet bekommen. Es fehlen Regie, Klang und Physik. `onlyRoom.ts` kürzt das Spiel auf einen Raum. Nachbarräume behalten nur ihre Lage und die gemeinsamen Türen, damit auch diese ihr Licht aus der Wand nehmen. Ändert sich der Ablauf in `startGame.ts`, gehört die Änderung auch hierher.

**Alle Figuren stehen von Anfang an in der Szene**, unsichtbar bis auf die gewählten. Das Licht richtet sich beim Start auf alle Figuren ein, eine später hinzugefügte bekäme keines. Deshalb beginnt mit einer Lieferung eine neue Vorstellung.

**Zwei Fassungen, eine Bewegung.** Hat eine Figur eine [feine Fassung](vertrag/figur.md#normale-und-feine-fassung), stehen beide von Anfang an in der Szene, unter ihrem Schlüssel und `<schlüssel>#fein` (`versionsOf`). `hero.ts` bewegt immer beide, zu sehen ist eine. Umschalten macht deshalb nur sichtbar, was schon richtig dasteht: kein Laden, kein Sprung in Haltung, Haar oder Stoff. An einer angehaltenen Stelle rechnet die unsichtbare erst beim Umschalten. Die Figur daneben steht immer in der normalen Fassung da. Die Dreiecke zählt die Seite an der geladenen GLB (`trianglesIn`), die Grenzen kommen aus `assets-src/kit/figur/limits.ts`.

**Zwei Antriebe je Figur.** Einzelne Bewegungen spielt ein `characterRig`, dessen Stelle sich anspringen lässt (die Figur läuft jedes Mal 1,2 s vor, bis der Stoff ruhig hängt). Beim Laufen führt sie `rigFigure.ts` wie im Spiel, samt Wegsuche des Kerns und stehenden Füßen. Dort gleicht das Spiel kleine Fehler des Gangs aus. Das Laufband zeigt sie ungeschönt, denn es zieht mit `stride` aus der GLB.

**Bildschärfe:** höchstens 1080p, nativ gerechnet, Kanten mit FSR geglättet. Das Spiel selbst rechnet hoch, hier sollen dessen Artefakte beim Beurteilen nicht stören. Zum Vergleich: `gfx=output:1440p,upscale:balanced`. Schafft die Grafikkarte dabei keine 25 Bilder je Sekunde, spart die Seite, solange sich etwas bewegt (`sharpness.ts`). In der Pause und beim gespeicherten Bild ist es wieder nativ. Wer `upscale` in die Adresse schreibt, bekommt immer genau das.

**Schalter der Adresse:** `figur`, `datei`, `modell` (`normal`, `fein`), `raum`, `platz` (x,y im Grundriss), `bewegung`, `zeit`, `tempo`, `schleife`, `drehung`, `hoehe`, `kreis`, `naehe`, `kamera`, `drehteller`, `aussehen`, `neben`, `messlatte`, `laufen`. Dazu gelten `gfx` und `stimmung` wie im Spiel.

## Bilder ohne Klicken

`npm run figurenbilder -- <figur>` öffnet den Figurenraum ohne Fenster und speichert feste Ansichten in mehreren Räumen, je Bild 1080p in voller Schärfe. Gedacht für Prüfungen und für Claude Code. Beispiele:

```bash
npm run figurenbilder -- vita                                        # alle Ansichten in Studio, Foyer und Werkstatt
npm run figurenbilder -- vita --raum foyer --ansicht nah,haar
npm run figurenbilder -- vita --raum studio --ansicht links --bewegung walk --zeiten 0,0.2,0.4,0.6
```

Die Bilder liegen in `test-results/shots/figuren/`, mit `--out` woanders. Das Aussehen (`--aussehen`) steht von Anfang an fest, die Bilder zeigen nie den Wandel dazwischen. Bei „paar“ stehen auch die zweite Figur und die Kamera still. Gleiche Angaben überschreiben ein Bild. Für einen Vergleich vorher und nachher je einen eigenen Ordner oder `--name` nehmen.

## Prüfen

```bash
node --import ./tools/lib/alias.mjs --test src/figurenraum/figurenraum.test.ts
npm run e2e:figurenraum                       # braucht eine Grafikkarte
npm run e2e:figurenraum -- --bilder <ordner>  # dazu ein Bildpaar Spiel und Figurenraum
```

Der Browsertest zeigt jede Figur und jeden Raum, spielt jede Bewegung von Vita, schaltet zwischen ihren Fassungen um, lässt sie laufen und speichert ein Bild. Er ist rot bei jedem Fehler der Konsole. Das Licht prüft er an Kolben in der Werkstatt: gleicher Platz und gleiche Kamera in Spiel und Figurenraum, die mittlere Farbe auf der Figur darf höchstens 6 von 255 abweichen.
