# Enden und Hinweise

Woran der Spieler einen Homunkulus und den Preis der Splitter merken kann, und wie das Spiel endet.

## Hinweise auf Homunkuli

Figuren sind Silhouetten. Der Umriss eines Homunkulus ist gleich. Hinweise laufen über die übrigen Kanäle:

| Kanal | Möglicher Hinweis | Umsetzung |
|---|---|---|
| Leuchtfarbe | wird zur Farbe des Meteors, verblasst oder fehlt | anderes Figuren-SVG oder CSS-Klasse |
| Glanzpunkt im Auge | fehlt | eigene SVG-Variante |
| Gang | alle Homunkuli haben denselben `WALK_STYLE` | Laufstil in JSON |
| Dialog | Fakten stimmen, Gefühl fehlt. Sätze wiederholen sich. Gewohnheiten fehlen. | Dialog-JSON |
| Verhalten | steht am falschen Ort, isst nicht, ist nachts wach | Raum-JSON |
| Umgebung | Tiere fliehen, Licht flackert | Raum-SVG |
| Gegenstände | ein persönlicher Gegenstand fehlt | Gegenstand-JSON |
| Material | Vita spürt am Material etwas „Falsches“ (Nährschlamm, Splitter-Kern) | Dialog, Beschreibungstext |
| Zitat | das Kapitelzitat liest sich beim zweiten Durchgang neu *(Fabian)* | Kapitel-JSON |

Neu durch Weltlore 9 (**Vorschlag, KI**): Ein Homunkulus wünscht sich die Erinnerungen der Person. Er weiß also, was passiert ist, aber nicht, wie es sich angefühlt hat. Und er brennt schnell aus: Je länger er lebt, desto auffälliger wird er.

### Offen

- **EN-01** Welche Kanäle? Entschieden: Dialog und Gang bei allen Homunkuli, dazu ein Bildhinweis, z. B. kein Glanz im Auge *(Fabian, aus einem KI-Vorschlag, 2026-12-12)*. Welcher Bildhinweis genau, ist offen.
- **EN-02** Wie subtil? Entschieden: Erst kaum merkbar, mit jedem Kapitel deutlicher *(Fabian, aus einem KI-Vorschlag, 2026-12-12)*.
- **EN-03** Gibt es einen Moment, der die Regel lehrt? Vorschlag: eine Unterrichtsstunde mit einem Versuchs-Homunkulus (Ratte, Puppe). Wer sie hält, ist offen. Die Heilkunde-Professorin oder Gutta selbst bieten sich an.

## Wann gilt jemand als gerettet

*(Benedict, EN-04)*

- Kein Kapitel ist „normal“, jedes hat einen eigenen Aufbau.
- **unbewusst:** Durch eine kleine Tat rettet man jemanden, der sonst ersetzt würde.
- **direkt:** Man greift bewusst ein.
- **entlarven:** Im Werwolf-Kapitel findet man den versteckten Homunkulus.

Durch die Weltlore heißt Retten jetzt oft: verhindern, dass jemand sich leer betet oder mit Splittern leer wird. Denn wer ersetzt wird, ist tot. *(Deutung KI aus Weltlore 9 und 10)*

## Der Preis der Splitter

- Jeder Gebrauch kostet Seele. Dialogoptionen fallen weg. Irgendwann kann man Freunde nicht mehr retten. *(Benedict, EN-17)*
- Ein Splitter löst ein Rätsel sofort. Die Verlockung: Es geht einfach und schnell. *(Benedict, EN-20)*
- Warnzeichen erst kurz vor zu spät: graue Dialogoptionen ohne Erklärung, Schwindel nach dem Benutzen. *(Benedict, EN-21)*
- Bei Vita: Sie wird gefüllt, nicht geleert. Graue Optionen sind ersetzte Erinnerungen. *(Benedict, FG-15)*

Offen: **EN-22** Ab wann kann Vita das Angebot nicht mehr ablehnen? Teilantwort: wenn sie zu viele Splitter benutzt hat *(Fabian, 2026-12-12)*, ein gemeinsamer Wert aus Splittern und nicht Geretteten, ist er zu hoch, ist „Dem Vater vertrauen“ ausgegraut *(Fabian, 2026-12-12, OP-76)*. **EN-23** Wie zeigen wir die Telepathie des Wesens (Vorschlag: fremder Text, mit jedem Splitter lesbarer)?

## Die Enden

