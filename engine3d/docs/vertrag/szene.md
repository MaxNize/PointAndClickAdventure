# Zwischensequenz

Eine Zwischensequenz hat zwei Hälften:

| Hälfte | Wo | Wer sie liest |
|---|---|---|
| **Ablauf:** wer geht wohin, wer sagt was, welches Flag fällt | `cutscenes/<id>.json` im Inhalt, wie im Vertrag des Spielkerns | Spielkern |
| **Bild:** Schnitte, Fahrten, Schärfe | heute in TypeScript, unter `src/features/director/` | 3D-Engine |

## Heute

- Eine Sequenz **ohne** eigenes Bild läuft einfach in der Kamera des Raums. Dafür musst du nichts tun.
- In einer Sequenz gilt für Figuren zusätzlich das Flag `szene.<id>`. So kann eine Figur nur in dieser Szene andere Clips zeigen ([figur.md](figur.md#clips-im-raum)).
- Ein eigenes Bild ist eine Aufgabe für die Engine. Anleitung: [Kamera, eigene Kamerafahrten](../kamera.md#eigene-kamerafahrten-auffaltung-reparatur-hochfahren-theaterstück-finale).

Regeln für jedes Bild, geprüft in `scenes.test.ts`:

- Die Kamera steckt nie in Wand oder Möbel und fährt durch keine Figur.
- Sie dreht höchstens 150° je Sekunde.
- Überspringen endet sauber: Die Kamera schneidet zurück, nichts bleibt hängen.
- Bei „Bewegung verringern“ stehen ruhige Bilder statt Fahrten.

## Kommt noch

Das Bild einer Sequenz steht dann als Daten in `szenen.json` des Raums, ohne TypeScript. So sieht der Entwurf aus:

```json kommt-noch
{ "schemaVersion": 1,
  "scenes": { "abschied": [
    { "after": 0, "cut": "totale", "focus": "figur-cura" },
    { "when": { "says": "cura-lana", "nth": 2 }, "move": "nah-box", "sec": 3 },
    { "when": { "mark": "kutsche-faehrt" }, "cut": "kutsche-weg", "exposure": 0.8 },
    { "end": "standard", "sec": 1.5 }
  ] } }
```

- `cut` schneidet, `move` fährt. Die Namen sind Ansichten aus `cameras.json`.
- **Auslöser:** eine Zeit, eine benannte Marke im Ablauf, der n-te Satz einer Figur, ein Flag, oder dass eine andere Sequenz läuft.
- Der **Wortlaut** eines Satzes ist nie ein Auslöser. Sonst bräche jede Textkorrektur das Bild. Auch gezählte Schritte sind keiner: Ein neuer Schritt würde alles verschieben. Deshalb gibt es Marken.

| Regel | Fehlercode |
|---|---|
| Die Sequenz gibt es | `scene.unknown` |
| Jede Ansicht gibt es | `scene.camera-missing` |
| Jede Marke steht im Ablauf | `scene.mark-missing` |
| Die Figur sagt so viele Sätze | `scene.speaker-missing` |

Sehr aufwendige Szenen dürfen weiter Code sein. Das ist dann eine eigene Aufgabe für die Engine.
