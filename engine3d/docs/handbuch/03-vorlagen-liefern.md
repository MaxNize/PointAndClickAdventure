# Vorlagen liefern

Für Creative: was die Entwicklung braucht, um einen Raum, eine Figur, einen Gegenstand oder eine Szene in 3D zu bauen.

**Bilder und Worte genügen.** Du brauchst keine Ebenen, keine `hotspot-`-Namen, keine Laufflächen, keine Tiefenwerte und keine Animation in der Zeichnung. Das alles entsteht in 3D neu. Diese Seite sagt, was hilft. Fehlt etwas, fängt die Entwicklung trotzdem an und füllt die Lücke selbst.

## Was sich durch 3D ändert

| In 2D | In 3D | Für deine Zeichnung heißt das |
|---|---|---|
| Der Raum ist das Bild | Der Raum ist gebaut, das Bild ist ein Blick hinein | Zeichne ihn so, wie man ihn zuerst sehen soll |
| Man sieht nur, was gezeichnet ist | Die Spieler drehen den Blick um bis zu 18 Grad und gehen näher heran | Sag, was neben und hinter dem Bildrand ist |
| Licht ist gemalt | Licht kommt von Lampen und wirft Schatten | Sag, woher es kommt. Jede Lampe gehört zu etwas Sichtbarem |
| Ferne Figuren zeichnet man kleiner | Die Kamera macht das von selbst | Zeig einmal, wie groß Vita neben den Dingen ist |
| Ein Schatten darf überall liegen | Er folgt der Lampe | Muss etwas im Dunkeln liegen, schreib es dazu |
| Ein neues Bild je Zustand | Teile bewegen sich, Lampen gehen an | Zeig Anfang und Ende, den Weg dazwischen in einem Satz |

Kleine Unstimmigkeiten in der Perspektive sind kein Problem. Was in 3D nicht aufgeht, gleicht die Entwicklung aus und hält sich an die Stimmung.

## Ein Raum

Leg alles in einen Ordner, benannt nach dem Raum. Das Wichtigste steht oben:

