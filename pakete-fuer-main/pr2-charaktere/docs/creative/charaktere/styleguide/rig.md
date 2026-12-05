# Styleguide Figuren: Rig

Teil des [Figuren-Styleguides](README.md).

## 3. Rig: Pflicht-IDs und Drehpunkte

Die Laufanimation sucht genau diese IDs. **Namen und Drehpunkte nicht ändern**, sonst bricht die Animation.

### 3.1 Wurzelgruppen

| ID | Ansicht | Sichtbarkeit |
|---|---|---|
| `character` | Front (Stand **und** Laufen nach vorn) | Standard |
| `characterSide` | Seite, Blick nach **rechts** (links wird gespiegelt) | `style="display:none"` |
| `characterBack` | Rücken (Laufen nach hinten) | `style="display:none"` |

### 3.2 Front

| ID | Inhalt | Animation |
|---|---|---|
| `front_leg_l`, `front_leg_r` | Hosenbein / Bein **ohne** Stiefel | wird angehoben (translate y) |
| `boot_l`, `boot_r` | Stiefel, **getrennte** Gruppe | wird mit angehoben |
| `head`, `arm_l`, `arm_r` | frei gestaltbar | statisch |

> Stiefel und Bein werden **beide** angehoben. Steckt der Stiefel **in** der Beingruppe, bewegt er sich doppelt so weit (siehe Fehlerliste).

### 3.3 Seite (Blick nach rechts)

| ID | Drehpunkt | Inhalt |
|---|---|---|
| `side_leg_near`, `side_leg_far` | Hüfte **(205, 352)** | Oberschenkel |
| `side_leg_near_shin`, `side_leg_far_shin` (in der Beingruppe) | Knie **(206, 550)** | Knie-Kreis, Schienbein, Stiefel |
| `side_arm_near`, `side_arm_far` | Schulter **(205, 232)** | Oberarm |
| `side_arm_near_fore`, `side_arm_far_fore` (in der Armgruppe) | Ellbogen **(204, 288)** | Unterarm, Hand, getragene Objekte |

**Zeichenreihenfolge** (hinten nach vorn):
1. Mantel- oder Rockschoß hinten
2. `side_arm_far`
3. `side_leg_far`
4. vorderer Rockteil / Schürze
5. `side_leg_near`
6. Torso
7. Rucksack
8. `side_arm_near`
9. Kopf

Die fernen Glieder bekommen zusätzlich eine `class="shade"`-Überlagerung, damit sie in der Farbversion dunkler wirken.

### 3.4 Rücken

| ID | Drehpunkt | Inhalt |
|---|---|---|
| `back_leg_l`, `back_leg_r` | – | Bein **inklusive** Stiefel und Absatz (eine Gruppe!) |
| `back_arm_l`, `back_arm_r` | (168, 230) bzw. (232, 230) | Arm, leicht **nach außen** gedreht (`rotate(±6–8°)`) |

> Von hinten dürfen die Arme **nie über den Körper** schwingen. Sie hängen mit Abstand zum Torso und pendeln nur nach außen bzw. vor und zurück (Verkürzung).

### 3.5 Weitere Konventionen

- Getragene Objekte (Zange, Stab, Kolben) gehören **in die Unterarm-Gruppe**, damit sie mitschwingen.
- Eigene IDs mit Figuren-Präfix vergeben (z. B. `m_hat`, `e_side_eye`), damit es beim Einbau mehrerer Figuren keine Kollisionen gibt.
- `clipPath`-IDs ebenfalls mit Präfix versehen (`bclip_l`, `mclip_l` …).

