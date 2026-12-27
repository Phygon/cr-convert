---
name: eressea-e3
description: "Eressea 3 (E3, 'Das dritte Zeitalter', 2009–2019, ended) game-rule knowledge for interpreting archived E3 CR/NR data: primary/secondary races, four magic schools, new ship classes, Wache region ownership, taxes and morale, alliances. Load when E3 data has to be interpreted, not just parsed. Do not use for current E2 games — load eressea-e2 instead. Detail lives in references/ — read the relevant file, not all of them."
---

# Eressea 3 — Interpretation (historisch)

E3 („Das dritte Zeitalter“) war ein eigenes Spiel auf dem
Eressea-Server: Start 1. Juli 2009 mit 452 Parteien, Ende
11. August 2019 nach Auswertung 517. Designziele: weniger
Micromanagement, klarere Trennung der Rassen. Die Regeln sind
seit dem Ende eingefroren — E3-Daten sind Archiv, kein
Laufspiel. **E2-Regeln gelten nicht**, wo E3 unten abweicht.

Das CR-Format ist dasselbe wie bei E2 (gleiche Blöcke, gleiche
Grammatik), aber `Zeitalter` im `VERSION`-Block ist 3 (E2: 2) —
daran ist ein Report als E3 erkennbar. Auf `Spiel` ist kein
Verlass: der letzte Server-Stand schreibt auch bei E3 `Eressea`,
ältere Reports können `E3` tragen. Allianz-Zugehörigkeit steht in `PARTEI` als
`alliance`/`joined`. Konvertieren mit
`cr-convert`, Roh-Format mit `eressea-cr-format`, menschenlesbaren NR
mit `eressea-nr`. Die
Verknüpfungen unten beziehen sich auf die `cr-convert`-Ausgabe.

## Was E3 gegenüber E2 grundlegend ändert

- **Keine Wahrnehmung, keine Tarnung (als Tarnung), kein Diebstahl.**
- **Keine geldbringenden Befehle** (`KAUFEN`/`VERKAUFEN`/`TREIBE`/`UNTERHALTE` entfernt). `ARBEITE` gibt nur Unterhalts-Silber.
- **Kein `LEHRE`.**
- **Einheitenlimit 250 pro Partei**; maximal 5 Personen pro Runde aufnehmen.
- **Rassenpaare**: jede Partei hat eine Primär- und eine teurere Sekundärrasse; Einheiten sind nie gemischtrassig (`REKRUTIERE 10 TROLL`).
- **Keine Katzen, Insekten, Meermenschen** als Spielerrassen.
- **Magie nur für Sekundärrassen**, nur 4 Schulen (kein Tybied, kein Astralraum), 3 Magier pro Partei — auch für Elfen.
- **Allianzen statt `HELFE KÄMPFE`**: `ALLIANZ`-Befehle, eine Allianz pro Partei, nach außen unsichtbar, Allianzpartner im NR mit `o`.
- **Regionsbesitz über Wache/Wachturm**, Steuern nach Moral/Burg, Moral 0–10 mit Trauerwoche nach Herrscherwechsel.
- **Schiffe neu**: vier Klassen (Boote, Handel, Krieg, Ruder), Personen- und Ladungsgewicht getrennt.
- **Helden**: 3 Attacken pro Kampfrunde (E2: 5). Streitross statt normalem Pferd im Kampf.

## Index — lade nur die passende Referenz

| Thema | Datei |
|---|---|
| Rassenpaare, Rekrutierung, Rassenmodifikatoren, Waffen-/Rüstungseinschränkungen | `references/races.md` |
| Magiegebiete (4), Magier-Limit, Alchemie/Kräuterkunde gestrichen | `references/magic.md` |
| Schiffsklassen, Reichweite, Kapitäne, Fischerei, Hafen | `references/ships.md` |
| Wache/Wachturm, Steuern, Moral, Marktplatz, Burgen, Gebäude-Unterhalt | `references/regions-buildings.md` |

## Verknüpfungen zum Abfragen

Gleich wie E2: `region` (aus der vorausgehenden `REGION`),
`buildingId`/`shipId`, `captainId`, `partyId`.
`PARTEI`-Block: `Magiegebiet` (eine der vier Schulen).

## Was nicht erfunden werden darf

E3-Spruchlisten stehen nicht in diesem Skill — Wiki-Seite
„Zauberliste E3“. Unbekannte Tags/Blöcke sind unbekannt, nicht
raten; der Converter bewahrt sie in `tags` bzw. `unknownBlocks`
auf. Bei Zweifel: E3-Quellen im
Wiki („Das dritte Zeitalter“, „Ankündigungen (E3)“) oder der
CR — nicht E2-Regeln übertragen.
