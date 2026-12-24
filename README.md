# Point-and-Click-Adventure

Ein Point-and-Click-Adventure als Web App. Teamprojekt im Modul Agile Software Engineering und Softwaretechnik.

- **Agentic first:** KI-Agenten schreiben Code und Spielinhalte. Menschen setzen Ziele, prüfen und geben frei.
- **Quality Gating:** Jede Anforderung hat ein Akzeptanzkriterium, das ein Skript prüft. Ein roter Lauf blockiert den Merge.

**Stand:** Projektgerüst steht (EP-16). Die Engine entsteht nach dem [Umsetzungsplan](docs/architektur/umsetzungsplan.md).

**Stack:** React, TypeScript, Vite. Räume als SVG mit Zod-validierter JSON-Definition, Animation mit GSAP. Details: [Engine-Konzept](docs/architektur/engine-konzept.md).

## Lokal starten

Voraussetzungen: Node 22.18 oder neuer (siehe `.nvmrc`), GNU Make (Windows: `scoop install make`), optional gitleaks für den Secret-Scan in `make ci` ([Gates](docs/architektur/gates.md#secret-scan-ep-09)).

```sh
make setup      # einmal pro Klon: Git-Hooks und Abhängigkeiten (npm ci)
npm run dev     # Spiel im Browser unter der angezeigten Adresse
npm run build   # Produktions-Build nach dist/
make ci         # alle Prüfungen, dieselben wie in der CI
```

## Dokumentation

Start: [docs/README.md](docs/README.md). Kurz:

1. [Vorgaben aus dem Modul](docs/vorgaben-modul.md)
2. [Stakeholder und Rollen](docs/voranalyse/01-stakeholder-und-rollen.md)
3. [Personas](docs/voranalyse/02-personas.md)
4. [Anforderungen](docs/voranalyse/03-anforderungen.md)
5. [Engine-Konzept](docs/architektur/engine-konzept.md)
6. [Gegenstände](docs/creative/story/game/gegenstaende.md)
7. [Asset-Vertrag](docs/architektur/asset-vertrag/README.md) und [Autoren-Workflow](docs/architektur/autoren-workflow.md): für alle, die Inhalte erstellen

## Team

GRPI-Modell (Goals, Roles, Processes, Interpersonal): die Teamvereinbarung. Die Rollen-IDs stehen in [Stakeholder und Rollen](docs/voranalyse/01-stakeholder-und-rollen.md).

| Typ | Definition | Abmachung |
|:---:|---|---|
| **G** | **Zweck und Ergebnis**<br>Wir verstehen die Mission und die erwarteten Ergebnisse.<br><br>**Kunden und Bedürfnisse**<br>Wir wissen, wer die Stakeholder sind, was sie wollen und warum sie es wollen.<br><br>**Ziele und Deliverables**<br>Wir haben die Programmziele und die Verbindung zu den Businesszielen verstanden.<br><br>**Programmumfang und Definition**<br>Wir verstehen unseren Beitrag und stimmen zu, diesen zu leisten. | • Ein Point-and-Click-Adventure schaffen, das eine 1,0 erreicht<br><br>• Herr Ceh, Herr Volk und alle im Projektteam<br>• Ein richtig gutes Scrum-Projekt<br><br>• Wunsch war ein Point-and-Click-Adventure<br><br>• Aktive Beteiligung am Projekt und Kundgabe des aktuellen Standes |
| **R** | **Rolle und Verantwortung**<br>Wir haben definierte und abgestimmte Rollen, Verantwortung und die nötigen Fähigkeiten und Ressourcen.<br><br>**Autorität und Autonomie**<br>Unser Team ist sich im Klaren über die Möglichkeiten, Pflichten und Rechte, die wir haben, um unser Projektziel zu erreichen. | **Projektleitung**<br>Max: **Product Owner** – Steuerung des Projekts, Anforderungsmanagement, Brücke zwischen Kunde und Team (Schild und Schwert)<br><br>Dimi: **Scrum Master** – Projektorganisation, Team- und Teammanagement, organisiert Weeklys und Retros, leitet die Gruppendynamik und die Abschlusspräsentation<br><br>**Creative Team**<br>Fabian: Zuständig im Creative Team. Schwerpunkt liegt auf Story- und Rätseldesign. Rätsel müssen geprüft werden, ob sie so funktionieren. Rätsel müssen machbar und fair sein.<br><br>Benedict: **Brücke zwischen Architecture und Creative**. Schwerpunkt liegt bei Story- und Asset-Design. Assets müssen mit der von Lars bereitgestellten Architektur erstellt werden. Nachgelagert übernehme ich auch Implementierung, sofern nötig.<br><br>Mahmud: Teil des Creative Teams. Übernimmt die Implementierung und das Kombinieren der einzelnen Assets, Dialoge und Story zu Szenen.<br><br>**Dev**<br>Lars: **Planung und Implementierung der Engine** sowie der Engine-Verträge. Umfang der Engine muss mit Benedict abgesprochen werden.<br><br>**Testing / QA**<br>Ivan: Quality-Assurance-Testing, Bug Hunting und Schreiben entsprechender Anforderungen / Tickets |
| **P** | **Kritische Erfolgsfaktoren**<br>Wir kennen und fokussieren uns auf die Schlüsselfaktoren, die notwendig sind, um Projektziele zu erreichen und die Mission zu erfüllen.<br><br>**Maßnahmenpläne und Aktionen**<br>Wir haben eine Roadmap, die die Aufgaben klar definiert und zuordnet.<br><br>**Monitoring und Kontrollmaßnahmen**<br>Wir haben einen Plan, um die Fortschritte zu messen, und KPIs, die mit den Projektzielen verbunden sind.<br><br>**Terminierung und Meilensteine**<br>Die Projektplanung ist terminiert und die Prozessplanung ist mit Meilensteinen hinterlegt. | • Regelmäßige Updates und Beteiligung / Teilnahme an Meetings<br>• Entsprechende Planung einhalten und umsetzen<br><br>• Sprint und Sprint-Roadmap auf GitHub inkl. MVP (Minimum Viable Product)<br><br>• Weekly<br>• Retro<br>• Chat<br>• Wenn nötig Peer-Review<br>• Pipeline GitHub<br><br>• Sprint, Retros und Abgabetermin<br>• Sprintlänge: von einer bis zur nächsten Unterrichtseinheit<br>• Retro: einmal im Monat<br>• **Abgabetermin: 09.03.2027** |
| **I** | **Faktoren der Zusammenarbeit**<br>Wir kennen uns als Team mit unseren Stärken und Schwächen. Wir haben gemeinsame Erwartungen, abgestimmte Ziele und eine gemeinsame Mission.<br><br>**Beziehungen**<br>Wir haben Vertrauen, Zusammengehörigkeitsgefühl und effektives Verhalten. | **ZIEL: 1,0 Note und eine gute Präsentation** |

## Mitarbeiten

Für Menschen und Agenten gelten dieselben Regeln: [AGENTS.md](AGENTS.md).