| Was | Form | Wie genau |
|---|---|---|
| **Gesamtbild** | SVG oder PNG, 16:9, mindestens 1920 × 1080, ohne Figuren | fertig in Farbe und Licht. Daran messen wir das Ergebnis |
| **Beschreibung** | die [Vorlage Prosa-Beschreibung](../../../docs/architektur/autoren-workflow.md#vorlage-prosa-beschreibung) | was man anklicken kann und was dann geschieht |
| **Licht in Worten** | zwei Sätze | „Die Abendsonne kommt durch das runde Fenster. Die Lampe brennt noch nicht.“ |
| Bild je Lichtstand | wie das Gesamtbild | nur, wenn sich das Licht ändert, etwa Dämmerung und Abend |
| Maßstab | dasselbe Bild mit Vita, einmal vorn, einmal hinten | eine Silhouette genügt |
| Grundriss | Skizze von oben, auch als Foto vom Papier | Türen, Fenster, Möbel, wo Vita gehen darf. Grob reicht |
| Wichtige Dinge einzeln | vorn und schräg oder von der Seite | alles, was man anklickt oder was besonders aussieht. Jeder Zustand einmal |
| Farben | fünf Farbfelder im Bild | hellste Wand, dunkelste Wand, Möbel, Lichtquelle, Leuchtakzent |
| Hinter dem Bild | ein Satz | Was sieht man durch Fenster und offene Türen? |

Sätze beim Ansehen schreibst du nur wortgenau auf, wenn sie feststehen. Den Rest schlägt die Entwicklung vor, das Testing prüft ihn.

### Gut und schlecht

| Schlecht | Warum | Gut |
|---|---|---|
| „Ein gemütliches Labor.“ | passt auf hundert Räume | „Ein enges Labor. Drei Kerzen auf dem Tisch, das Regal dahinter liegt fast im Dunkeln. Es riecht nach kaltem Rauch.“ |
| „Der Tisch ist groß.“ | groß gegen was? | „Der Tisch geht Vita bis zur Hüfte und ist so lang wie ein Bett.“ |
| Raumbild mit Figuren davor | verdeckt, was wir bauen müssen | Raum leer, Figuren in einem zweiten Bild |
| „Licht von überall“ | dann gibt es keine Schatten und keine Tiefe | „Licht nur vom Ofen links. Die rechte Ecke ist dunkel, dort liegt der Schlüssel.“ |
| „Der Schrank geht auf.“ | wann, wie weit, was ist drin? | „Benutzt man den Hebel, schwingt die linke Schranktür halb auf. Man sieht zwei leere Flaschen.“ |

## Eine Figur

Die [Figurendatei](../../../docs/creative/figuren/) mit Charakter und Aussehen kommt zuerst. Dann gibt es zwei Wege:

- **Du zeichnest:** Ansicht von vorn, von der Seite und von hinten in gleicher Größe, dazu ein Bild neben Vita und die Leuchtfarbe. Schreib auf, welche Gesten eine Szene braucht. Stilregeln: [Figuren-Styleguide](../../../docs/creative/guides/figuren-styleguide/README.md).
- **Du lieferst ein fertiges 3D-Modell:** ein Ordner oder eine ZIP-Datei mit vier Dateien, benannt wie die Kennung der Figur. Eine fünfte für die feine Fassung ist freiwillig.

```
meine-figur/
  meine-figur.glb         Modell mit Skelett und Bewegungen
  meine-figur-fein.glb    freiwillig: dieselbe Figur mit mehr Dreiecken
  figur.json              Größe, Blick, schwingender Stoff
  materialien.json        Farben und was leuchtet
  steckbrief.json         Name, Leuchtfarbe, Bewegungen
```

**Eine Fassung genügt.** Sie steht dann im Spiel in beiden Einstellungen, Normal und Fein. Die feine hat dasselbe Skelett und dieselben Materialnamen, nur mehr Dreiecke. Höchstens so viele dürfen es sein:

| Rolle | normal | fein (freiwillig) |
|---|---|---|
| Spielfigur | 150.000 | 300.000 |
| wichtige Figur | 100.000 | 250.000 |
| Nebenfigur | 75.000 | 150.000 |

Die Rolle legt die Entwicklung fest. Eine neue Figur zählt als Nebenfigur. Mehr dazu: [Eine oder zwei Fassungen?](../../../docs/creative/guides/figur-im-licht-ansehen.md#eine-oder-zwei-fassungen)

Prüf das Modell vorher selbst: [in den Figurenraum ziehen](../../../docs/creative/guides/figur-im-licht-ansehen.md) und auf die Ampel schauen. Regeln: [Vertrag](../vertrag/figur.md#gelieferte-figuren). Was der Import daraus macht: [Figuren-Import](../figuren-import.md).

Hilfreich, aber nicht nötig: eine freie Hand zum Greifen, Füße, die beim Gehen nicht rutschen, und die Geste, die eine Szene braucht. Im Spiel sind alle Figuren dunkel, nur Augen und kleine Dinge leuchten. Je besser Vita jemanden kennt, desto mehr Zeichnung sieht man.

## Ein Gegenstand

- eine Ansicht, bei ungewöhnlichen Formen eine zweite von der Seite
- Größe in Zentimetern
- der Satz beim Ansehen
- woraus er besteht: Glas, Kupfer, Papier
- wo er liegt, bevor man ihn nimmt

Im Inventar dreht sich der Gegenstand und lässt sich groß ansehen. Die Rückseite sieht man also auch.

## Eine Zwischensequenz

Eine Bildfolge wie im Storyboard. Zu jedem Bild ein Satz zu Bewegung und Ton:

> Bild 3: Die Mutter hält Vita die Box hin. Die Kamera steht nah bei den Händen. Man hört nur den Wind.

- Schreib dazu, **wann** die Szene beginnt und was danach anders ist.
- Die Kamera fährt ruhig oder schneidet. Hektische Fahrten bauen wir nicht.
- Die Szene läuft im Spiel, nicht als Film. Du kannst dir also wünschen, was nur mit der Maus geht: Der Blick folgt den Spielern ein wenig.

## Was danach passiert

1. Die Entwicklung baut den Raum grau. Rätsel und Wege sind sofort spielbar.
2. Du spielst ihn: Stimmen Anordnung und Größe? Jetzt ist Ändern billig.
3. Hülle, Möbel und Licht kommen dazu. Du vergleichst mit deinem Bild und schreibst eine [Rückmeldung](02-spielen-und-pruefen.md#eine-brauchbare-rückmeldung).
4. Was die Entwicklung ergänzt hat, steht im Pull Request.