- **Zwei Enden, kein Kampf.** *(Treffen)*
- **Midas ist das schlechte Ende.** Alles wird zu Gold, die ganze Zivilisation. Vita ist so reich wie versprochen, in einer Welt ohne Menschen. *(Benedict, EN-06)*
- **Auslöser für Midas:** zu wenige Gerettete, oder Vita nimmt das Angebot an. *(Benedict, EN-18)* Oder Vita hat zu viele Splitter benutzt, dann ist ihre Seele zu stark mit der des Wesens verwoben, und das gute Ende geht nicht. *(Fabian, 2026-12-12)* Beides zählt als ein Wert, dann ist „Dem Vater vertrauen“ ausgegraut *(OP-76)*.
- **Warum Gerettete zählen:** Jeder Homunkulus wird über seinen Splitter-Kern Teil des Wesens. Jeder Gerettete ist ein Stück weniger, um das es wächst. *(Fabian, Weltlore 9)*
- **Das Angebot** macht immer der Professor. Keine Lüge, nur eine Halbwahrheit. *(Benedict, EN-15)* Er bietet ewiges Leben mit unendlicher Macht, indem Vita sich mit dem Meteor verbindet, statt Reichtum für Seele und Splitter. Der Vater stellt sich dagegen. *(Fabian, 2026-12-12, OP-36, **Benedict mitsehen**)* Ablauf: [kapitel-3.md](kapitel-3.md#7-finale-am-meteor).
- **Erwachen (gutes Ende):** Vita vertraut dem Vater und lehnt ab. Im erzählten Abspann wird die Regierung gestürzt, den Meteor zu nutzen ist verboten. Alle sind ärmer, die Zivilisation muss sich neu aufstellen. *(Fabian, 2026-12-12)* Der Widerstand öffnet den Tresor und zeigt allen die goldenen Toten. Das Gold zerfällt nicht *(Fabian, 2026-12-12, OP-79)*. Der Professor wird zu Gold *(OP-75)*. Das Ende heißt *Erwachen* *(Fabian, aus einem KI-Vorschlag, 2026-12-12, OP-81)*.

**W-05** (Midas ohne Vitas Wunsch) ist beantwortet: Ist „Dem Vater vertrauen“ ausgegraut, bleibt Vita nur das Annehmen *(Fabian, 2026-12-12, OP-76)*.

**Früherer Vorschlag (KI) zur Ernte, nicht übernommen (OP-79):** Zerfällt alles Gold, zerfällt auch der Tresor der Gründerfamilie. Ihre Macht ist weg, und die Goldkörper der Opfer werden wieder sichtbar als das, was sie waren. Ob sie zurückkommen, ist offen: Laut Weltlore sind sie tot.

### Offen

| ID | Frage |
|---|---|
| EN-05, EN-14 | Was passiert im guten Ende? Teilantwort: Regierung gestürzt, Meteor verboten, alle ärmer *(Fabian, 2026-12-12)*. Der Tresor wird geöffnet, das Gold zerfällt nicht (OP-79). Name: *Erwachen* (OP-81). |
| EN-07 | Nur zwei Enden oder Zwischenstufen? Vorschlag: zwei, die Zahl der Geretteten ändert Details im Epilog. |
| EN-08 | Erfährt der Spieler im schlechten Ende, dass es ein anderes gibt? |
| EN-15 | Ablauf der Finalszene steht *(Fabian, 2026-12-12)*, siehe [kapitel-3.md](kapitel-3.md#7-finale-am-meteor). Man lehnt ab, indem man dem Vater vertraut. |
| EN-16 | Entschieden: Schattentheater aus Standbildern mit Text, wie das Intro. Bei Midas werden die Silhouetten golden *(Fabian, aus einem KI-Vorschlag, 2026-12-12)*. |
| EN-19 | Wie funktioniert das Werwolf-Kapitel? |
| OP-12 | beantwortet: Midas verschlingt alles Leben. Gutes Ende: Regierung gestürzt, Tresor geöffnet, der Professor wird zu Gold *(Fabian, 2026-12-12, OP-75, OP-79)*. |

## Folgen für das Projekt

Was die Engine dafür braucht: [meta/engine-bedarf.md](../../meta/engine-bedarf.md). Spieltest (EN-13, Vorschlag): Zwei Personen außerhalb von Creative spielen den ersten Prototyp und sagen danach, wer ihnen seltsam vorkam.
