# Enden und Hinweise

Woran der Spieler einen Homunkulus und den Preis der Splitter merken kann, und wie das Spiel endet.

## Hinweise auf Homunkuli

Figuren sind Silhouetten. Der Umriss eines Homunkulus ist gleich. Hinweise laufen über die übrigen Kanäle:

| Kanal | Möglicher Hinweis | Umsetzung |
|---|---|---|
| Leuchtfarbe | wandert bei allen Richtung Gold, je leerer sie sind. Homunkuli sind immer Gold *(Fabian, 2026-12-13, EN-01, OP-91)* | anderes Figuren-SVG oder CSS-Klasse |
| Glanzpunkt im Auge | fehlt *(Fabian, 2026-12-13, EN-01)* | eigene SVG-Variante |
| Gang | alle Homunkuli haben denselben `WALK_STYLE` | Laufstil in JSON |
| Dialog | Fakten stimmen, Gefühl fehlt. Sätze wiederholen sich. Gewohnheiten fehlen. | Dialog-JSON |
| Verhalten | steht am falschen Ort, isst nicht, ist nachts wach | Raum-JSON |
| Umgebung | Tiere fliehen, Licht flackert | Raum-SVG |
| Gegenstände | ein persönlicher Gegenstand fehlt | Gegenstand-JSON |
| Material | [Vita](../../figuren/vita/vita.md) spürt am Material etwas „Falsches“ (Nährschlamm, Splitter-Kern) | Dialog, Beschreibungstext |
| Zitat | das Kapitelzitat liest sich beim zweiten Durchgang neu *(Fabian)* | Kapitel-JSON |

Neu durch Weltlore 9 (**Vorschlag, KI**): Ein Homunkulus wünscht sich die Erinnerungen der Person. Er weiß also, was passiert ist, aber nicht, wie es sich angefühlt hat. Und er brennt schnell aus: Je länger er lebt, desto auffälliger wird er.

### Offen

- **EN-01** Welche Kanäle? Entschieden: Dialog und Gang bei allen Homunkuli, dazu ein Bildhinweis *(Fabian, aus einem KI-Vorschlag, 2026-12-12)*. Bildhinweis: kein Glanz im Auge und die Leuchtfarbe. Je leerer jemand ist, desto mehr geht seine einzigartige Farbe auf dem Farbspektrum Richtung Gold. Homunkuli sind immer Gold. Die Silhouette bleibt gleich, nur die individuelle Farbe ändert sich, z. B. die der Augen *(Fabian, 2026-12-13, OP-91)*.
- **EN-02** Wie subtil? Entschieden: Erst kaum merkbar, mit jedem Kapitel deutlicher *(Fabian, aus einem KI-Vorschlag, 2026-12-12)*.
- **EN-03** Gibt es einen Moment, der die Regel lehrt? Entschieden: an [Domus Lignum](../../figuren/domus-lignum-hausmeister/domus-lignum-hausmeister.md) (Hausmeister). Im Teil mit [Regina Aurum](../../figuren/regina-aurum-zimmerpartnerin/regina-aurum-zimmerpartnerin.md) (Zimmerpartnerin), dem Fall ihres Bruders [Sonorum Penna](../../figuren/sonorum-penna-bruder-der-zimmerpartnerin/sonorum-penna-bruder-der-zimmerpartnerin.md), findet man nur Anzeichen. Das komplette Verständnis kommt erst mit dem Werwolf-Fall *(Fabian, 2026-12-13)*.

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
- **Fremder Text:** So meldet sich das [Wesen](../../figuren/das-wesen/das-wesen.md) bei Vita. Mit jedem benutzten Splitter wird der Text lesbarer. Anfangs hält sie ihn für eigene Gedanken, in Kapitel 3 spricht es offen *(Fabian, aus einem KI-Vorschlag, 2026-12-22, EN-23)*. Im Labor (K3-R01) rät es ihr als Stimme im Kopf, für jeden lesbar. Woran man die Lügen erkennt: Mit „dir“ sagt es die Wahrheit, mit „wir“ lügt es *(Fabian, 2026-12-27)*.

