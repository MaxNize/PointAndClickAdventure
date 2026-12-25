# Lehrsaal der Alchemie (Demo-Szene)

Spielbare Demo eines Raums mit der Alchemistin (Vita) als Spielfigur. Aus ihr erzeugt der [Export](../../figuren/_export/README.md#raum-lehrsaal-der-alchemie) den Raum `content/rooms/lehrsaal/`.

In 3D gibt es den Lehrsaal als grauen Raum mit der ersten Vorlesung: [`engine3d/kapitel1/`](../../../../engine3d/kapitel1/content/game.json), Start in `engine3d/` mit `npm run spiel -- kapitel1`. Fenster, Tafel, Regal, Kessel, Athanor und Tür kommen von hier, das Rätsel dieser Demo nicht.

## Schnellstart

`index.html` ist komplett eigenständig (alle Grafiken als SVG, CSS und JavaScript in einer Datei). Im Browser öffnen genügt. In VS Code: Rechtsklick auf `index.html`, **Open With…**, **Integrated Browser** (siehe [Figuren](../../figuren/README.md#vorschau-ansehen)).

## Ordner

- `index.html`: das spielbare Ergebnis
- `source/`: Raum, Spiellogik und Zusammenbau
- Die Figur kommt aus [figuren/vita/](../../figuren/vita/vita.md): SVGs in `svg/`, Generatoren in `source/`

## Neu bauen (nach Änderungen an den Skripten)

Voraussetzung: Python 3. Im Ordner `source/`:

```
python build_scene.py
```

`build_scene.py` lädt die Figurenmodule aus `figuren/vita/source/`. Das erzeugt `alchemieschule_demo.html` neu (umbenennen bzw. nach `../index.html` kopieren).

| Datei | Ort | Inhalt |
|---|---|---|
| `gen.py` | `figuren/vita/source/` | Grundformen, Frontkopf, Farbpaletten (CSS) |
| `anime2.py` | `figuren/vita/source/` | Körper der Frontansicht |
| `anime_dark.py` | `figuren/vita/source/` | Scherenschnitt-Stil der Figur |
| `side.py` | `figuren/vita/source/` | Seitenansicht (Laufen links/rechts) |
| `back.py` | `figuren/vita/source/` | Rückansicht (Laufen nach hinten) |
| `scene_template.html` | `source/` | Spiellogik (JavaScript), Oberfläche, Platzhalter |
| `build_scene.py` | `source/` | Raum (SVG), Raum-Stile, setzt alles zusammen |

## Spieldaten anpassen (in `scene_template.html`, Abschnitt `/* Daten */`)

- `ITEMS`: Gegenstände (Name, Farbe, Beschreibung)
- `RECIPES`: Alchemie-Rezepte `[Zutat A, Zutat B, Ergebnis]`
- `HS`: klickbare Bereiche `[id, Name, x, y, Breite, Höhe, Laufziel x, Laufziel y]`
- `OBJECTIVES`, `HINTS`: Aufgaben und Tipps der Eule
