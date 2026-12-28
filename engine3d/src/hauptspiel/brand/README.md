# Schriftzug „Memento Auri“

Selbst gezeichnet, keine Schriftdatei. Geschnittene Versalien mit runden E, gebrochenem Querstrich im A und einem Punkt im O.

| Datei | Wofür |
|---|---|
| `memento-auri.svg` | einfarbig (`currentColor`): weiß auf dunkel, dunkel auf hell, ab 200 px Breite |
| `memento-auri-gold.svg` | geschliffenes Gold für Trailer und Projektseite |
| `zeichen.svg` | das O allein, für den Browser-Tab |
| `Wordmark.tsx` | `<Wordmark />` für Titel und Laden, `<Lettering word="NEUES SPIEL" />` für Menüwörter |
| `wordmark.ts`, `words.ts` | Kurven und Flanken als Daten, erzeugt |

- **Auf eine Linie stellen:** Die Grundlinie liegt bei `WORDMARK.base` von `WORDMARK.height`, die runden Buchstaben ragen 9 Einheiten darunter.
- **Ändern:** Die Buchstaben stehen in `tools/brand/`, die Maße in `styles.mjs`. Danach `node tools/brand/build.mjs`. Ein neues Menüwort kommt dort in `WORDS`. Fehlt ein Buchstabe, meldet es `brand.letter-missing`.
- **Gold ist kostbar:** geschliffenes Gold nur für den Namen und das Zeichen, nie für Knöpfe oder Rahmen.
