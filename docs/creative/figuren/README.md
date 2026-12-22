# Figuren

Ein Ordner pro Figur, egal ob bestätigt oder Vorschlag. Darin liegen die Beschreibung `<figur>.md` und die Assets der Figur, sofern es welche gibt. Hier arbeitet ihr an den Figuren weiter. Übersicht und Beziehungen: [uebersicht.md](uebersicht.md).

- **Stil:** [Figuren-Styleguide](../guides/figuren-styleguide/README.md), für das ganze Spiel der [Artstyle](../guides/artstyle.md)
- **In die Engine:** [Export](_export/README.md) erzeugt aus den Scherenschnitt-SVGs `content/characters/<figur>/` und aus der Szene [Lehrsaal](../szenen/lehrsaal/README.md) den Raum `content/rooms/lehrsaal/`

## So ist jede Beschreibung aufgebaut

Neue Figur: Ordner `<figur>/` anlegen (Kleinbuchstaben, Bindestriche; Gebetsname und dahinter die Rolle, sobald er feststeht, sonst nur die Rolle, siehe [uebersicht.md](uebersicht.md)), [_vorlage.md](_vorlage.md) als `<figur>/<figur>.md` hineinkopieren und ausfüllen. Oder den Skill `figur` aufrufen: Er fragt, an welcher Figur ihr weiterarbeiten wollt oder ob eine neue entsteht. Neue Charakterkonzepte werden immer so als Figur mit Status *Vorschlag* angelegt.

1. **Status:** bestätigt, Vorschlag oder Asset.
2. **Kurzprofil:** Rolle, Kapitel, ein Satz zur Figur. Die Rolle in der Handlung legt der Skill `story` fest.
3. **Was feststeht:** mit Herkunft (Fabian, Benedict, Weltlore …).
4. **Charakter:** Vibe, Werte, Funktion, Quirk (Felder aus den Charakterkonzepten).
5. **Beziehungen:** + mag, − mag nicht.
6. **Was die Figur weiß.**
7. **Sprechproben:** typische Sätze, mit Namen dessen, der sie geschrieben hat.
8. **Darstellung:** Asset, Leuchtfarbe, Laufstil, Gebetsname.
9. **Offen:** offene Fragen zu dieser Figur, je mit Antwortfeld. Fragen, die über die Figur hinausgehen, stehen in [offene-punkte.md](../meta/offene-punkte.md).
10. **Ideen (KI)**.

Felder mit *(KI-Vorschlag)* sind nicht entschieden.

## Figuren

- Bestätigt: [vita](vita/vita.md), [ordo-cera-kommunikator](ordo-cera-kommunikator/ordo-cera-kommunikator.md), [cognitio-gutta-professor](cognitio-gutta-professor/cognitio-gutta-professor.md), [regina-aurum-zimmerpartnerin](regina-aurum-zimmerpartnerin/regina-aurum-zimmerpartnerin.md), [honor-plumbum-mitschueler](honor-plumbum-mitschueler/honor-plumbum-mitschueler.md), [das-wesen](das-wesen/das-wesen.md), [cura-lana-adoptivmutter](cura-lana-adoptivmutter/cura-lana-adoptivmutter.md), [spes-linum-vitas-mutter](spes-linum-vitas-mutter/spes-linum-vitas-mutter.md), [assentior-atramentum-vitas-vater](assentior-atramentum-vitas-vater/assentior-atramentum-vitas-vater.md), [constans-lapis-mutter-des-professors](constans-lapis-mutter-des-professors/constans-lapis-mutter-des-professors.md), [sonorum-penna-bruder-der-zimmerpartnerin](sonorum-penna-bruder-der-zimmerpartnerin/sonorum-penna-bruder-der-zimmerpartnerin.md), [gruenderfamilie](gruenderfamilie/gruenderfamilie.md), [messis-terra-bauer](messis-terra-bauer/messis-terra-bauer.md), [domus-lignum-hausmeister](domus-lignum-hausmeister/domus-lignum-hausmeister.md), [fabula-membrana-bibliothekarin](fabula-membrana-bibliothekarin/fabula-membrana-bibliothekarin.md), [fides-stannum-neuer-freund](fides-stannum-neuer-freund/fides-stannum-neuer-freund.md), [audacia-ferrum-neue-freundin](audacia-ferrum-neue-freundin/audacia-ferrum-neue-freundin.md), [dominae-feroces-klassenclown](dominae-feroces-klassenclown/dominae-feroces-klassenclown.md), [plus-argentum-schulbully](plus-argentum-schulbully/plus-argentum-schulbully.md), [iuvare-sal-professor-alchemie](iuvare-sal-professor-alchemie/iuvare-sal-professor-alchemie.md), [venia-argilla-armes-maedchen](venia-argilla-armes-maedchen/venia-argilla-armes-maedchen.md), [sanare-spina-heilkunde-professorin](sanare-spina-heilkunde-professorin/sanare-spina-heilkunde-professorin.md), [placere-mel-schleimer](placere-mel-schleimer/placere-mel-schleimer.md), [creare-creta-professor-alchemie-techniken](creare-creta-professor-alchemie-techniken/creare-creta-professor-alchemie-techniken.md), [salus-herba-schueler-mit-kranker-mutter](salus-herba-schueler-mit-kranker-mutter/salus-herba-schueler-mit-kranker-mutter.md), [gloria-vitrum-ehrgeiziger-mitschueler](gloria-vitrum-ehrgeiziger-mitschueler/gloria-vitrum-ehrgeiziger-mitschueler.md), [fortuna-cuprum-schueler-mit-schulden](fortuna-cuprum-schueler-mit-schulden/fortuna-cuprum-schueler-mit-schulden.md), [semper-filum-freund-des-verletzten](semper-filum-freund-des-verletzten/semper-filum-freund-des-verletzten.md), [cautus-corium-verletzter-schueler](cautus-corium-verletzter-schueler/cautus-corium-verletzter-schueler.md), [redire-cinis-der-kranke](redire-cinis-der-kranke/redire-cinis-der-kranke.md), [memoria-pulvis-geschichte-der-alchemie](memoria-pulvis-geschichte-der-alchemie/memoria-pulvis-geschichte-der-alchemie.md), [legere-aes-plakettenkunde](legere-aes-plakettenkunde/legere-aes-plakettenkunde.md), [novitas-fumus-trends-in-alchemie](novitas-fumus-trends-in-alchemie/novitas-fumus-trends-in-alchemie.md)
- Asset ohne Rolle: [meister](meister/meister.md), [erzalchemist](erzalchemist/erzalchemist.md), [schmied](schmied/schmied.md), [lehrling](lehrling/lehrling.md), [npc-pool](npc-pool/npc-pool.md)

