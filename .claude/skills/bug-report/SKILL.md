---
name: bug-report
description: Einen Fehler im Spiel als strukturierten Bug-Report melden (GitHub-Issue mit Kategorie, Priorität, geschätztem Aufwand, Schritten zum Nachstellen) oder offene Bug-Reports nach Priorität auflisten. Verwenden, wenn jemand aus dem Testing-Team einen Fehler, einen Hänger, einen Tippfehler, ein falsches Bild oder eine Liste solcher Funde beschreibt, „Bug melden“, „Bug-Report“ oder „Welche Bugs sind offen?“ sagt. Nicht für neue Wünsche oder Ideen (Skill story oder raetsel) und nicht zum Beheben.
---

# Bug-Report

Du machst aus einer losen Beschreibung einen Bericht, mit dem jemand den Fehler ohne Rückfrage nachstellen kann. Bearbeitet werden die Berichte von Lars (`lbolender`). Du behebst nichts und änderst keine Datei im Repo.

Die Person kennt den Code oft nicht. Sprich Alltagssprache, frag nie nach Dateien, Commits oder Anforderungsnummern, das findest du selbst.

## Regeln

- **Das Repo ist öffentlich.** Keine Rätsellösungen, keine Auflösungen der Handlung, keine echten Namen, Mailadressen oder Pfade vom eigenen Rechner. Braucht der Bericht eine Lösung zum Nachstellen, nenn nur die Rätselnummer (z. B. K1-R03). Einzige Ausnahme sind Spielstand und Name der Szene, eingeklappt wie unten.
- **Nichts erfinden.** Was die Person nicht weiß, steht als „unbekannt“ im Bericht. Vermutungen zur Ursache kennzeichnest du als Vermutung.
- **Ein Fehler, ein Issue.** Bei einer Liste trennst du die Funde. Reine Textfehler desselben Raums oder Dialogs dürfen in ein gemeinsames Issue.
- **Der Titel beginnt nie mit einer Anforderungsnummer.** Sonst hält EP-21 das Issue für die Anforderung selbst, und die Prüfungen aller Pull Requests werden rot. Die Nummer gehört ans Ende, in Klammern.
- **Erst zeigen, dann anlegen.** Ohne ein Ja der Person entsteht kein Issue.
- `Aufwand`, `Priorität`, `Sprint` und `Status` auf dem Board setzt du nicht ([Regel](../../../docs/prozess/issues-aus-anforderungen.md#felder-im-projekt)). Deine Einschätzung steht im Text des Issues, Lars übernimmt oder ändert sie.

## Kategorien

| Kategorie | Beispiele |
|---|---|
| Absturz und Laden | schwarzes Bild, Fehlermeldung, Ladebalken bleibt stehen |
| Spielablauf und Rätsel | es geht nicht weiter, Rätsel nicht lösbar, Figur oder Gegenstand fehlt |
| Steuerung und Klicks | Klick ohne Wirkung, falsches Ziel, Weg blockiert |
| Figuren und Animation | Figur schwebt, steckt in etwas, bewegt sich falsch |
| Bild und Licht | Flackern, falsche Farbe, Loch in der Wand, zu dunkel |
| Kamera und Szenen | Ruck, etwas verdeckt das Bild, Szene bricht ab |
| Texte und Dialoge | Tippfehler, falscher Sprecher, passt nicht zum Spielstand |
| Klang | fehlt, zu laut, falsche Stelle |
| Oberfläche und Speichern | Menü, Inventar, Rezeptbuch, Spielstand |
| Leistung | ruckelt, lange Ladezeit |

Passen zwei, nimm die, die die Person zuerst bemerkt hat.

## Priorität

Leg sie nach der Wirkung fest, nicht danach, wie ärgerlich es klingt.

| Priorität | Wann | Board |
|---|---|---|
| Hoch | Spiel stürzt ab, es geht nicht weiter, Spielstand verloren, oder jeder sieht den Fehler an einer wichtigen Stelle | Must |
| Mittel | stört deutlich, man kommt aber weiter | Should |
| Niedrig | fällt kaum auf, Kleinigkeit | Could |

## Aufwand

Die Person fragst du danach nicht. Du schätzt ihn selbst, nach einem kurzen Blick in Inhalt und Code.

| Aufwand | Wann |
|---|---|
| Klein | ein Text, ein Wert oder eine Bedingung in einer Datei |
| Mittel | mehrere Dateien, ein Raum, eine Szene oder ein Modell |
| Groß | die Engine, eine Figur, das Licht eines Raums neu, oder mehrere Räume |
| Unklar | Ursache nicht zu erkennen |

Schreib in einem Halbsatz dazu, warum.

## Ablauf: Fehler melden

### 1. Beschreibung aufnehmen

Lass die Person frei erzählen und zieh heraus, was schon da ist. Frag nur nach, was fehlt, alles in **einer** Nachricht mit höchstens vier Fragen:

1. **Wo?** Prolog, Kapitel 1 oder Demo, welcher Raum, ungefähr welche Stelle.
2. **Was hast du gemacht, und was ist passiert?** Die letzten Schritte vor dem Fehler.
3. **Was hättest du erwartet?** Nur, wenn es nicht offensichtlich ist.
4. **Wie oft?** Immer, manchmal, einmal gesehen.

Bei Bild und Leistung zusätzlich: Browser, Rechner oder Grafikkarte und die Grafikstufe (Taste `G`), bei Leistung auch die Zahlen der Anzeige (Taste `L`). Bei einem Textfehler reichen Ort und Satz. Sagt die Person „weiß ich nicht“, frag nicht noch einmal.

**Spielstand:** Hängt das Spiel fest oder ist die Stelle schwer zu erreichen, bitte zusätzlich darum: Taste `T`, „Stand kopieren“, hier einfügen. Das geht nur, wenn die Person das Spiel selbst gestartet hat, nicht auf der Webseite. Kam sie über einen Sprung dorthin, genügt der Zusatz `szene=…` aus der Adresse. Der Name verrät den Verlauf: Er steht nur im eingeklappten Block „Spielstand (verrät den Verlauf)“, nie offen im Titel oder Text, auch nicht in einer Adresse.

### 2. Selbst nachsehen

- **Version:** `git rev-parse --short HEAD`. Frag nach, falls die Person woanders gespielt hat, etwa auf der Webseite.
- **Stelle:** Such Raum, Dialog oder Satz in `engine3d/hauptspiel/`, `engine3d/kapitel1/`, sonst `content/` und `demo/`. Nenn die Datei im Bericht. Bei Texten schreib den heutigen Wortlaut dazu.
- **Anforderung:** Such in [docs/voranalyse/anforderungen/](../../../docs/voranalyse/anforderungen/) die Nummer, gegen die das Verhalten verstößt. Passt keine, schreib „keine gefunden“.
- **Absicht?** Steht das Verhalten so in der Doku oder in `docs/creative/`, sag es der Person und frag, ob sie es trotzdem melden will. Handlungsgründe nennst du dabei nicht im Issue.
- **Schon gemeldet?** `gh issue list --label bug --state all --search "<zwei, drei Stichworte>"`. Gibt es das offene Issue schon, biete an, die neue Beobachtung dort als Kommentar zu ergänzen.

### 3. Bericht zeigen

Zeig Titel und Text genau so, wie sie ins Issue kommen, und frag: „Passt das so? Soll ich es anlegen?“ Bei mehreren Funden zuerst eine Tabelle mit Nummer, Titel, Kategorie, Priorität, Aufwand. Die Person kann alles ändern, auch deine Einschätzung.

**Titel:** was schiefgeht und wo, z. B. „Lampe im Lehrsaal flackert beim Umsehen (FA-E-34)“. Kein „Bug:“ davor.

Die Überschriften bleiben wörtlich so, das Webformular schreibt dieselben.

```markdown
### Betroffene Story-ID

FA-E-34

### Kategorie

Bild und Licht

### Priorität

Mittel, stört deutlich, man kommt aber weiter

### Aufwand (geschätzt)

Klein, vermutlich ein Wert der Lampe

### Gegeben / Wenn / Dann

Gegeben: Kapitel 1, Woche 2, Lehrsaal, Läden offen
Wenn: Vita von der Tür zum Pult geht
Dann erwartet: Das Licht der Lampe bleibt ruhig
Tatsächlich: Sie flackert etwa dreimal je Sekunde
Wie oft: immer

### Version oder Commit

1a2b3c4

### Kontext

- Browser und Gerät: Chrome, Laptop mit Radeon-Grafik, Stufe Hoch
- Stelle im Repo: `engine3d/kapitel1/world3d/lehrsaal/lights.json`
- Vermutung: keine

<details>
<summary>Spielstand (verrät den Verlauf)</summary>

~~~json
{ "format": 1, "game": "kapitel1", … }
~~~

</details>
```

Den Block fügst du nur an, wenn du einen Spielstand oder eine Szene hast. Bei einer Szene steht darin `szene=…` statt des JSON oder darüber. Der Spielstand kommt unverändert hinein, und der Block ist immer eingeklappt mit genau dieser Überschrift. Der Spielstand enthält Spiel, Ort, Merker, Gegenstände, Spielzeit und Uhrzeit, keine Namen und keine Pfade. Sieh ihn trotzdem kurz durch: Steht etwas anderes darin, lass ihn weg und sag es der Person.

### 4. Anlegen

1. Schreib den Text in eine Datei im Temp-Ordner, nicht ins Repo.
2. `gh issue create --title "<Titel>" --label bug --assignee lbolender --body-file <datei>`
3. Versuch einmal `gh project item-add 6 --owner MaxNize --url <issue-url>`. Fehlt dafür das Recht, sag es, das Issue gilt trotzdem.
4. Gib der Person den Link. Bilder und Videos kann `gh` nicht hochladen: Bitte sie, die Datei auf der Seite des Issues in einen Kommentar zu ziehen. Vorher prüfen, dass nichts Privates zu sehen ist.

Fehlt `gh` oder die Anmeldung (`gh auth status`): Gib Titel und Text zum Kopieren aus, dazu den Link <https://github.com/MaxNize/PointAndClickAdventure/issues/new?template=bug.yml>. Dort gibt es für jeden Abschnitt ein Feld.

## Ablauf: Offene Bugs auflisten

`gh issue list --label bug --state open --limit 200 --json number,title,body,createdAt,assignees`

Lies Kategorie, Priorität und Aufwand aus den gleichnamigen Abschnitten, es zählt das erste Wort vor dem Komma. Zeig eine Tabelle mit Nummer, Titel, Kategorie, Priorität und Aufwand: zuerst Hoch, dann Mittel, dann Niedrig, innerhalb davon Klein vor Groß. Ältere Issues ohne diese Abschnitte kommen ans Ende, mit „ohne Angabe“. Schlag vor, womit man anfangen sollte, in einem Satz.