Offen: **EN-22** Ab wann kann Vita das Angebot nicht mehr ablehnen? Teilantwort: wenn sie zu viele Splitter benutzt hat *(Fabian, 2026-12-12)*, ein gemeinsamer Wert aus Splittern und nicht Geretteten, ist er zu hoch, ist „Dem Vater vertrauen“ ausgegraut *(Fabian, 2026-12-12, OP-76)*.

## Was aus den nicht Geretteten wird

*(Fabian, aus einem KI-Vorschlag, 2026-12-27)*, die Sätze von Honor, Dominae, Plus und Placere für die Feier seit 2026-12-22. Die sechs Homunkuli sagen auf der Jahresabschlussfeier (Kapitel 1) je einen Satz. In Kapitel 2 begegnet Vita jedem einmal kurz im Vorbeigehen. In Kapitel 3 (K3-R03) stehen nur Dominae, Honor und Fortuna an den Stationen und fragen: „Wohin gehst du?“

| Homunkulus | Jahresabschlussfeier | Kapitel 2 |
|---|---|---|
| [Honor Plumbum](../../figuren/honor-plumbum-mitschueler/honor-plumbum-mitschueler.md) (Mitschüler) | „Danke für deine Hilfe damals. Sie war hilfreich.“ | Er lobt Vita. Sie wartet auf die Punkte, es kommen keine. |
| [Dominae Feroces](../../figuren/dominae-feroces-klassenclown/dominae-feroces-klassenclown.md) (Klassenclown) | „Das Wetter ist heute sehr Digga. Kein Cap auf dem Kopf.“ | Er erzählt denselben Witz zweimal hintereinander. |
| [Fortuna Cuprum](../../figuren/fortuna-cuprum-schueler-mit-schulden/fortuna-cuprum-schueler-mit-schulden.md) (Schüler mit Schulden) | „Hier, was ich dir schulde. Ich habe verloren. Das ist in Ordnung.“ | „Wetten? Nein. Man könnte verlieren.“ |
| [Semper Filum](../../figuren/semper-filum-freund-des-verletzten/semper-filum-freund-des-verletzten.md) (Freund des Verletzten) | „Cautus Corium. Verletzt in Woche sechs. Es geht ihm gut, nehme ich an.“ | [Cautus Corium](../../figuren/cautus-corium-verletzter-schueler/cautus-corium-verletzter-schueler.md) (verletzter Schüler) sitzt allein am Tisch. Semper sitzt zwei Tische weiter und lächelt. |
| [Plus Argentum](../../figuren/plus-argentum-schulbully/plus-argentum-schulbully.md) (Schulbully) | „Es war mir ein Vergnügen. Auf Wiedersehen. Wie heißt du?“ | Er hält eine Tür auf, obwohl niemand kommt: „Nach Ihnen.“ |
| [Placere Mel](../../figuren/placere-mel-schleimer/placere-mel-schleimer.md) (Schleimer) | Vita: „Mir geht es nicht gut.“ Er: „Nicht gut. Haha. Nicht gut.“ | Er lacht erst, wenn alle anderen fertig sind. |

**Vorschlag (KI):** Die Begegnungen in Kapitel 2 liegen vor dem Werwolf-Fall (Semester 4, Woche 9), damit dort niemand die sechs für Verdächtige hält.

| Nicht mehr da | Woran man es merkt |
|---|---|
| [Venia Argilla](../../figuren/venia-argilla-armes-maedchen/venia-argilla-armes-maedchen.md) (armes Mädchen) | Ihr Platz ist leer, und kein Lehrer liest ihren Namen mehr vor *(Fabian, aus einem KI-Vorschlag, 2026-12-22)*. |
| [Salus Herba](../../figuren/salus-herba-schueler-mit-kranker-mutter/salus-herba-schueler-mit-kranker-mutter.md) (Schüler mit kranker Mutter) | In Semester 2 kommt ein Päckchen seiner Mutter *(Fabian, aus einem KI-Vorschlag, 2026-12-23)*. In Kapitel 2 liegt noch ein Brief von ihr an ihn in der Post, ungeöffnet. |
| [Gloria Vitrum](../../figuren/gloria-vitrum-ehrgeiziger-mitschueler/gloria-vitrum-ehrgeiziger-mitschueler.md) (ehrgeiziger Mitschüler) | Nach einer Frage im Unterricht entsteht eine Pause, in der er sich sonst gemeldet hätte. Dann sagt jemand: „Der ist heilig geworden.“ |
| [Regina Aurum](../../figuren/regina-aurum-zimmerpartnerin/regina-aurum-zimmerpartnerin.md) (Zimmerpartnerin) | Ihre Statue steht in Kapitel 3 neben der ihres Bruders *(Fabian, 2026-12-11)*. Ihr Bett im Zimmer ist glatt gemacht, und niemand Neues zieht ein. |

