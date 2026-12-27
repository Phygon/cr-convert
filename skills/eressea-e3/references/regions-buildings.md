# Regionen, Burgen und Wirtschaft in E3

Quelle: Magellan (gamebinding `e3a`: E3ASpecificStuff,
E3AGameSpecificRules). Stand: E3-Regeln eingefroren (Spielende 11.08.2019).

## Regionsbesitz: Wache statt BEWACHE

Die Partei mit der größten Burg **oder Wache** in einer
Region ist Eigentümerin. Eine Wache/Wachturm schlägt eine
Grundmauer jeder Größe. Eigene Regionen gelten de facto als
bewacht — auch ohne `BEWACHE` und ohne bewaffnete Einheiten.

Neues Gebäude **Wache** (`MACHE Wache`): 1 Holz pro
Größenpunkt, Bautalent 1 (Gerüst) bzw. 2 (Wachstube/Wachturm).
Größen: 1–4 Gerüst, 5–9 Wachstube, 10 Wachturm. (CR-Typnamen
laut Magellan: `Wachstube`/`Wachturm`.) Burgstufen: Grundmauern,
Befestigung, Turm, Burg, Festung, Zitadelle (kein Handelsposten
wie in E2); die Wache ist ein eigenes Gebäude. Baumaterial/Holz-
und Steinreihen wie im Wiki.

## Steuern und Moral

Der Eigentümer der größten Burg/Wache bekommt jede Woche
Steuern: `min(Burg-Satz, Moral/2)` Prozent des Regionssilbers
(Burg-Sätze: Wachstube 0,5 %, Wachturm/Befestigung 1 %, Turm 2 %,
Burg 3 %, Festung 4 %, Zitadelle 5 %; Moral/2 = 0,5 % pro
Punkt). In der Trauerwoche ist die Steuer 0. Steuern werden vor dem `ARBEITE`-Befehl gezahlt;
Regionsbesitz wird danach neu bestimmt.

- Moral 0–10; Startmoral 1. Im CR nur bei E3-Regel (`rule_region_owners`):
  `morale`-Tag in der `REGION`, `owner`-Tag mit der Partei-ID des
  Eigentümers, `1;mourning` in der Trauerwoche (dort ist `Lohn` = 10).
  Alle drei sind numerische Tags und landen im Converter generisch
  in `tags` der Region (`tags.morale`, `tags.owner`, `tags.mourning`).
  In E2-Reports kommen diese Tags nicht vor. Herrscherwechsel → Moral 0,
  `GIB KOMMANDO` oder Wechsel in dieselbe Allianz → nur −2.
- Folgerunde nach Wechsel: **Trauerwoche** — Bauern arbeiten
  nur das Nötigste (10 Silber/Bauer), keine Steuern; im NR
  „trauernd“ markiert.
- Regionen ohne Herrscher verlieren 1 Moralpunkt pro Runde;
  unter gleichem Eigentümer steigt Moral alle paar Runden
  um 1 (max. 10). Halblinge beeinflussen die Moral stärker.
- Moraltexte im NR: 0 aufständisch, 1 wütend, 2 zornig,
  3 unruhig, 4 gleichgültig, 5 entspannt, 6 zufrieden,
  7 glücklich, 8 treu, 9 ergeben, 10 unterwürfig.

## Marktplatz (statt Handel/Kräuterkunde)

Neues Gebäude, ersetzt Handel und Kräuterkunde. Größe 10
(1 Holz + 1 Stein pro Punkt), Burgenbau 3, Unterhalt
200 Silber pro Runde. Liefert Kräuter und Luxusgüter in der
Region und den 6 Nachbarregionen (Ozeane geben nichts).
Nur Kauf, kein Verkauf; ein Marktplatz pro Partei und
Region. Kräuter verrotten nicht; beide sind Zauberzutaten.

## Gebäude-Unterhalt (E3)

`BEZAHLE NICHT` stellt Unterhalt und Funktion für eine Woche
ab. Kein zweiter Versuch mehr: neu errichtete Gebäude kosten
in der Bauwoche keinen Unterhalt, unbezahlt funktionierende
Gebäude funktionieren einfach nicht — Einstürzen wurde
deaktiviert. Leuchttürme brauchen keine Wahrnehmung mehr.
Gebäudebesitzer müssen `GIB` oder `VERLASSE` geben, bevor
sie sich bewegen können.

## Gelände (Bauernzahlen)

Ebene/Wald 4000, Hochland 2300, Sumpf 1200, Berg 600,
Vulkan 400, Wüste 400, Gletscher 150. Kavallerie möglich:
Ebene, Hochland, Wüste.
