# Styleguide Figuren: Arbeitsablauf, Checkliste, Prompt

Teil des [Figuren-Styleguides](README.md).

## 11. Arbeitsablauf für einen neuen Charakter

1. **Konzept in drei Sätzen:** Rolle, Persönlichkeit, Körperbau. Bei Vorlagen nur Elemente übernehmen (Hut, Werkzeug, Statur), nie ein fremdes Design kopieren.
2. **Silhouetten-Idee festlegen:** Welche 2–3 Umrissmerkmale machen die Figur unverwechselbar? (Hut, Werkzeug, Körperform, Haare)
3. **Leuchtfarbe wählen**, die noch nicht vergeben ist, und festlegen, was leuchtet.
4. **Modul anlegen** (`<figur>.py`) nach dem Muster von `boy.py`, `mentor.py`, `elder.py` oder `smith.py`:
   - `X_CSS` (Farbe), `X_DARK` (Scherenschnitt), `X_DEFS` (Gradienten)
   - `FRONT`, `SIDE`, `BACK` mit den Pflicht-IDs
   - optional `WALK_STYLE`, `SCALE`/`ROOT`
5. **Rendern und prüfen:** alle drei Ansichten farbig und als Scherenschnitt nebeneinander (Kontrollblatt).
6. **Vorschau bauen:** `python char_page.py <modul> <präfix> "<Name>"` erzeugt `<präfix>_vorschau.html` mit Raum, Laufen und Demo-Runde.
7. **Laufzyklus prüfen:** acht Phasen pro Richtung als Bildstreifen oder GIF.
8. **Checkliste durchgehen** (Abschnitt 12).

---

## 12. Checkliste vor der Abgabe

**Rig und Technik**
- [ ] Alle Pflicht-IDs vorhanden, Drehpunkte unverändert
- [ ] Front: Stiefel in eigener Gruppe, **nicht** im Bein
- [ ] Rücken: Stiefel und Absatz **in** der Beingruppe
- [ ] Getragene Objekte in der Unterarm-Gruppe
- [ ] Alle Glow-Gradienten auch im Scherenschnitt-CSS definiert
- [ ] Keine SVG-Filter, Farben nur über Klassen

**Form und Proportion**
- [ ] Seitenansicht genauso massiv wie die Front (Beine, Arme, Torso)
- [ ] Beine von vorn/hinten gerade, mit Lücke
- [ ] Arme von hinten außerhalb des Körpers
- [ ] Kopfgröße passt zum Charakter

**Haare**
- [ ] Seitenansicht: ganze Kopfseite bedeckt
- [ ] Keine Lücke zwischen Haaren und Hals
- [ ] Bart (falls vorhanden) geht ohne Lücke in die Haare über
- [ ] Rückansicht: Nacken sichtbar (bei kurzen Haaren)
- [ ] Frisur unterscheidet sich von den anderen Figuren

**Scherenschnitt**
- [ ] Figur am Umriss erkennbar (Test: ohne Leuchtfarben anschauen)
- [ ] Figur dunkler als jede Stelle der Szene
- [ ] Eigene Leuchtfarbe, Halos rendern farbig (nicht schwarz)
- [ ] Keine hellen Nahtlinien zwischen Flächen (Kontur in Figurfarbe)
- [ ] Höchstens so viele Tonstufen wie nötig

**Animation**
- [ ] Kein Teil löst sich beim Laufen (Absätze, Gürteltaschen, Stäbe)
- [ ] Standbein berührt immer den Boden, Füße rutschen nicht
- [ ] Laufstil passt zur Persönlichkeit

---

## 13. Bekannte Fehler aus dem Projekt (und Lösung)

