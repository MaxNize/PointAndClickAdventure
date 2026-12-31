# Bilder und Messungen

Werkzeuge, um Bilder zu prüfen und die Leistung zu messen.

## Probeszene

`npm run dev`, dann `http://127.0.0.1:5301/probe.html`: Lastszene in den Maßen der Werkstatt mit 450k Dreiecken und 250 Zeichenaufrufen, in der echten Bildkette (`src/render`). Schalter in der Adresse, alle in `src/probe/options.ts`:

| Schalter | Werte |
|---|---|
| `quality` | `niedrig`, `mittel`, `hoch` (Vorgabe), `ultra` |
| `backend` | `webgpu` (Vorgabe), `webgl` |
| `off` | `ao`, `godrays`, `bloom`, `taa`, `shadow`, `spotshadow`, `grid`, `lightsnode`, `materials`, mit Komma getrennt |
| `lib=1` | Materialien aus `src/materials` statt der Stellvertreter |
| `dof=1`, `bundle=1` | Tiefenschärfe, unbewegte Teile in einer `BundleGroup` |
| `width`, `height`, `triangles`, `calls` | Ausgabegröße (Vorgabe 2560 × 1440) und Last |

Eine 3D-Seite meldet sich über `exposePage` aus `src/render/pageHook.ts` bei den Werkzeugen an.

## Bildschirmfotos

```
npm run shot -- --scene probe --view standard,figur --out test-results/shots/runde --name runde1
npm run shot -- --scene probe --view all --query "quality=ultra"
npm run shot -- --scene probe --view figur --time 1.4 --play 40
```

- Startet seinen eigenen Server auf freiem Port und Chromium ohne Fenster. `npm run dev` muss nicht laufen, mehrere Aufrufe zugleich stören sich nicht. Ein Aufruf dauert etwa 15 Sekunden, mit `backend=webgl` etwa 30.
- Wartet, bis die Seite bereit ist, hält die Zeit an (`--time`, Vorgabe 2 s) und zeichnet 48 Bilder, damit die Kantenglättung steht. `--play` zeigt dagegen ein Bild mitten in der Bewegung.
- **Exit-Code 1** und `FEHLER …` bei Konsolenfehlern, Shader- und GPU-Fehlern, fehlenden Dateien, Softwaregrafik, unbekannter Ansicht oder einfarbigem Bild. Solche Bilder nicht verwenden.
- `--scene` kennt `probe`, `viewer`, `game` oder einen Pfad. Voraussetzung ist, dass die Seite `exposePage` aufruft. Alle Optionen: `npm run shot -- --help`.
- Beim ersten Mal auf einem Rechner: `npx playwright install chromium`.

## Vergleichsbilder

**Filme Bild für Bild:** `window.__spiel.game.step(1 / 60)` rechnet und zeichnet genau ein Bild, auch mehrmals zwischen zwei Bildern des Browsers. Jeder Schritt zählt die Bildnummer von three selbst weiter (`src/render/ownPicture.ts`). Fehlte das, zeigten mehrere Schritte dasselbe Bild, bewegtes Licht rückte in Stufen, und nach dem Aufwärmen fehlten für ein Bild Figuren und deren Schatten.

`npm run vergleich -- --stand vorher` macht von allen fünf Räumen dieselben Bilder: Ansicht, Flags und Zeit stehen in `tools/shots/vergleich.json`. Nach der Änderung `--stand nachher`, dann `--blatt vorher,nachher`, das legt beide mit Schrift nebeneinander (`blatt-<name>.png`). `--only werkstatt` nimmt nur einen Raum, `--query` hängt etwas an die Adresse. `vorher` zeigt mit `licht=alt` das alte Licht im heutigen Code. Beide Stände haben die volle Innenauflösung (`gfx=upscale:native`), im Spiel gilt die der Stufe. Ziel ist `test-results/shots/vergleich`, `--out` nimmt einen anderen Ordner.

## Leistung messen

`npm run bench` misst alle Stufen auf WebGPU und WebGL2 bei 2560 × 1440 (`--size 1920x1080` ändert das), `--set schalter` nimmt in Hoch je einen Teil heraus, `--case "Name=quality=hoch&off=ao;Zweiter=…"` misst eigene Fälle. `--mode vsync` misst im Takt des Bildschirms statt ausgelastet. Die Zahlen schwanken je nach Wärme und Last des Rechners um bis zu 30 %, deshalb immer mehrere Läufe und eine Vergleichszeile in derselben Messung. Während der Messung nichts anderes auf der Grafik rechnen lassen.

**Was kosten die Muster?** `npm run bench -- --scene game --case "alles=room=werkstatt;ohne=room=werkstatt&muster=aus"`. Die Namen stehen in `src/materials/names.ts`, ein falscher ist ein Fehler. Glas und Leuchtendes behalten bei `aus` ihr Rezept, nur ohne Rauschen.

**Wie viele Dreiecke liegen im Bild?** `npm run check -- szenengrenze` zählt beide Spiele, `node --import ./tools/lib/alias.mjs tools/check/sceneTour.mjs hauptspiel zimmer` nur einen Raum und gibt jeden Blick mit seinen Posten als JSON aus (`eroeffnung` zählt die Eröffnung). Was zählt, steht im [Vertrag](vertrag/leistung.md#dreiecke-im-blickfeld).

**Wofür braucht der Prozessor seine Zeit?** `node tools/bench/cpu.mjs --room werkstatt --seconds 10` nimmt ein Profil des laufenden Spiels auf und nennt Zeit je Bild und Anteil der Funktionen. Der Grafikprozess des Browsers steckt nicht darin, dafür den Bildabstand bei kleiner Auflösung messen: `gfx=upscale:performance`.
