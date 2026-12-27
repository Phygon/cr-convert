# Schiffe und Flotten

Quelle: Eressea-Wiki (wiki.eressea.de). Stand: aktuelle Saison.

`SCHIFF` = ein Schiff. `Anzahl` > 1 heißt **Konvoi**: mehrere
Schiffe desselben Typs unter einem Kommando (Boote bilden keine
Konvois). `Kapitaen` ist die ID der Kapitänseinheit; sie ist
die erste Einheit an Bord und kommandiert das Schiff.
`Groesse` ist das Bauholz des Typs, **nicht** die Kapazität.
`capacity`, `cargo` und `speed` stehen nur bei eigenen Schiffen;
`capacity` und `cargo` sind Hundertstel GE (Tabelle × 100).
`Schaden` ist Prozent (100 = gesunken). `Kueste` (0=NW, 1=NO,
2=O, 3=SO, 4=SW, 5=W) gibt die Küste an, an der das Schiff liegt;
abgelegt wird in diese Richtung und ihre Nachbarn.

| Typ | Reichweite | Kapazität (GE) | Bauholz |
|---|---|---|---|
| Boot | 2 | 50 | 5 |
| Langboot | 3 | 500 | 50 |
| Drachenschiff | 5–7* | 1000 | 100 |
| Karavelle | 5 | 3000 | 250 |
| Trireme | 7 | 2000 | 200 |
| Galeone | 5 | 20000 | 2000 |

\* Drachenschiff: 5, +1 ab Segeln 6, +2 ab 18, +3 erst ab 54.
Konvois werden mit `GIB … SCHIFF` gebildet; die Reichweite ist
die des Typs, Kapazität und Schaden skalieren mit der Anzahl.
Einheiten auf Schiffen haben ein `Schiff`-Feld mit der Schiff-ID.