## Die Enden

- **Zwei Enden, kein Kampf.** *(Treffen)* Keine Zwischenstufen *(Fabian, 2026-12-13, EN-07)*.
- **Midas ist das schlechte Ende.** Alles wird zu Gold, die ganze Zivilisation. Vita ist so reich wie versprochen, in einer Welt ohne Menschen. *(Benedict, EN-06)* Vita und das Wesen teilen sich den Körper und beeinflussen gegenseitig ihre Persönlichkeit. Das Wesen hat nur einen Ausbreitungstrieb und sonst nichts. Darum behält Vita ihre Persönlichkeit größtenteils, ergänzt um den Ausbreitungsgedanken *(Fabian, 2026-12-13)*. Mit Vita als Wirt bekommt das fast aufgebrauchte Wesen neue Kraft, ihre Seele ist durch die Splitter schon mit ihm verwoben *(Fabian, aus einem KI-Vorschlag, 2026-12-13, OP-93)*.
- **Midas ist der Ausbruch:** Das Wesen bekommt Vita als Wirt und verschlingt die Welt. Im guten Ende verhindert das der letzte Wunsch von [Cognitio Gutta](../../figuren/cognitio-gutta-professor/cognitio-gutta-professor.md) (der Professor) *(Fabian, aus einem KI-Vorschlag, 2026-12-22, KI-12)*. Man sieht das Wesen nie direkt, im Midas-Ende spürt man es durch Vita *(Fabian, aus einem KI-Vorschlag, 2026-12-22, FG-11)*.
- **Auslöser für Midas:** zu wenige Gerettete, oder Vita nimmt das Angebot an. *(Benedict, EN-18)* Oder Vita hat zu viele Splitter benutzt, dann ist ihre Seele zu stark mit der des Wesens verwoben, und das gute Ende geht nicht. *(Fabian, 2026-12-12)* Beides zählt als ein Wert, dann ist „Dem Vater vertrauen“ ausgegraut *(OP-76)*.
- **Warum Gerettete zählen:** Jeder Homunkulus wird über seinen Splitter-Kern Teil des Wesens. Jeder Gerettete ist ein Stück weniger, um das es wächst. *(Fabian, Weltlore 9)*
- **Das Angebot** macht immer der Professor. Keine Lüge, nur eine Halbwahrheit. *(Benedict, EN-15)* Er bietet ewiges Leben mit unendlicher Macht, indem Vita sich mit dem Meteor verbindet, statt Reichtum für Seele und Splitter. [Assentior Atramentum](../../figuren/assentior-atramentum-vitas-vater/assentior-atramentum-vitas-vater.md) (Vitas Vater) stellt sich dagegen. *(Fabian, 2026-12-12, OP-36, **Benedict mitsehen**)* Ablauf: [kapitel-3.md](kapitel-3.md#7-finale-am-meteor).
- **Die Wahl** *(Treffen, 2026-12-13)*: Der Spieler entscheidet zwischen zwei Welten. *Midas:* Alles ist vergoldet, aber es gibt keine Menschen und Wesen mehr, die diesem Gold einen Sinn verleihen können. *Ernte:* Alles vom Meteor Aufgewertete, worauf die ganze Gesellschaft gebaut ist, zerfällt. Aber die Menschen und Wesen sind da, die ihrem Leben einen Sinn verleihen können. Sie beschließen, wieder auf dieses Niveau zu kommen, diesmal aus eigener Kraft, ohne Hilfe einer fremden, unbekannten Macht.
- **Ernte (gutes Ende):** Vita vertraut dem Vater und lehnt ab *(Fabian, 2026-12-12)*. Alles vom Meteor Aufgewertete zerfällt, die Menschen bauen aus eigener Kraft neu auf *(Treffen, 2026-12-13)*. Ersetzt „alle sind ärmer, die Zivilisation muss sich neu aufstellen“. Es zerfällt alles, was der Meteor gemacht hat, auch das Gold der Toten und die Replika der Heiligen *(Fabian, 2026-12-13, OP-92)*. Ersetzt „das Gold zerfällt nicht“ (OP-79). Auslöser: Der Meteor ist fast aufgebraucht. Lehnt Vita ab, bietet sich der Professor selbst als Wirt an. Beim Übernehmen ist seine Seele noch stark genug für einen letzten Wunsch: Alles, was durch den Meteor entstanden ist, soll rückgängig gemacht werden. Wirklich alles, auch Vita, denn sie existiert durch den Meteor. Vita sieht, wie die Stadt zu Staub zerfällt und langsam ihre Hand. Dann begreift sie es und redet ein letztes Mal mit ihrem Vater *(Fabian, 2026-12-13)*. Ersetzt „der Professor wird zu Gold“ (OP-75). Abspann: Der Vater und die Geretteten bauen neu auf. Mit dem Gold verlieren [Gründerfamilie](../../figuren/gruenderfamilie/gruenderfamilie.md) und Regierung ihre Macht *(Fabian, aus einem KI-Vorschlag, 2026-12-13, OP-92)*. Das Ende heißt *Ernte* *(Fabian, 2026-12-13, ersetzt *Erwachen* aus OP-81)*.
- **Hinweis auf das andere Ende (EN-08)** *(Fabian, aus einem KI-Vorschlag, 2026-12-27)*: Im Midas-Ende gibt es nur eine Andeutung. Mitten im Gold singt eine Stimme die letzte Zeile aus dem Gedicht des Vaters, „und halte noch seine Hand“, und bricht ab.
- **Abspann** *(Fabian, aus einem KI-Vorschlag, 2026-12-27)*: Er zeigt in beiden Enden, wer gerettet wurde, als Reihe von Silhouetten. In *Ernte* bauen die Geretteten mit auf, die anderen fehlen als leere Umrisse. In *Midas* sind alle golden, nur bei den Geretteten leuchtet noch kurz die eigene Farbe.

**W-05** (Midas ohne Vitas Wunsch) ist beantwortet: Ist „Dem Vater vertrauen“ ausgegraut, bleibt Vita nur das Annehmen *(Fabian, 2026-12-12, OP-76)*.

### Offen

| ID | Frage |
|---|---|
| EN-05, EN-14 | Was passiert im guten Ende? Teilantwort: Alles vom Meteor Aufgewertete zerfällt, die Menschen bauen aus eigener Kraft neu auf *(Treffen, 2026-12-13)*. Name: *Ernte* *(Fabian, 2026-12-13)*. Auch das Gold der Toten und die Replika zerfallen *(Fabian, 2026-12-13)*. Abspann: Der Vater und die Geretteten bauen neu auf. Mit dem Gold verlieren Gründerfamilie und Regierung ihre Macht *(Fabian, aus einem KI-Vorschlag, 2026-12-13, OP-92)*. |
| EN-15 | Ablauf der Finalszene steht *(Fabian, 2026-12-12)*, siehe [kapitel-3.md](kapitel-3.md#7-finale-am-meteor). Man lehnt ab, indem man dem Vater vertraut. |
| EN-16 | Entschieden: Schattentheater aus Standbildern mit Text, wie das Intro. Bei Midas werden die Silhouetten golden *(Fabian, aus einem KI-Vorschlag, 2026-12-12)*. Beide Enden zeigen, wer gerettet wurde, siehe oben *(Fabian, aus einem KI-Vorschlag, 2026-12-27)*. |
| EN-19 | Wie funktioniert das Werwolf-Kapitel? |
| OP-12 | beantwortet: Midas verschlingt alles Leben. Gutes Ende: Regierung gestürzt, Tresor geöffnet, der Professor wird zu Gold *(Fabian, 2026-12-12, OP-75, OP-79)*. Ersetzt: Der Professor macht als Wirt alles rückgängig, was der Meteor gemacht hat *(Fabian, 2026-12-13)*. |

## Folgen für das Projekt

Was die Engine dafür braucht: [meta/engine-bedarf.md](../../meta/engine-bedarf.md). Spieltest (EN-13, Vorschlag): Zwei Personen außerhalb von Creative spielen den ersten Prototyp und sagen danach, wer ihnen seltsam vorkam.
