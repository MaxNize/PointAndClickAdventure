---
name: raum-anlegen
description: Einen Raum für das Adventure aus einer Prosa-Beschreibung von Creative anlegen oder erweitern (room.json, bei Bedarf Platzhalter-room.svg und game.json). Verwenden, wenn jemand einen Raum, Hotspots, Ausgänge, platzierte Figuren, Gegenstände oder Deko (Props) beschreibt oder „Raum anlegen“ sagt.
---

# Raum aus Prosa-Beschreibung anlegen

Creative beschreibt einen Raum in Prosa nach der [Vorlage](../../../docs/architektur/autoren-workflow.md#vorlage-prosa-beschreibung). Du schreibst daraus die Dateien nach dem [Asset-Vertrag](../../../docs/architektur/asset-vertrag/README.md). Creative prüft das Ergebnis im Spiel.

## Regeln

- Schreibe nur unter `content/`. Kein Code, keine Doku, keine Gate-Dateien.
- Erfinde nichts, was die Handlung betrifft: Texte, Rätsellösungen, Bedingungen, Zielräume. Fehlt etwas, frag nach. Sammle die Fragen und stell sie auf einmal.
- Nur das Vokabular aus [Aktionen](../../../docs/architektur/asset-vertrag/aktionen.md). Was dort fehlt, ist eine neue Engine-Funktion. Sag das, statt es nachzubauen.
- IDs: Kleinbuchstaben, Ziffern, Bindestrich, Umlaute als `ae`, `oe`, `ue`, `ss`.
- Ein SVG von Creative änderst du nicht. Fehlt etwas darin (Hotspot, Ebene, Teil), sag es Creative.
- Du bist fertig, wenn `npm run validate` 0 Fehler meldet.

## Ablauf

1. **Lesen:** [raum.md](../../../docs/architektur/asset-vertrag/raum.md) und [aktionen.md](../../../docs/architektur/asset-vertrag/aktionen.md), bei neuen Gegenständen auch [gegenstand.md](../../../docs/architektur/asset-vertrag/gegenstand.md). Dann den Bestand: `content/game.json`, vorhandene Räume, Figuren und Gegenstände. Suche die Flags, die schon gesetzt werden (`grep -r '"setFlag"' content`).
2. **SVG klären:**
   - Liegt `content/rooms/<raum-id>/room.svg` schon vor, lies die obersten Gruppen, die `hotspot-…`-IDs und die `data-part`-Namen. Sie bestimmen, was in `room.json` steht.
   - Fehlt das SVG, leg einen **Platzhalter** an: viewBox `0 0 1920 1080`, eine Gruppe `layer-background` mit einem neutralen Rechteck und einem Kommentar `<!-- Platzhalter, Grafik folgt von Creative -->`, dazu `hotspots` mit je einem transparenten Rechteck an der grob beschriebenen Stelle. Sag Creative, dass die Grafik fehlt.
3. **room.json schreiben:**
   - Begehbare Fläche, Tiefe und Spawns aus der Beschreibung. Ist nichts beschrieben, nimm den Boden im unteren Drittel (`y` 700 bis 1060) und schreib das als Annahme in deinen Bericht.
   - Je Hotspot: `name`, `walkTo` in der begehbaren Fläche, `verbs.look` (Pflicht), weitere Verben, `useItem`, `exit`.
   - Platzierte Figuren und Gegenstände mit `verbs.look`. Bei Figuren wird `talk` meist zu `startDialog`. Den Dialog legt der Skill `dialog-anlegen` an.
   - Gibt es einen platzierten Gegenstand noch nicht, leg `content/items/<gegenstand-id>/` nach [gegenstand.md](../../../docs/architektur/asset-vertrag/gegenstand.md) an. Ohne gültige `item.json` gibt es den Gegenstand nicht, auch wenn `world.svg` vorhanden ist:
     - `item.json` mit `schemaVersion`, `id`, `name`, `description` und `type`. Bei `quest` ist `maxCount` (ganze Zahl ≥ 1) Pflicht, bei `alchemie` verboten. Name, Beschreibung, Typ und Höchstmenge gehören zur Handlung: frag nach.
     - `icon.svg` mit viewBox `0 0 128 128` ist Pflicht (`item.icon-missing`), für platzierte Gegenstände auch `world.svg` mit genau einem `data-part="anchor"` am Fußpunkt (`item.world-missing`). Fehlt die Grafik, leg Platzhalter an wie beim Raum und sag Creative, dass die Grafik fehlt.
     - **Ordner nach Typ:** Ein Gegenstand liegt flach unter `content/items/<id>/` oder im Typordner `content/items/quest/<id>/` bzw. `content/items/alchemie/<id>/`, der Typordner passend zu `type`, sonst `item.type-folder-mismatch` ([gegenstand.md](../../../docs/architektur/asset-vertrag/gegenstand.md)). Leg neue Gegenstände so ab wie die vorhandenen im selben Inhalt, bei gemischter Ablage frag Creative. Liegt ein Gegenstand schon irgendwo, leg ihn nicht ein zweites Mal an (`item.id-duplicate`). Verweise nennen immer nur die ID.
   - **Deko (Props):** Was nur zu sehen ist (Möbel, Pflanzen, Lampen), ist ein Prop nach [prop.md](../../../docs/architektur/asset-vertrag/prop.md). Du platzierst ihn unter `props` in `room.json` (`prop`, `x`, `y` am Fußpunkt, optional `flip: true` für die gespiegelte Seite und `visibleIf`): zuerst unter `content/props/` nach einem passenden Prop suchen und ihn wiederverwenden, sonst `content/props/<kategorie>/<prop-id>/` mit `prop.json` und `prop.svg` anlegen. Kategorie und Tags fragst du bei Creative nach. **Bis FA-E-28 umgesetzt ist, zeigt das Spiel Props nicht an** (der Validator prüft sie aber). Sag Creative das, und leg Deko, die man jetzt schon sehen soll, in die Ebenen von `room.svg`.
   - Flags: Benenne sie nach dem, was passiert ist, z. B. `kiste-offen` oder `<raum-id>.kerze-an`. Jedes gelesene Flag muss irgendwo gesetzt werden.
4. **game.json:** Fehlt sie, leg sie an. Frag nach Titel und Spielfigur. Der erste Raum wird `startRoom`, sein erster Spawn `startSpawn`. Standardtexte schlägst du vor und markierst sie als Vorschlag.
5. **Prüfen:** `npm run validate`. Behebe jeden Fehler. Der Code steht in [Fehlercodes](../../../docs/architektur/asset-vertrag/fehlercodes.md).
6. **Bericht an Creative:** geänderte Dateien, neue Flags, Annahmen (Fläche, Positionen), offene Fragen. Dazu der Hinweis: `npm run dev` zeigt den Raum, Fehler in der SVG stehen in der roten Liste unten.

## Was das Spiel schon kann

Die Szene ist sichtbar: Raum, Figuren, Gegenstände, Tiefe und Verdeckung. Verben, Ausgänge und Dialoge prüft der Validator, das Spiel führt sie aber noch nicht aus (Klick und Kontextmenü: FA-E-05, FA-E-06). Koordinaten setzt Creative vorerst von Hand im JSON und prüft sie im Browser. Das Raum-Overlay (FA-DEV-10) folgt.
