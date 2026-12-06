# Styleguide Figuren: Laufanimation

Teil des [Figuren-Styleguides](README.md).

## 10. Laufanimation und Laufstil

Die Animation ist im Spiel-Template (`scene_template.html`) implementiert und für alle Figuren gleich:

- **Seitlich:** Hüfte schwingt sinusförmig. Das Schwungbein beugt früh das Knie, das Standbein bleibt fast gestreckt. Die Körperhöhe wird **aus der Beinstellung berechnet**, so dass immer ein Fuß den Boden berührt. Die Schrittfrequenz ist an die Laufstrecke gekoppelt, damit die Füße nicht rutschen.
- **Nach vorn und hinten:** Beine heben sich abwechselnd mit Easing. Der Körper ist am höchsten, wenn ein Bein durchschwingt, und pendelt leicht.
- **Tiefe:** Figur wird kleiner, je weiter hinten sie steht. Am Ziel steht sie immer frontal.

### 10.1 Eigener Laufstil (`WALK_STYLE`)

Jede Figur kann ein Objekt mit Parametern mitbringen. Was fehlt, wird mit dem Standard gefüllt (Gang der Alchemistin):

| Parameter | Standard | Bedeutung |
|---|---|---|
| `hip` | 20 | Hüftausschlag in ° (Schrittlänge) |
| `knee` | 44 | maximale Kniebeugung in ° |
| `arm` | 16 | Armschwung in ° |
| `fore` | 16 | Ellbogenbeugung beim Vorschwingen |
| `lean` | 3 | Körperneigung in ° (positiv = nach vorn) |
| `swag` | 0 | rhythmisches Wiegen (Schulterrollen) im Seitengang |
| `lift` | 13 | Beinhub beim Laufen nach vorn/hinten |
| `bob` | 6 | Auf und Ab nach vorn/hinten |
| `sway` | 1,6 | seitliches Pendeln nach vorn/hinten |
| `armOut` | 4 | Armpendeln in der Rückansicht (nur nach außen) |
| `speed` | 330 | Laufgeschwindigkeit |

**Beispiele aus dem Projekt:**

```python
# selbstbewusst (Meister): aufrecht, lange Schritte, Schulterrollen
{'hip': 23, 'knee': 34, 'arm': 24, 'fore': 8, 'lean': -1.5, 'swag': 1.4, 'lift': 11, 'bob': 4, 'sway': 3.4, 'armOut': 6, 'speed': 290}
# gebrechlich (Erzalchemist): kurze Schritte, gebeugt, langsam
{'hip': 12, 'knee': 26, 'arm': 5, 'fore': 4, 'lean': 6, 'swag': 0.6, 'lift': 7, 'bob': 2.5, 'sway': 1.2, 'armOut': 2, 'speed': 190}
# schwer und watschelnd (Schmied)
{'hip': 14, 'knee': 28, 'arm': 12, 'fore': 6, 'lean': 0, 'swag': 2.8, 'lift': 10, 'bob': 6, 'sway': 4.6, 'armOut': 8, 'speed': 235}
```

