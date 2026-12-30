# Anforderungen
## Grundsätze
- **Web App für den Desktop-Browser, agentic first:** Kein Smartphone, keine Responsiveness, Barrierefreiheit ist kein Ziel. Agenten schreiben Code und Inhalte. Menschen setzen Ziele, prüfen, geben frei. **Stack** laut [Engine-Konzept](../architektur/engine-konzept.md): React, TypeScript, Vite, SVG-Räume, 3D-Räume mit three.js (`engine3d/`), Zod, GSAP. Prüfwerkzeuge: Vitest, Playwright, Lighthouse, ESLint, jscpd, knip.
- **Jede Anforderung ist ein Gate:** Ein Skript prüft das Akzeptanzkriterium. Rot blockiert den Merge. **Startwerte** (markiert) stammen aus Referenz-Repos oder Google-Schwellen. Sie werden nach der ersten Messung fest und danach nur verschärft. **Herkunft:** Schritt 3 der Voranalyse, gespeist aus [Personas](02-personas.md) (Abdeckung), [Engine-Konzept](../architektur/engine-konzept.md) (Architektur), [Gegenstände](../creative/story/game/gegenstaende.md) (Creative) und [Quellen](../quellen.md) (Referenzprojekte).
- **Begriffe und Zusammenhang:** *Spiellogik* = `src/engine/core`, reines TypeScript mit Zustand und Regeln. *Spielinhalt* = Räume, Figuren, Gegenstände, Animationen, Dialoge, Lösungsweg als SVG- und JSON-Dateien unter `content/`. *Gate-Lauf* = `make ci`, lokal und in der CI gleich. *Nutzerrolle*: Systemrollen Spieler und Entwickler, Projektrollen Team, Architekt und Agent (siehe [Stakeholder und Rollen](01-stakeholder-und-rollen.md)). In [Teil 3](anforderungen/prozess.md) meint „System“ das Repository mit seiner Pipeline. **Umfang der Zusage:** 24 NF, 133 FA (86 Engine, 16 Gegenstände, 31 Entwicklungsmodus), 28 Prozess-Gates. Die Vorgabe von mindestens 15 FA ist erfüllt. Inhalte kommen nur als SVG und JSON ins Spiel (NF-W-01). Agenten und Creative können sie ändern, ohne Code anzufassen. NF-V-01 und NF-V-02 beweisen danach in jedem Lauf, dass das Spiel konsistent und lösbar bleibt. NF-V-04 fängt zur Laufzeit ab, was trotzdem durchrutscht. Das alles läuft im Gate ohne Browserstart, weil die Spiellogik ohne Browser läuft (NF-W-02). **Nicht zugesagt**, erst als Ausbau, wenn die Zusage steht: Sackgassen-Suche (Zustandsraum durchsuchen, jeden Zustand ohne Weg zum Ende melden, P-02), JS-Budget (initiales JavaScript ≤ 125 kB gzip, PflanzenDex), Fehlercodes (jeder Fehler mit Code `<bereich>.<grund>` im Textkatalog, PflanzenDex), visuelle Regression (Screenshot-Vergleich je Raum), Claim (`make claim` lehnt eine bereits vergebene Story ab, PflanzenDex), automatisches Release (Versionstag nur aus grünen Commits, PflanzenDex). **Bewusst nicht übernommen**, weil es kein Backend gibt: Mandantentrennung, Abfragen pro Request, Indizes (PflanzenDex), Migrationsprüfungen (weitere Referenzprojekte), generierter API-Client. Kommt ein Backend, werden sie neu geprüft.

## Teile des Katalogs

| Teil | Datei | IDs |
|---|---|---|
| Nicht-funktionale Anforderungen | [nicht-funktional.md](anforderungen/nicht-funktional.md) | `NF-A`, `NF-V`, `NF-E`, `NF-W` |
| Funktional: Engine | [engine.md](anforderungen/engine.md) | `FA-E` |
| Funktional: Gegenstände | [gegenstaende.md](anforderungen/gegenstaende.md) | `FA-G` |
| Funktional: Entwicklungsmodus | [entwicklungsmodus.md](anforderungen/entwicklungsmodus.md) | `FA-DEV` |
| Entwicklungsprozess und Gates | [prozess.md](anforderungen/prozess.md) | `EP` |

Neue Zeilen kommen in die Tabelle des passenden Teils, die Zahlen der Zusage stehen oben.
