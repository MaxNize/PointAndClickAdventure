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

- **EN-01** Welche Kanäle nutzen wir? Vorschlag: Dialog und Gang für alle, dazu ein visueller Hinweis.
- **EN-02** Wie subtil? Vorschlag: Der erste Austausch ist kaum zu merken, der letzte fast offensichtlich.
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

Offen: **EN-22** Ab wann kann Vita das Angebot nicht mehr ablehnen? **EN-23** Wie zeigen wir die Telepathie des Wesens (Vorschlag: fremder Text, mit jedem Splitter lesbarer)?

## Die Enden

- **Zwei Enden, kein Kampf.** *(Treffen)*
- **Midas ist das schlechte Ende.** Alles wird zu Gold, die ganze Zivilisation. Vita ist so reich wie versprochen, in einer Welt ohne Menschen. *(Benedict, EN-06)*
- **Auslöser für Midas:** zu wenige Gerettete, oder Vita nimmt das Angebot an. *(Benedict, EN-18)*
- **Warum Gerettete zählen:** Jeder Homunkulus wird über seinen Splitter-Kern Teil des Wesens. Jeder Gerettete ist ein Stück weniger, um das es wächst. *(Fabian, Weltlore 9)*
- **Das Angebot** macht immer der Professor: unvorstellbarer Reichtum für Vitas Seele und ihre Splitter. Keine Lüge, nur eine Halbwahrheit. *(Benedict, EN-15)*
- **Ernte** als gutes Ende ist ein Vorschlag (EN-14): Alles transmutierte Gold zerfällt, auch der Meteor. Die Zivilisation ist arm, aber alle leben.

**Vorschlag (KI) zu W-05** (Midas ohne Vitas Wunsch): Mit genug Homunkuli (Hive Mind) ist das Wesen stark genug, Vita zu überwältigen und durch sie zu wünschen. *(aus den Logiklücken der Weltlore)*

**Vorschlag (KI) zur Ernte, neu durch die Weltlore:** Zerfällt alles Gold, zerfällt auch der Tresor der Gründerfamilie. Ihre Macht ist weg, und die Goldkörper der Opfer werden wieder sichtbar als das, was sie waren. Ob sie zurückkommen, ist offen: Laut Weltlore sind sie tot.

### Offen

| ID | Frage |
|---|---|
| EN-05, EN-14 | Was passiert im guten Ende? Ist es Ernte? |
| EN-07 | Nur zwei Enden oder Zwischenstufen? Vorschlag: zwei, die Zahl der Geretteten ändert Details im Epilog. |
| EN-08 | Erfährt der Spieler im schlechten Ende, dass es ein anderes gibt? |
| EN-15 | Ablauf der Finalszene, wie man ablehnt. Vorschlag: Vita hält etwas ohne Geldwert hin, das Geschenk eines Freundes oder den Brief. |
| EN-16 | Wie zeigen wir die Enden? Vorschlag: Schattentheater aus Standbildern, wie das Intro. |
| EN-19 | Wie funktioniert das Werwolf-Kapitel? |
| OP-12 | Was passiert mit der Gründerfamilie und dem Professor in den Enden? |

## Folgen für das Projekt

Was die Engine dafür braucht: [meta/engine-bedarf.md](../../meta/engine-bedarf.md). Spieltest (EN-13, Vorschlag): Zwei Personen außerhalb von Creative spielen den ersten Prototyp und sagen danach, wer ihnen seltsam vorkam.
