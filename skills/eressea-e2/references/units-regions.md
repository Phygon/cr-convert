# Einheiten, Parteien, Regionen, Meldungen

Quelle: Eressea-Wiki (wiki.eressea.de) und CR-Format. Stand: aktuelle Saison.

## Parteien

`PARTEI` = eine Partei (Spieler-Fraktion). `Typ` ist die Rasse
(Meermenschen, Elfen, …), `Anzahl Personen` die Gesamtstärke,
`heroes`/`max_heroes` die Helden-Zahl und ihr Limit, `Magiegebiet`
die gewählte Schule, `Punkte` der Score. `typprefix` steht bei
der Partei und ihren Einheiten (`racePrefix`).

## Einheiten

`EINHEIT`: `Typ` = Rasse, `typprefix` = Präfix der Partei
(z. B. `Nebel`), `Anzahl` = Personen, `Burg`/`Schiff` = ID des
Orts, `Kampfstatus`, `weight`, `Aura`/`Auramax`, `bewacht`.
`TALENTE` sind `{name, points, level}` — Punkte und
Stufe. `GEGENSTAENDE` sind Bestände `{name, count}`. `COMMANDS`
sind die Befehle der Vorrunde, keine Ergebnisse.

Welche Felder auch bei fremden Einheiten stehen und wie `silber`,
`folgt` und die Gewichte zu lesen sind: Skill `eressea-cr-format`.

`bewacht` = die Einheit bewacht die Region. `hp` =
Gesundheits-Status als String, abgeleitet aus dem Verhältnis
aktueller zu maximaler HP: < 50 % `schwer verwundet`, < 75 %
`verwundet`, < 99 % `erschöpft`, > 150 % `stark`, > 200 %
`sehr stark`; volle HP → kein Tag. `hunger` = hungernde Einheit
(Flag), `gruppe` = Gruppen-ID, `wahrerTyp` = wahre Rasse bei
Verkleidung (sonst gilt `Typ`).

## Regionen

`REGION x y [plane]`: `Terrain` ist der deutsche Name (Ozean,
Sumpf, Ebene, Wüste, Wald, Hochland, Berge, Gletscher, Vulkan,
Halle, Nebel, …). `plane` 0 ist die Standard-Ebene. Die
Zahlen (`Bauern`, `Pferde`, `Silber`, `Unterh`, `Rekruten`,
`Lohn`, …) haben eigene Felder (Skill `cr-convert`). Was davon
sichtbar ist, hängt vom `visibility`-Tag ab (Skill
`eressea-cr-format`).
`GRENZE` sind Grenzen zu Nachbarn (`typ` Straße etc.,
`richtung`, `prozent`), `PREISE` die lokalen Kaufpreise,
`DURCHREISE`/`DURCHSCHIFFUNG` nennen die Einheiten bzw. Schiffe,
die in dieser Runde durchgereist sind.

## Meldungen

`MESSAGE`: `section` (z. B. `events`), `type`, `text` aus
`rendered`. Das ist die Ergebnis-Seite einer Runde — `COMMANDS`
in den Einheiten dagegen sind die Erteilten Befehle.
