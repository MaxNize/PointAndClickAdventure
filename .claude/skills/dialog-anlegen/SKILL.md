---
name: dialog-anlegen
description: Einen Dialog für das Adventure aus einer Skizze von Creative anlegen oder ändern (content/dialogs/<id>.json) und an eine Figur oder einen Hotspot anschließen. Verwenden, wenn jemand ein Gespräch, Dialogoptionen, Antworten einer Figur oder „Dialog anlegen“ beschreibt.
---

# Dialog anlegen

Creative skizziert ein Gespräch: wer spricht, welche Optionen der Spieler hat, was eine Option auslöst. Du schreibst daraus einen Dialog nach [Asset-Vertrag: Dialog](../../../docs/architektur/asset-vertrag/aktionen.md#dialog).

## Regeln

- Schreibe nur unter `content/`, für das [Hauptspiel in 3D](#hauptspiel-in-3d-befristet) nur unter `engine3d/hauptspiel/`. Kein Code, keine Doku, keine Gate-Dateien.
- Die Texte kommen von Creative. Fehlen Zeilen, frag nach oder schreib einen klar markierten Vorschlag (`„[Vorschlag] …“`) und nenn ihn im Bericht.
- Nur das Vokabular aus [Aktionen](../../../docs/architektur/asset-vertrag/aktionen.md). Was fehlt, ist eine neue Engine-Funktion. Sag das, statt es nachzubauen.
- IDs: Kleinbuchstaben, Ziffern, Bindestrich, Umlaute als `ae`, `oe`, `ue`, `ss`.
- Du bist fertig, wenn `npm run validate` 0 Fehler meldet.

## Aufbau

```json
{
  "schemaVersion": 1,
  "id": "schmied-begruessung",
  "start": "hallo",
  "nodes": {
    "hallo": {
      "lines": [{ "speaker": "schmied", "text": "Na, auch mal hier?" }],
      "options": [
        { "id": "schwert", "text": "Hast du ein Schwert?", "if": { "not": { "flag": "schwert-gefragt" } }, "next": "schwert" },
        { "id": "tschuess", "text": "Tschüss.", "end": true }
      ]
    },
    "schwert": {
      "lines": [{ "speaker": "schmied", "text": "Nicht für dich." }],
      "effects": [{ "type": "setFlag", "flag": "schwert-gefragt" }],
      "options": [{ "id": "tschuess", "text": "Schade. Tschüss.", "end": true }]
    }
  }
}
```

- Datei `content/dialogs/<dialog-id>.json`, `id` gleich Dateiname. Pflicht sind `schemaVersion: 1`, `id`, `start` und `nodes`. Jede Option braucht eine `id`, eindeutig im Knoten.
- **Namen** (Vorschlag, bis Creative eine Konvention festlegt): Dialog `<figur-id>-<anlass>`, z. B. `schmied-begruessung`. Knoten nach Inhalt (`hallo`, `nach-dem-schwert-fragen`), nicht `n1`, `n2`. Flags nach dem, was passiert ist: `<thema>-gefragt`, `von-<sache>-gehoert`.
- `lines`: `speaker` ist eine Figur-ID oder `player` für die Spielfigur. Mindestens eine Zeile je Knoten, eine Zeile je Sprechblase, kurz halten.
- `options`: Jede Option hat entweder `next` (weiter zu einem Knoten) oder `end: true`. Optionen mit `if` erscheinen nur, wenn die Bedingung erfüllt ist. Optionen mit `lockedIf` sind zu sehen, aber nicht wählbar, solange die Bedingung erfüllt ist.
- `effects` am Knoten laufen nach den Zeilen, `effects` an der Option nach der Wahl. Typisch: `setFlag` für „davon gehört“, `addItem` für Geschenke.
- **Jeder Knoten muss vom Start erreichbar sein, und von jedem Knoten muss ein Ende erreichbar sein.** Das prüft der Validator, auch mit `if` und `lockedIf` (`dialog.end-conditional`). Am einfachsten: Die Option zum Gehen hat in jedem Knoten **nie** ein `if` oder `lockedIf`. Dann gibt es bei jedem Spielstand einen Ausgang. Liest ein Gespräch mehr als zehn Flags und Gegenstände, verlangt der Validator genau das.
- **Rücksprünge** (`next` auf einen früheren Knoten) sind erlaubt, spielen aber dessen Zeilen erneut ab. Spring also nicht auf die Begrüßung zurück, sondern auf einen Knoten mit kurzer Überleitung (z. B. `noch-etwas` mit „Noch was?“), der dieselben Optionen anbietet.

**So spielt die Engine einen Dialog ab** ([Dialog zur Laufzeit](../../../docs/architektur/asset-vertrag/aktionen.md#dialog-zur-laufzeit), FA-E-19):
- Erst die Zeilen, dann die `effects` des Knotens, dann prüft sie die `if` der Optionen. Eine Option darf also von einem Flag abhängen, das ihr eigener Knoten setzt.
- Den Text der gewählten Option spricht niemand aus. Soll die Spielfigur etwas sagen, schreib es als `player`-Zeile in den nächsten Knoten, ohne den Optionstext zu wiederholen.
- Wird in einem Knoten keine Option angeboten, endet der Dialog. Dasselbe gilt, wenn alle angebotenen gesperrt sind. Die Option zum Gehen bleibt trotzdem ohne `if` und `lockedIf`.
- `startDialog` an einer Option startet keinen zweiten Dialog (`effect.dialog-open`). Zum Verzweigen `next` nutzen.
- `changeRoom` an einer Option oder im Knoten beendet den Dialog. Gib so einer Option `end: true`, `next` würde nicht mehr betreten.

## Ablauf

1. **Lesen:** [aktionen.md](../../../docs/architektur/asset-vertrag/aktionen.md), die beteiligten Figuren unter `content/characters/` und den Raum, in dem die Figur steht.
2. **Flags abgleichen:** `grep -r '"flag"' content`. Nutze vorhandene Flags, statt neue mit ähnlicher Bedeutung zu erfinden.
3. **Schreiben:** den Dialog nach dem Aufbau oben.
4. **Anschließen:** In `room.json` unter `characters` beim Eintrag der Figur: `verbs.talk: [{ "type": "startDialog", "dialog": "<dialog-id>" }]`. Bei einem Hotspot genauso unter seinen Verben. Gibt es mehrere Dialoge je nach Spielstand, wähle mit `if` und Bedingung.
5. **Prüfen:** `npm run validate`. Typische Fehler: `dialog.unreachable`, `dialog.no-end`, `dialog.end-conditional`, `content.flag-never-set`, `content.ref-missing`. Danach von Hand: Gehe jeden Knoten für jede Kombination der Flags durch, die seine Optionen lesen, und prüfe, dass mindestens eine Option erscheint.
6. **Bericht an Creative:** Datei, Knoten als kurze Liste (Knoten → Optionen → Ziel), neue Flags, Textvorschläge, offene Fragen.

## Was das Spiel schon kann

Der Validator prüft Form, Verweise, Flags, den Knotengraphen und ob das Gespräch in jedem Spielstand endet. Ob die richtige Option zur richtigen Zeit erscheint, prüft er nicht. Im Spiel abspielen geht (FA-E-19): über das angeschlossene Verb im Kontextmenü oder in der Browser-Konsole mit `window.__engine.runEffects([{ "type": "startDialog", "dialog": "<dialog-id>" }])`. Direkt an einem Knoten starten geht im Entwicklungsmodus mit `?dialog=<dialog-id>&node=<knoten>`, ohne `node` am Startknoten (FA-DEV-13). Ein unbekannter Dialog oder Knoten erscheint im Fehler-Overlay als `content.ref-missing`.

## Hauptspiel in 3D (befristet)

Das Hauptspiel entsteht in 3D. Bis zum Umschalten liegt sein Inhalt in `engine3d/hauptspiel/content/` statt in `content/`, sonst mit demselben Aufbau. Frag nach, wenn unklar ist, ob ein Dialog zum Hauptspiel gehört.

- Lies und schreib dann überall dort, wo oben `content/` steht, in `engine3d/hauptspiel/content/`.
- Geprüft wird in `engine3d/` mit `npm run check -- inhalt` statt mit `npm run validate`. Du bist fertig, wenn der Schritt 0 Fehler meldet. Er spielt auch den Lösungsweg `walkthrough.json` durch.
