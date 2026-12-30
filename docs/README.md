# Dokumentation

## Lesereihenfolge

| Schritt | Dokument | Ergebnis |
|---|---|---|
| 0 | [Vorgaben aus dem Modul](vorgaben-modul.md) | Lieferumfang, Tabellenformat, Qualitätskriterien |
| 1 | [Stakeholder und Rollen](voranalyse/01-stakeholder-und-rollen.md) | 6 Stakeholder, 2 Systemrollen, 6 Projektrollen mit Besetzung |
| 2 | [Personas](voranalyse/02-personas.md) | 3 Proto-Personas mit Abdeckungsmatrix |
| 3 | [Anforderungen](voranalyse/03-anforderungen.md) | 24 NF, 133 FA (Engine, Gegenstände, Entwicklungsmodus), 28 Prozess-Gates. Tabellen: [nicht-funktional](voranalyse/anforderungen/nicht-funktional.md), [Engine](voranalyse/anforderungen/engine.md), [Gegenstände](voranalyse/anforderungen/gegenstaende.md), [Entwicklungsmodus](voranalyse/anforderungen/entwicklungsmodus.md), [Prozess](voranalyse/anforderungen/prozess.md) |
| – | [Engine-Konzept](architektur/engine-konzept.md) | Architektur: Schichten, Befehle, Zeitmodell, Eingabe, dazu die [Zuordnung der Architektur-IDs](architektur/architektur-ids.md) |
| – | [Gegenstände](creative/story/game/gegenstaende.md) | Creative-Vorgabe mit Begriffen und ID-Zuordnung |
| – | [Artstyle](creative/guides/artstyle.md) | Scherenschnitt im Dämmerlicht: Palette, Regeln für Räume, Figuren, Gegenstände, Animationen (Entwurf) |
| – | [Asset-Vertrag](architektur/asset-vertrag/README.md) | Format aller Inhaltsdateien unter `content/`, auch Gegenstände nach Typ und Props, Fehlercodes (Entwurf bis Spike) |
| – | [Die 3D-Engine auf einen Blick](../engine3d/docs/handbuch.md) | Für das ganze Team: Spiel starten, was die Engine kann, Aufbau, Glossar, mit Bildern |
| – | [3D-Handbuch](../engine3d/docs/handbuch/README.md) | Einstieg in die 3D-Engine: Überblick und Begriffe, für Creative spielen, prüfen und Vorlagen liefern, für Entwickler einen Raum bauen |
| – | [3D-Vertrag](../engine3d/docs/vertrag/README.md) | Regeln für Räume, Assets, Figuren, Licht und Kameras in 3D, mit Einstieg für Creative und allen Fehlercodes |
| – | [Briefing Claude Design](architektur/claude-design-briefing.md) | Prompt-Vorlagen für Räume, Figuren, Gegenstände |
| – | [Autoren-Workflow](architektur/autoren-workflow.md) | Wie Creative aus Assets ein Spiel baut, Werkzeuge |
| – | [Testraum](architektur/testraum.md) | Entwicklungsansicht zum Beurteilen von Figuren, Animationen und Assets (FA-DEV-17 bis FA-DEV-25) |
| – | [Mit der Engine arbeiten](creative/guides/mit-der-engine-arbeiten.md) | Für Creative: Einrichten, Raum sichtbar machen, Inhalte mit Agenten-Skills schreiben, Fehler lesen |
| – | [Anforderungsvorschläge](architektur/anforderungs-vorschlaege.md) | In den Katalog übernommen, zuletzt Raumteile (FA-E-23, FA-E-24). Keine offenen Vorschläge |
| – | [Umsetzungsplan](architektur/umsetzungsplan.md) | Vorgeschlagene Reihenfolge der Erstimplementierung |
| – | [Risiken](prozess/risiken.md) | Risiken mit Folge, Gegenmaßnahme und Verantwortung |
| – | [Klassendiagramme](architektur/klassendiagramm-inhalte.md) | Typmodell als Mermaid: Inhaltsmodell, dazu [Laufzeit](architektur/klassendiagramm-laufzeit.md), [Effekte](architektur/klassendiagramm-effekte.md) und [Darstellung und Adapter](architektur/klassendiagramm-darstellung.md) |
| – | [ER-Diagramm](architektur/er-diagramm-welt.md) | Datenmodell als Mermaid, Zielstand laut Asset-Vertrag: Welt, dazu [Ablauf und Spielstand](architektur/er-diagramm-ablauf.md) |

Begleitend: [Teamvereinbarung (GRPI)](../README.md#team) · [Projektsteckbrief](projektsteckbrief.md) (Entwurf) · [Entwicklungsprozess](prozess/entwicklungsprozess.md) · [Issues aus Anforderungen anlegen](prozess/issues-aus-anforderungen.md) · [Doku-Gates](architektur/gates.md) · [CI](architektur/ci.md) · [Entscheidungen](entscheidungen.md) · [Offene Fragen](offene-fragen.md) · [Quellen](quellen.md) · [Demo „Das Kabinett der Kunststücke“](demo/README.md) (Vorführung, Drehbuch)

## ID-Schema

Jede Stufe verweist über IDs auf die nächste. So lässt sich jede Anforderung auf eine Persona oder eine Quelle zurückführen.

| Präfix | Bedeutung | Definiert in |
|---|---|---|
| `SH-nn` | Stakeholder | Stakeholder und Rollen |
| `SR-nn` | Systemrolle (Spieler, Entwickler) | Stakeholder und Rollen |
| `PR-nn` | Projektrolle (PO, SM, Architekt, …) | Stakeholder und Rollen |
| `P-nn` | Persona | Personas |
| `NF-<A\|V\|E\|W>-nn` | Nicht-funktionale Anforderung nach Akzeptanz, Verlässlichkeit, Effizienz, Wartbarkeit | Anforderungen, Teil [nicht-funktional](voranalyse/anforderungen/nicht-funktional.md) |
| `FA-<bereich>-nn` | Funktionale Anforderung: `FA-E` = Engine (Nummern aus der Architektur-Liste), `FA-G` = Gegenstände, `FA-DEV` = Entwicklungsmodus | Anforderungen, Teile [Engine](voranalyse/anforderungen/engine.md), [Gegenstände](voranalyse/anforderungen/gegenstaende.md), [Entwicklungsmodus](voranalyse/anforderungen/entwicklungsmodus.md) |
| `EP-nn` | Entwicklungsprozess und Gates | Anforderungen, Teil [Prozess](voranalyse/anforderungen/prozess.md) |

IDs werden nie neu vergeben. Fällt eine Anforderung weg, bleibt die ID mit Vermerk „gestrichen“ stehen.

## Pflege

- Neue Anforderungen erfüllen die [Qualitätskriterien](vorgaben-modul.md#qualitätskriterien).
- Jede Entscheidung bekommt eine Zeile in [Entscheidungen](entscheidungen.md), jede offene Frage eine in [Offene Fragen](offene-fragen.md).
- Ändert sich eine Anforderung, werden Personas-Abdeckung und Verweise in derselben Änderung nachgezogen.