## Aufbau eines Figurenordners

```
<figur>/
  <figur>.md              Beschreibung (Rolle, Charakter, Darstellung)
  source/                 Generator-Skripte (Python 3)
  svg/                    <asset>_<front|seite|rueck>_<farbe|scherenschnitt>.svg
  animation/              Lauf-GIFs je Richtung, farbig und dunkel
  <asset>_vorschau.html   alle Ansichten und Animationen auf einer Seite
```

Figuren ohne Grafik haben nur die `<figur>.md`. Der Asset-Name in den Dateinamen ist der alte Name der Grafik und kann vom Ordnernamen abweichen:

| Ordner | Asset-Name | Besonderheit |
|---|---|---|
| [vita/](vita/vita.md) | `alchemistin` | `svg/` hat nur die drei farbigen Ansichten. Die spielbare Demo liegt als Szene unter [../szenen/lehrsaal/](../szenen/lehrsaal/README.md). |
| [cognitio-gutta-professor/](cognitio-gutta-professor/cognitio-gutta-professor.md) | `professor` | zusätzlich `dialoge.json` |
| [npc-pool/](npc-pool/npc-pool.md) | `npc_<name>` | zehn Figuren aus einem gemeinsamen Generator, ihre Sätze in `npc_dialoge.json`. Der Hausmeister ist `npc_grombart`. |
| [lehrling/](lehrling/lehrling.md), [meister/](meister/meister.md), [erzalchemist/](erzalchemist/erzalchemist.md), [schmied/](schmied/schmied.md) | wie der Ordner | |

Die Generatoren schreiben in den aktuellen Ordner. Aufruf deshalb im Ordner `source/` und die Ergebnisse danach nach `svg/` bzw. eine Ebene höher verschieben. Die Dateien `scene_template.html` in den `source/`-Ordnern sind Vorlagen für die Generator-Skripte und keine Vorschauen.

Stilreferenzen auf `main` liegen unter [../guides/artstyle/](../guides/artstyle.md). Die Namen der Assets sind veraltet (z. B. „Odilo Gernegroß“, „Grombart“). Neue Namen folgen dem Gebetsnamen-Schema ([nationen.md](../story/story-outline/nationen.md#namen)).

## Vorschau ansehen

Alle Grafiken sind in die HTML-Dateien eingebettet. Du brauchst keinen Server und keine Erweiterung.

1. Öffne im Explorer links die Vorschau-Datei der Figur (Liste unten).
2. Rechtsklick auf die Datei, **Open With…** (bzw. **Öffnen mit…**), **Integrated Browser**.

Die Seite öffnet sich als Tab in VS Code. Zieh den Tab neben den Code, dann siehst du Quelle und Ergebnis gleichzeitig. Fehlt „Integrated Browser“: VS Code aktualisieren oder Rechtsklick, **Reveal in File Explorer** und dort doppelklicken.

| Figur | Vorschau |
|---|---|
| Vita (Alchemistin, Demo-Szene Lehrsaal) | [index.html](../szenen/lehrsaal/index.html) |
| Lehrling | [lehrling_vorschau.html](lehrling/lehrling_vorschau.html) |
| Meister | [meister_vorschau.html](meister/meister_vorschau.html) |
| Erzalchemist | [erzalchemist_vorschau.html](erzalchemist/erzalchemist_vorschau.html) |
| Schmied | [schmied_vorschau.html](schmied/schmied_vorschau.html) |
| Cognitio Gutta (der Professor) | [professor_vorschau.html](cognitio-gutta-professor/professor_vorschau.html) |
| NPC-Pool (alle zehn) | [npc_vorschau.html](npc-pool/npc_vorschau.html) |

## Bekannte Lücken

- **Lehrling:** `source/boy_page.py` liest `scene_template.html`, die Datei fehlt in `lehrling/source/`. Vor dem nächsten Neubau die Vorlage von Meister oder Erzalchemist kopieren.
- **Meister:** In `source/mentor.py`, Zeile 208, fehlt ein `f` vor dem String (siehe [Export](_export/README.md#gefunden-beim-export)).
- **Namen:** Professor („Odilo Gernegroß“) und NPCs tragen alte Namen. Neue Namen folgen dem Gebetsnamen-Schema.
