# Handbuch der 3D-Engine

Für alle im Team, die zum ersten Mal in `engine3d/` stehen. Du brauchst kein Vorwissen über 3D. Willst du nur das Spiel starten und sehen, was die Engine kann, lies [Die 3D-Engine auf einen Blick](../handbuch.md).

## Was die Engine ist

Das Hauptspiel wird in 3D umgesetzt. `engine3d/` macht aus Textdateien ein Spiel im Browser: Räume, durch die man klickt, mit Licht, Figuren, Klang und Kamera. Die Regeln des Spiels rechnet weiter derselbe Kern wie in der 2D-Fassung.

```mermaid
flowchart LR
  subgraph Quellen["Was wir schreiben"]
    I["Inhalt: room.json, Dialoge, Rätsel"]
    W["3D-Daten: base.json, lights.json"]
    A["Modelle als Code: assets-src"]
  end
  subgraph Bauen["Was der Rechner baut"]
    G["Modelle: GLB"]
    L["gebackenes Licht"]
  end
  subgraph Spiel["Was im Browser läuft"]
    K["Kern: was geschieht"]
    B["Bühne: was wo steht"]
    P["Bildkette: wie es aussieht"]
  end
  I --> K
  W --> B
  A -- "npm run assets" --> G --> B
  W -- "npm run licht" --> L --> P
  G --> L
  K -- "Ereignisse" --> B --> P
  B -- "Klicks" --> K
```

Drei Dinge sind anders, als man es von 3D-Spielen kennt:

- **Es gibt keinen Editor.** Ein Raum ist JSON, ein Modell ist TypeScript. Beides lässt sich im Pull Request lesen.
- **Ein Raum ist spielbar, bevor er schön ist.** Fehlt ein Modell, steht dort ein grauer Kasten.
- **Creative zeichnet weiter in 2D.** Die Bilder sind die Vorlage, die Entwicklung baut danach in 3D.

## Drei Sorten Text

| Wo | Was |
|---|---|
| Handbuch (hier) | erklärt, wie es zusammenhängt und wie man vorgeht |
| [Vertrag](../vertrag/README.md) | jede Regel und jedes Feld. Er gilt, wenn sich zwei Texte widersprechen |
| Fachseiten in [`docs/`](../../README.md#dokumentation) | Einzelheiten zu einem Thema, für die Arbeit daran |

## Lies zuerst

| Du bist … | Lies |
|---|---|
| neu hier | [Überblick](01-ueberblick.md) |
| Creative | [Spielen und prüfen](02-spielen-und-pruefen.md), dann [Vorlagen liefern](03-vorlagen-liefern.md) |
| Entwickler oder Agent | [Überblick](01-ueberblick.md), dann [Einen Raum bauen](10-raum-bauen.md) und [Gerüst](11-geruest.md) |

## Ich will …

| Ich will … | Seite |
|---|---|
| das Spiel oder die Demo starten | [Spielen und prüfen](02-spielen-und-pruefen.md#starten) |
| direkt in einen Raum springen | [Adresszusätze](02-spielen-und-pruefen.md#direkt-an-eine-stelle-springen) |
| den Prolog online stellen oder zurücknehmen | [Online stellen](04-online-stellen.md) |
| etwas melden, das nicht stimmt | [Rückmeldung geben](02-spielen-und-pruefen.md#eine-brauchbare-rückmeldung) |
| wissen, was ein Begriff heißt | [Begriffe](01-ueberblick.md#begriffe) |
| ein Bild für einen Raum liefern | [Vorlagen liefern](03-vorlagen-liefern.md#ein-raum) |
| eine Figur im Licht des Spiels ansehen | [Figur im Licht ansehen](../../../docs/creative/guides/figur-im-licht-ansehen.md) |
| eine gelieferte Figur ins Spiel holen | [Figuren-Import](../figuren-import.md) |
| Raum, Figur oder Gegenstand mit einem Befehl anlegen | [Gerüst](11-geruest.md) |
| einen Raum anlegen | [Einen Raum bauen](10-raum-bauen.md), Felder im [Vertrag](../vertrag/raum.md) |
| ein Möbel oder eine Maschine bauen | [Assets bauen](../assets-bauen.md), Regeln im [Vertrag](../vertrag/asset.md) |
| ein Material wählen | [Materialien](../assets-materialien.md), Regeln im [Vertrag](../vertrag/material.md) |
| ein Rezept anlegen | [Ein Rezept anlegen](12-rezept.md) |
| einen Gegenstand fürs Inventar bauen | [Vertrag für Gegenstände](../vertrag/gegenstand.md) |
| etwas im Raum bewegen oder leuchten lassen | [Zustände und Bewegung](../vertrag/raum.md#zustände-und-bewegung) |
| Licht setzen | [Licht und Bild](../licht-und-bild.md), Regeln im [Vertrag](../vertrag/licht.md) |
| Funken, Dampf, Klang | [Partikel, Physik, Klang](../partikel-physik-klang.md) |
| eine Stimmung über das Bild legen | [Effekte](../effekte.md) |
| Kameras für ein Gespräch setzen | [Vertrag für Kameras](../vertrag/kamera.md#gespräche) |
| eine Zwischensequenz ins Bild setzen | [Eine Szene bauen](../szene-bauen.md), Felder im [Vertrag](../vertrag/szene.md) |
| eine Fehlermeldung verstehen | [Fehlercodes](../vertrag/fehlercodes.md), beim Bauen und im Browser [diese](../vertrag/fehlercodes-betrieb.md) |
| Bildschirmfotos machen oder Leistung messen | [Bilder und Messungen](../bilder-und-messen.md) |
| am Code der Engine arbeiten | [Spiel](../spiel.md), [Inhalt und Räume](../inhalt-und-raeume.md), [Bildkette](../bildkette.md) |

Alle Befehle auf einen Blick: [`engine3d/README.md`](../../README.md).
