# Spielen und prüfen

Für Creative und alle, die das Spiel ansehen und sagen wollen, was nicht stimmt. Du musst nicht programmieren und kannst nichts kaputt machen.

## Einmal einrichten

Installier Node, Git und Git LFS und hol das Projekt, wie in [Figur im Licht ansehen](../../../docs/creative/guides/figur-im-licht-ansehen.md#einmal-einrichten) beschrieben. Dann im Projektordner:

```
npm ci
cd engine3d
npm run assets
```

Der letzte Befehl baut alle Modelle. Beim ersten Mal dauert das einige Minuten. Nach jedem `git pull` lässt du ihn noch einmal laufen, dann baut er nur Geändertes. Lässt du ihn weg, steht statt eines Modells ein grauer Kasten oder die alte Fassung da.

## Starten

Alle Befehle gelten im Ordner `engine3d`:

| Was | Befehl | Adresse |
|---|---|---|
| Das ganze Spiel: Prolog und Kapitel 1 bis 3 am Stück | `npm run spiel -- gesamt` | `http://127.0.0.1:5301/` |
| nur den Prolog | `npm run spiel -- hauptspiel` | `http://127.0.0.1:5301/` |
| nur ein Kapitel | `npm run spiel -- kapitel1`, `kapitel2` oder `kapitel3` | `http://127.0.0.1:5301/` |
| Demo „Kabinett der Kunststücke“ | `npm run dev` | `http://127.0.0.1:5301/` |
| Figurenraum | `npm run figurenraum` | öffnet sich von selbst |

Öffne die Adresse in Chrome oder Edge. Lass das Terminal offen, solange du spielst. Beenden: `Strg + C`. Läuft schon ein Spiel, meldet das zweite, dass der Port belegt ist. Beende erst das andere.

Das Spiel ist vom Prolog bis zum Ende durchspielbar, an Bild, Ton und Texten wird noch gearbeitet.

- **Am Stück oder einzeln:** `gesamt` geht am Ende eines Kapitels von selbst ins nächste, mit allem, was bis dahin geschah. Ein einzelnes Kapitel beginnt mit einem festen Anfangsstand. Ob eine frühere Entscheidung später wirkt, siehst du deshalb nur in `gesamt`.
- **Graue Kästen mit Schrift** sind Platzhalter für ein Modell. Steht einer da, lass `npm run assets` noch einmal laufen. Bleibt er, melde ihn.

## Maus und Tasten

| Eingabe | Wirkung |
|---|---|
| Linksklick | hingehen, durch eine Tür gehen |
| Rechtsklick | zeigt, was mit einem Ding oder einer Person geht |
| Rechtsklick ins Inventar | ansehen, kombinieren, in die Hand nehmen |
| Klick beim Reden, `Leertaste` | nächster Satz |
| Maustaste oder `Leertaste` 1 s halten | Zwischensequenz oder Eröffnung überspringen |
| Ziehen, `Q` und `E` | Blick drehen |
| Mausrad, `+` und `-` | näher heran und zurück |
| `Tab`, dann `Eingabe` | von Ziel zu Ziel, Menü öffnen |
| `1` bis `9` | Antwort wählen |
| `Esc` | schließen, weglegen. Ist nichts offen: Pause |
| `H` | Hilfe mit allen Tasten |
| `G` | Grafik einstellen |
| `L` | Bilder je Sekunde anzeigen |
| `M` | Ton aus und an |
| `T` | [Hilfen für Tester](#hilfen-für-tester): Szene anspringen, Stand sichern und laden |
| `V` | Zeichnung und 3D vergleichen. Gibt es nur in Spielen mit Zeichnungen, also in der Demo |

**Es ruckelt?** Drück `G` und wähl eine kleinere Auflösung oder Voreinstellung. Schau vorher mit `L`, wie viele Bilder je Sekunde es sind. Ab 30 ist es in Ordnung.

## Aufhören und weiterspielen

Das Spiel sichert von selbst im Speicher deines Browsers, sobald gerade nichts läuft: kein Gespräch, keine Szene, die Figur steht. Unten rechts leuchtet dann kurz eine Linie auf. Bist du nur ein Stück gegangen, sichert das Spiel auch, aber ohne die Linie. Zusätzlich hast du drei eigene Plätze, zum Beispiel vor einer Entscheidung.

| Du willst | So geht es |
|---|---|
| weiterspielen | Seite öffnen, im Titel „Fortsetzen“ klicken. Darunter steht, wo du bist |
| von vorn beginnen | „Neues Spiel“, dann „Neu beginnen“. Tust du darin zum ersten Mal etwas, wird der alte Stand zum „Vorherigen Spiel“ unter „Laden“ |
| Pause machen | `Esc` oder der Knopf mit den zwei Strichen oben rechts. Das Spiel steht, bis du „Weiterspielen“ wählst |
| selbst speichern | Pause, „Speichern“, einen der drei Plätze wählen. Ist er belegt, fragt das Spiel nach. Ist „Speichern“ grau, steht der Grund darunter: Warte ab, bis der Satz, das Gespräch oder die Szene vorbei ist und die Figur steht |
| einen anderen Stand laden | Pause oder Hauptmenü, „Laden“. Bei jedem Stand stehen Kapitel, Ort und Zeit. Das Laden dauert so lange wie ein Spielstart |
| nach einem Fehler festhängen | „Laden“, dann „Vor dem letzten Raumwechsel“ |
| etwas prüfen, ohne deinen Stand anzufassen | die Adresse mit `room`, `flags`, `items` oder `title=0` öffnen, siehe unten. Dort liest und schreibt das Spiel keinen Stand |

**Gut zu wissen:**

- Jedes Spiel hat seinen eigenen Stand, auch wenn alle unter derselben Adresse laufen: `gesamt`, `hauptspiel`, `kapitel1`, `kapitel2`, `kapitel3` und die Demo. Ein Stand aus `kapitel2` taucht in `gesamt` nicht auf.
- Mitten in einer Szene entsteht kein Stand. Hörst du dort auf, siehst du sie beim nächsten Mal noch einmal ganz.
- Dein voriges Spiel hebt das Spiel einmal auf. Ein Versuch unter 5 Minuten verdrängt dabei kein längeres Spiel, auch wenn du dafür nur kurz einen anderen Stand geladen hast. Du findest es unter „Laden“ als „Vorheriges Spiel“. Auch beim Laden eines Platzes wandert dein bisheriges Spiel dorthin.
- Die drei Plätze ändert nur, wer selbst darauf speichert.
- „Laden“ steht im Hauptmenü, sobald es mehr als den automatischen Stand gibt.
- Löschst du die Browserdaten, ist auch der Stand weg. Ein privates Fenster vergisst ihn beim Schließen.
- Hast du in einem anderen Tab weitergespielt, lädt „Fortsetzen“ die Seite einmal neu und nimmt den neueren Stand.
- Spielst du in zwei Tabs zugleich, gilt, was zuletzt gesichert wurde. Den Stand des anderen Tabs hebt das Spiel als voriges Spiel auf. Ist es in beiden Tabs dasselbe Spiel, behält es den Stand mit mehr Spielzeit, auf 5 Minuten genau.

**Nach einem `git pull` passt ein alter Stand manchmal nicht mehr.** Fehlt nur ein Gegenstand, nennt ihn der Titel, und du spielst weiter. Gibt es den Raum nicht mehr, sagt er das und bietet „Neues Spiel“ an. Geht es an einer Stelle nicht weiter, obwohl du alles getan hast, probier sie in einem neuen Spiel, bevor du sie meldest: Vielleicht liegt es am alten Stand.

| Meldung unten rechts | Bedeutung |
|---|---|
| „Dieser Browser lässt kein Speichern zu.“ | Der Browser sperrt den Speicher für die Seite, oft durch eine strenge Einstellung zu Cookies |
| „Der Speicher ist voll, das Spiel sichert gerade nicht.“ | Es bleibt beim letzten Stand. Das Spiel versucht es von selbst wieder |

## Hilfen für Tester

Taste `T` öffnet im Titel und im Spiel ein kleines Fenster. Es gibt sie nur, wenn du das Spiel selbst startest (`npm run spiel` oder `npm run dev`), nicht auf der Webseite. **Die Liste verrät den Verlauf der Geschichte.**

| Du willst | So geht es |
|---|---|
| an eine Szene springen | Eintrag anklicken, z. B. „Semester 1, Woche 2 · Lehrsaal · nach r02-beginn“. Die Seite lädt neu und beginnt dort |
| jemandem die Stelle schicken | Nach dem Sprung steht sie in der Adresse: `?szene=r02-beginn`. Kopier die Adresse |
| deinen Stand aufheben oder verschicken | „Stand sichern“ lädt eine Datei herunter, „Stand kopieren“ legt denselben Text in die Zwischenablage |
| einen Stand aus einer Datei spielen | „Stand laden“ und die Datei wählen |

- **Dein eigener Stand:** Ein Sprung oder eine Datei zählt wie ein neues Spiel. Sobald du dort etwas tust, wandert dein Stand nach „vorher“. Was du an Szenen oder mit Dateien spielst, verdrängt ihn dort nicht, auch nicht nach einem Neuladen. Willst du so einen Versuch selbst behalten, sichere ihn als Datei.
- **Zurück zum eigenen Stand:** Öffne mit `Esc` die Pause oder geh ins Hauptmenü, dann „Laden“ und „Vorheriges Spiel“.
- **Neu laden:** Steht `szene` in der Adresse, beginnt die Seite wieder an dieser Szene. „Neues Spiel“ nimmt den Zusatz heraus. Ohne den Zusatz geht es mit deinem automatischen Stand weiter.
- **Was gesichert wird,** steht über den Knöpfen. In einer Szene, im Gespräch, im Titel und nach dem Ende ist es der letzte automatische Stand.
- **Eine Datei lädt nicht?** Das Fenster nennt den Grund und einen Code wie `stand.other-game` ([Liste](../vertrag/fehlercodes-betrieb.md)). Dein Stand bleibt, wie er ist.
- **Woher die Szenen kommen:** Das Spiel spielt beim Öffnen seinen Lösungsweg im Stillen durch. Das durchgehende Spiel (`npm run spiel -- gesamt`) spielt die Wege aller Kapitel hintereinander, jeder beginnt dort, wo der davor endet. Weitere Wege, etwa zu anderen Entscheidungen, hat nur das Spiel des Kapitels. Ändert sich der Inhalt, ändert sich die Liste mit, und ein alter Link kann an eine andere Stelle führen. Gibt es die Szene nicht mehr, sagt es der Titel, und es geht mit deinem Stand weiter.

## Direkt an eine Stelle springen

Häng Zusätze an die Adresse. Der erste beginnt mit `?`, jeder weitere mit `&`:

`http://127.0.0.1:5301/?room=korridor&flags=tag.abend`

| Zusatz | Wirkung |
|---|---|
| `room=korridor` | beginnt in diesem Raum. Prolog: `vorplatz`, `zimmer`, `korridor`, `pruefungssaal`. Kapitel zum Beispiel: `lehrgang`, `lehrsaal`, `halle`. Demo: `foyer`, `werkstatt`, `galerie`, `buehne`, `maschinenraum` |
| `flags=tag.abend` | so, als wäre das schon geschehen. Mehrere mit Komma |
| `items=box-der-mutter` | mit diesem Gegenstand im Inventar. Mehrere mit Komma |
| `szene=r02-beginn` | beginnt an dieser [Szene](#hilfen-für-tester), mit allem, was bis dahin geschah. Nicht zusammen mit `room`, `flags`, `items` oder `title=0` |
| `title=0` | ohne Titel und Eröffnung |
| `ruhig=1` | „Bewegung verringern“: Schnitte statt Fahrten, eine Blende statt der Türfahrt, Eröffnung in stehenden Bildern |
| `figuren=farbig` | Figuren in den Farben der Vorlage, `dunkel` wie im Spiel |
| `gfx=upscale:native` | schärfstes Bild, braucht eine starke Grafikkarte |
| `ui=0` | ohne Knöpfe und Menüs, für Bilder |

Mit `room` beginnt der Raum in Ruhe: Was sonst beim Betreten geschieht, etwa eine Szene, läuft nicht. Willst du genau das prüfen, spiel von vorn. Welche Flags es gibt, sagt dir die Entwicklung. Alle übrigen Zusätze stehen unter [Spiel](../spiel.md).

## Die fertige Seite ansehen

Online steht nur der Prolog, die Kapitel und `gesamt` gelten noch als vorläufig. `npm run auslieferung:vorschau` baut den Prolog so, wie er später online steht, und startet ihn unter `http://127.0.0.1:5310/PointAndClickAdventure/`. Veröffentlicht wird dabei nichts, das geht nur über [Online stellen](04-online-stellen.md).

- **Was mitgeht:** nur die Spielseite und die Modelle und das Licht, die der Prolog laden kann, zusammen rund 230 MB. Der Befehl nennt die Größe, auch die bis zum Titel. Das Ergebnis liegt in `dist/pages`. Daneben steht `lizenzen.txt` mit den Lizenztexten aller Bibliotheken.
- **Es bricht ab?** Die Meldung nennt jede fehlende Datei und den Befehl, der sie holt.
- **Anderer Pfad:** Umgebungsvariable `BASE_PATH`, z. B. `BASE_PATH=spiel`. Der Entwicklungs-Server und `npm run build` bleiben ohne sie unter `/`.
- **Nur ansehen, nicht neu bauen:** `npm run auslieferung:vorschau -- --ohne-bau`.

## Eine Figur ansehen

Der **Figurenraum** zeigt eine Figur im Licht der echten Räume. Du drehst sie, spielst Bewegungen ab, vergleichst Größen und ziehst eigene Figuren hinein. Schritt für Schritt: [Figur im Licht ansehen](../../../docs/creative/guides/figur-im-licht-ansehen.md). Alle Handgriffe: [Figurenraum](../figurenraum.md#für-creative).

Der Link in seiner Adresszeile merkt sich die ganze Ansicht. Schick ihn mit, wenn du über eine Figur redest.

## Eine brauchbare Rückmeldung

Die Entwicklung muss dieselbe Stelle sehen wie du. Fünf Angaben genügen, ein Spielstand hilft zusätzlich (Taste `T`, „Stand kopieren“):

1. **Wo:** Raum und Adresse aus dem Browser.
2. **Was vorher geschah:** die letzten zwei, drei Klicks.
3. **Was du siehst,** am besten mit Bildschirmfoto. Unter Windows: `Windows + Umschalt + S`.
4. **Was du erwartet hast** und warum.
5. **Wie wichtig:** stört das Spiel, stört die Stimmung, oder Geschmack.

| Hilft nicht | Hilft |
|---|---|
| „Der Korridor sieht komisch aus.“ | „Korridor am Abend: Die Bank links verschwindet im Schwarz. Im Storyboard sieht man sie noch.“ |
| „Vita läuft falsch.“ | „Zimmer: Vita geht vom Bett zur Tür durch die Ecke des Koffers.“ |
| „Mehr Stimmung!“ | „Im Zimmer soll man merken, dass die Sonne gerade untergeht. Mir ist das Licht zu weiß.“ |
| „Die Lampe muss 20 % heller.“ | „Unter der Lampe soll man das Buch lesen können.“ |

Sag, **was man fühlen oder erkennen soll**, nicht welcher Regler falsch steht. Den Regler findet die Entwicklung, das Ziel kennst du.

**Bevor du es meldest:** Lad die Seite neu und versuch es noch einmal. „Fortsetzen“ bringt dich zum letzten Stand zurück, mit `szene` in der Adresse beginnt die Seite dagegen wieder an dieser Szene. Kommt es wieder, ist das eine wichtige Angabe. Bleibt das Bild schwarz oder steht eine Fehlermeldung da, drück `F12`, öffne „Konsole“ und fotografier die roten Zeilen mit.

**Wohin:** Fehler als Issue mit der Vorlage „Bug“. Eine Frage oder ein Eindruck geht auch als Nachricht an die Entwicklung.
