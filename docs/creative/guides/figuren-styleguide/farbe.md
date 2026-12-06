# Styleguide Figuren: Farbe, Scherenschnitt, Leuchten

Teil des [Figuren-Styleguides](README.md).

## 7. Farbsystem (Farbversion)

### 7.1 Gemeinsame Klassen

| Klasse | Zweck | Beispielwert |
|---|---|---|
| `skin` | Haut | `#fde4d4` |
| `cel` | harter Cel-Schatten | `#c4685a`, Deckkraft 0,32 |
| `shade` | Schatten-Overlay | Violett-Ton, Deckkraft 0,22 |
| `line` | Falten, Nähte | dunkle Kontur, Deckkraft 0,6 |
| `brass`, `buckle` | Messing, Schnallen | `#e0ad4a` |
| `boot`, `bootdark` | Stiefel | `#432619`, `#2c1810` |
| `vialglass`, `liquid` | Glas, Trank | halbtransparent, Trankfarbe |
| `eyewhite`, `iris`, `pupil`, `hl`, `lash`, `brow2` | Augen | – |

**Konturen:** Alle Hauptflächen haben `stroke:#3b2219; stroke-width:2.2; stroke-linejoin:round`.

### 7.2 Eigene Klassen pro Figur

Jede Figur bekommt ein **Präfix** und eigene Klassen, z. B. Meister `armor`, `mcoat`, `mhat`; Erzalchemist `erobe`, `estole`; Schmied `sapron`, `sbeard`. Das hält die Paletten getrennt.

### 7.3 Steampunk-Palette

Warme Brauntöne (Leder, Holz), Messing und Gold, gedecktes Rot, Nachtblau, Creme. Alles leicht entsättigt, nie neonfarben. Neon gibt es nur bei Leuchtelementen.

---

## 8. Scherenschnitt (Spielstil)

### 8.1 Grundwerte

| Element | Wert |
|---|---|
| Figur (Basis) | `#140e10` |
| Nähte gegen Kantenglättung | gleiche Farbe als Kontur: `stroke:#140e10; stroke-width:1.2` |
| Ausgeblendet | Augenweiß, Iris, Wimpern, Brauen, Mund, Cel, Linien, Schatten |
| Sichtbar | nur Glanzpunkte (`hl`), Gläser, Tränke, Leuchtkerne |

### 8.2 Leuchtfarben (jede Figur eine eigene)

| Figur | Leuchtfarbe(n) | Träger |
|---|---|---|
| Alchemistin | Bernstein `#ffcf6b`, Grün `#7dffb0` | Schutzbrille, Augen, Trank |
| Lehrling | Cyan `#7fe3ff` | Brillengläser, Glasröhre im Rucksack |
| Meister | Gelb `#ffe066`, Violett `#c38bff`, Rosa | Brust-Reaktorkern, Röhren und Rohr zum Handschuh, Brille |
| Erzalchemist | Ember-Orange `#ffb35a` | Stabkern, Brillenränder, Monokel |
| Schmied | Rot `#ff6a3c`, Funken `#ffd27a` | glühender Barren in der Zange, Funken, Brille |

**Neue Figur:** Wähle eine noch freie Farbe, z. B. Eisblau-Weiß, Magenta oder Smaragd. Die Farbe sollte zur Rolle passen.

Jedes Leuchtelement besteht aus drei Teilen:
1. einer Fläche in der Leuchtfarbe
2. einem `radialGradient`-Halo dahinter (Deckkraft 0,85 nach 0)
3. optional einem kleinen weißen Glanzpunkt

> **Der Gradient-Halo muss auch im Scherenschnitt-CSS definiert sein** (`.glowx{fill:url(#glowX)}`). Sonst wird der Halo als **schwarzer Kreis** gerendert.

### 8.3 Ebenen und Details: maßvoll einsetzen

Es gibt zwei Strategien. Wähle pro Figur bewusst eine:

**A) Sprechende Silhouette (Standard, z. B. Schmied):**
- Alles einfarbig `#140e10`, nur die Lichter leuchten.
- Die Figur wird über den Umriss erkannt: abstehende Fäuste, Hammer über der Schulter, Kopftuchzipfel, Bartspitzen.
- Höchstens **eine** helle Fläche als Kontrast für ein wichtiges Merkmal, z. B. Schürze `#261a1d`, damit der schwarze Bart darauf lesbar ist.

**B) Geschichtete Silhouette (sparsam, z. B. Meister, Erzalchemist, Alchemistin):**
- **Transparente Stoffe:** lange Mäntel, Roben und Schleppen mit `opacity:0.8`, so dass Beine und Stiefel durchscheinen.
- **Tonstufen:** z. B. Rüstung `#1f1418`, Glanzplatte `#2a1c21`, Fugen `#140e10`, Bart `#221a1e`.
- **Dezente Ornamente:** Goldkanten oder Symbole mit Deckkraft 0,4–0,5.

> Nicht jede Figur braucht viele Farbunterschiede. **Zu viele Tonstufen verwässern den Scherenschnitt.** Im Zweifel Strategie A und die Form verbessern.

### 8.4 Kontrastregel zur Szene

Alle Tonstufen der Figur müssen **dunkler** sein als die dunkelste Stelle der Szene:

| Szenenebene | Ton |
|---|---|
| Hintergrund | `#4a2c33` |
| Mittelgrund | `#3a242b` |
| Vordergrund / Innenräume | `#2e1c22` |

Die hellste Figuren-Stufe sollte deshalb ≤ `#26191d` sein.

---

## 9. Leuchten, Glas, Effekte

- **Glas:** `vialglass` halbtransparent, Flüssigkeit als eigene Fläche, Korken oben.
- **Rauch und Dampf:** weiße bzw. rosa Fläche mit Deckkraft 0,16–0,28. Das gibt eine zusätzliche Transparenzebene im Scherenschnitt.
- **Funken:** kleine Kreise (r = 1,2–1,8) in Funkenfarbe.
- **Funkeln:** vierzackiger Stern (`sparkle`).

