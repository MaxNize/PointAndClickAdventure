# Charaktere

Die Figuren des Spiels als Quellen: Generator-Skripte, SVGs in drei Ansichten und zwei Stilen, Laufanimationen und eine HTML-Vorschau pro Figur. Welche Rolle eine Figur in der Story hat, steht im [Kanon](../kanon/figuren/README.md). Die Namen hier sind Asset-Namen und teilweise veraltet.

- **Stil:** [Figuren-Styleguide](styleguide/README.md), für das ganze Spiel der [Artstyle](../artstyle.md)
- **In die Engine:** [Export](export/README.md) erzeugt aus den Scherenschnitt-SVGs `content/characters/<figur>/` und den Lehrsaal in `content/rooms/lehrsaal/`

## Aufbau

Jede Figur hat denselben Aufbau:

```
<figur>/
  source/                 Generator-Skripte (Python 3)
  svg/                    <figur>_<front|seite|rueck>_<farbe|scherenschnitt>.svg
  animation/              Lauf-GIFs je Richtung, farbig und dunkel
  <figur>_vorschau.html   alle Ansichten und Animationen auf einer Seite
```

Ausnahmen:

- **alchemistin/** ist zugleich die Demo-Szene „Lehrsaal“: `index.html` ist die spielbare Demo, `svg/` hat nur die drei farbigen Ansichten. Details im [README der Alchemistin](alchemistin/README.md).
- **npcs/** enthält zehn Figuren aus einem gemeinsamen Generator und ihre Sätze in `npc_dialoge.json`.
- **professor/** hat zusätzlich `dialoge.json`.

Die Generatoren schreiben in den aktuellen Ordner. Aufruf deshalb im Ordner `source/` und die Ergebnisse danach nach `svg/` bzw. eine Ebene höher verschieben.

## Vorschau ansehen

Alle Grafiken sind in die HTML-Dateien eingebettet. Du brauchst keinen Server und keine Erweiterung.

1. Öffne im Explorer links die Vorschau-Datei der Figur (Liste unten).
2. Rechtsklick auf die Datei, **Open With…** (bzw. **Öffnen mit…**), **Integrated Browser**.

Die Seite öffnet sich als Tab in VS Code. Zieh den Tab neben den Code, dann siehst du Quelle und Ergebnis gleichzeitig. Fehlt „Integrated Browser“: VS Code aktualisieren oder Rechtsklick, **Reveal in File Explorer** und dort doppelklicken.

| Figur | Vorschau |
|---|---|
| Alchemistin (Demo-Szene Lehrsaal) | [index.html](alchemistin/index.html) |
| Lehrling | [lehrling_vorschau.html](lehrling/lehrling_vorschau.html) |
| Meister | [meister_vorschau.html](meister/meister_vorschau.html) |
| Erzalchemist | [erzalchemist_vorschau.html](erzalchemist/erzalchemist_vorschau.html) |
| Schmied | [schmied_vorschau.html](schmied/schmied_vorschau.html) |
| Professor | [professor_vorschau.html](professor/professor_vorschau.html) |
| NPCs (alle zehn) | [npc_vorschau.html](npcs/npc_vorschau.html) |

Die Dateien `scene_template.html` in den `source/`-Ordnern sind Vorlagen für die Generator-Skripte und keine Vorschauen.

## Bekannte Lücken

- **Lehrling:** `source/boy_page.py` liest `scene_template.html`, die Datei fehlt in `lehrling/source/`. Vor dem nächsten Neubau die Vorlage von Meister oder Erzalchemist kopieren.
- **Meister:** In `source/mentor.py`, Zeile 208, fehlt ein `f` vor dem String (siehe [Export](export/README.md#gefunden-beim-export)).
- **Namen:** Professor („Odilo Gernegroß“) und NPCs tragen alte Namen. Neue Namen folgen dem Gebetsnamen-Schema im Kanon.