| Problem | Ursache | Lösung |
|---|---|---|
| Absatz trennt sich beim Rückwärtslaufen vom Stiefel | Stiefel in der Beingruppe **und** separat angehoben → doppelter Hub | in der Rückansicht nur die ganze Beingruppe anheben |
| Gang wirkt wie Humpeln | Wippen unabhängig von den Beinen; Füße rutschen | Körperhöhe aus der Beinstellung berechnen; Schrittfrequenz an die Strecke koppeln |
| „Stelzen“-Gang | Beine nur aus der Hüfte geschwenkt | Kniegelenk (`*_shin`) und Ellbogen (`*_fore`) einführen |
| Glühen im Scherenschnitt als schwarzer Kreis | Gradient-Klasse fehlt im Dunkel-CSS | `.glowx{fill:url(#glowX)}` in `X_DARK` aufnehmen |
| Helle Haarlinien zwischen schwarzen Flächen | Kantenglättung | Kontur in Figurfarbe: `stroke:#140e10; stroke-width:1.2` |
| Haare nur hinten, Kopfseite nackt | Haarfläche nur hinter dem Kopf gezeichnet | zusätzliche Haarfläche **über** der Haut, die Schläfe und Seite bedeckt |
| Lücke zwischen Nackenhaar und Hals | Haar endet über dem Ohrläppchen | Haarform bis an den Hals verlängern |
| Hals von hinten unsichtbar | Rucksack sitzt zu hoch | Rucksack absenken, Kragen ergänzen |
| Pony unsichtbar unter der Hutkrempe | Hut zu tief | Hut anheben, Ponyspitzen verlängern |
| Profil zu dünn gegenüber der Front | andere Maße im Profil | Bein-/Armbreiten aus der Front übernehmen |
| Arme verschmelzen im Scherenschnitt mit dem Bauch | Arme liegen am Körper an | Arme an der Schulter abspreizen |
| Profil passt nicht zur Referenz | nur die vordere Linie angeglichen; Haarsträhne für Gesichtskante gehalten | Referenz **ausmessen und überlagern** (Abschnitt 14) |
| Gegenstände in der Szene im Dunkeln unsichtbar | zu wenig Kontrast | hellere Gefäße, Etiketten, Randlicht |

---

## 14. Arbeiten mit Referenzbildern

- Bei Korrekturen ist **Einzeichnen** am genauesten: eine rote Linie auf einen Screenshot, die dann Pixel für Pixel übernommen wird.
- Vorgehen bei Vorlagen:
  1. Bild auf die eigene Darstellung registrieren (Skalierung und Versatz über ein gemeinsames Merkmal, z. B. Mütze oder Auge)
  2. Kontur bzw. rote Linie zeilenweise auslesen
  3. in SVG-Koordinaten umrechnen
  4. halbtransparent überlagern und vergleichen
  5. Pixel-Differenzbild erzeugen (rot = fehlt, blau = zu viel)
- **Fremde Figuren und Designs nicht nachbauen.** Bekannte Charaktere oder signierte Artworks dienen nur als Referenz für **Elemente** (Statur, Hut, Werkzeug, Stimmung). Daraus entsteht eine eigene Figur.

---

## 15. Prompt-Vorlage für Claude

```
Erstelle einen neuen Charakter für „Akademie der Alchemie“ nach dem Styleguide
(STYLEGUIDE_Charaktere.md).

Charakter: <Name / Rolle>
Persönlichkeit: <z. B. misstrauisch, hilfsbereit>
Körperbau: <z. B. groß und hager, klein und rund>
Markante Silhouetten-Merkmale: <2–3 Merkmale>
Leuchtfarbe: <noch freie Farbe> – leuchtet an: <z. B. Laterne, Augen>
Silhouetten-Strategie: <A sprechend | B geschichtet>
Laufstil: <z. B. hektisch, schleichend> → WALK_STYLE ableiten
Referenzen (nur als Inspiration): <Bilder/Beschreibung>

Liefere: Modul <figur>.py mit FRONT/SIDE/BACK, X_CSS/X_DARK/X_DEFS, WALK_STYLE;
die 6 SVGs; Vorschauseite über char_page.py; Kontrollblatt und Lauf-GIFs.
Prüfe die Checkliste aus Abschnitt 12, insbesondere durchgängige Haare in der Seitenansicht.
```

---

## 16. Dateiübersicht (Quellcode)

| Datei | Inhalt |
|---|---|
| `gen.py` | Grundformen, Frontkopf der Alchemistin, Farbpaletten (`ANIME_CSS`, `ANIME_DEFS`) |
| `anime2.py` | Körper der Alchemistin (Front) |
| `anime_dark.py` | Scherenschnitt-Basis (`css`) |
| `side.py`, `back.py` | Seiten- und Rückansicht der Alchemistin, abgestimmtes Profil `side_face` |
| `profile.py` | Profil-Generator und Presets für die NPCs |
| `boy.py` | Lehrling, Hilfsfunktion `mir()` (Spiegeln) und `girl_profile()` |
| `mentor.py` | Meister, Hilfsfunktionen `gear()`, `spike()`, `pauldron()` |
| `elder.py` | Erzalchemist, `staff()`, `symbols()` |
| `smith.py` | Schmied, `tongs()`, `hammer_back()`, Skalierung über `ROOT` |
| `scene_template.html` | Spiellogik, Laufanimation, `WALK_STYLE`-Unterstützung |
| `build_scene.py` | Lehrsaal-Szene, setzt die Spieldemo zusammen |
| `char_page.py` | Vorschauseite für eine beliebige Figur |
