# Figur im Licht des Spiels ansehen

Für Creative: Zieh deine 3D-Figur in den Figurenraum und sieh, wie sie im Licht des Spiels wirkt, ob ihre Bewegungen stimmen und was vor der Übergabe noch fehlt. Dabei ändert sich nichts am Spiel, du kannst alles ausprobieren.

## Einmal einrichten

1. [Node](https://nodejs.org) (LTS, ab Version 22.18), [Git](https://git-scm.com) und [Git LFS](https://git-lfs.com) installieren.
2. Das Projekt klonen, falls du es noch nicht hast.
3. Ein Terminal im Projektordner öffnen und nacheinander ausführen:

   ```
   git lfs install
   git lfs pull
   npm ci
   ```

## Starten

```
npm run figurenraum
```

Beim ersten Mal baut der Befehl die Modelle aller Räume. Das dauert einige Minuten, der Fortschritt steht im Terminal. Danach öffnet sich der Figurenraum im Browser. Ab dem zweiten Mal geht es in Sekunden.

Lass das Terminal offen, solange du den Raum benutzt. Beenden: `Strg + C`. Fehlt etwas, sagt der Befehl, was du tun musst.

Nach einem `git pull` kann er wieder einiges bauen. Meldet er fehlende Pakete, hilft `npm ci`.

## Deine Figur ansehen

1. Leg die vier Dateien der Figur in einen Ordner oder eine ZIP-Datei, benannt wie die `id` im Steckbrief:

   ```
   meine-figur/
     meine-figur.glb     Modell mit Skelett und Bewegungen
     figur.json          Größe, Blick, schwingender Stoff
     materialien.json    Farben und was leuchtet
     steckbrief.json     Name, Leuchtfarbe, Bewegungen
   ```

2. Zieh den Ordner oder die ZIP-Datei in den Browser. Mehrere Figuren auf einmal gehen auch, höchstens 60, jede in ihrem eigenen Ordner.
3. Die Prüfung dauert etwa eine halbe Minute. Dann steht sie im Raum, mit einer Ampel:

| Ampel | Bedeutung |
|---|---|
| grün | Alles passt, du kannst sie übergeben |
| gelb | Geht so, aber sieh dir die Hinweise an |
| rot | So nimmt das Spiel sie nicht. Unter der Ampel steht, was zu ändern ist. Wenn es geht, siehst du die Figur trotzdem |

Drehen, Bewegungen abspielen, Räume wechseln, Größen vergleichen, Bild speichern: Alle Handgriffe stehen in der [Übersicht zum Figurenraum](../../../engine3d/docs/figurenraum.md#für-creative).

Etwas geändert? Exportieren und noch einmal hineinziehen. Auch eine neue Fassung einer Figur, die schon im Spiel ist, kannst du so ansehen. Im Spiel bleibt die alte, bis die Entwicklung deine übernimmt.

Verstehst du eine Meldung nicht, schick sie der Entwicklung mit dem kleinen Code dahinter, zum Beispiel `figure.clip-missing`.

## Mit Claude Code

Öffne Claude Code im Projektordner und sag einfach: „Starte den Figurenraum.“ Fehlt etwas auf deinem Rechner, sag: „Richte alles ein, was der Figurenraum braucht.“ Bei Gelb oder Rot kopier die Meldung hinein und frag: „Was muss ich an meiner Figur ändern?“
