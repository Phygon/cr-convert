---
name: eressea-e2
description: "Eressea 2 (E2) game-rule knowledge for interpreting Eressea data: heroes, the five magic schools, ships and convoys, buildings, units, regions and parties. Load when CR or NR data has to be interpreted, not just parsed. The CR itself is ground truth for server state; this skill explains what the fields mean. Detail lives in references/ — read the relevant file, not all of them."
---

# Eressea 2 — Interpretation

Eressea ist ein wöchentliches Play-by-Email-Strategiespiel. Ein CR
beschreibt den Weltzustand einer Runde aus Sicht einer Partei.
Regelstand: Eressea 2, Server-Build der aktuellen Saison
(`VERSION` → `Spiel`/`Build`, `Zeitalter` 2). Bei Zweifeln gilt das
[Eressea-Wiki](https://wiki.eressea.de/) als Referenz; der CR ist
die Wahrheit darüber, was der Server tatsächlich geschickt hat.

Konvertieren zuerst mit dem Skill `cr-convert`, Roh-Format mit
`eressea-cr-format`, menschenlesbaren NR mit `eressea-nr`. Die
Verknüpfungen unten beziehen sich auf die
`cr-convert`-Ausgabe.

## Index — lade nur die passende Referenz

| Thema | Datei |
|---|---|
| Helden, Beförderung, Helden-Limit | `references/heroes.md` |
| Magiegebiete, Spruchlisten, Vertraute | `references/magic.md` |
| Schiffe, Konvois, Kapitäne, Küsten | `references/ships.md` |
| Burgen, Hafen, Leuchtturm | `references/buildings.md` |
| Einheiten, Parteien, Regionen, Meldungen, Verknüpfungen | `references/units-regions.md` |

## Verknüpfungen zum Abfragen

- Einheit → Ort: `region` (aus der vorausgehenden `REGION`).
- Einheit → Burg/Schiff: `buildingId` / `shipId`.
- Schiff → Kapitän: `captainId`.
- Vertrauter → Magier: `mageId`.
- Einheit → Partei: `partyId`.

In SQLite heißen sie `building_id` usw.; die Views `v_units`,
`v_ships`, … lösen sie in Namen auf (Skill `cr-convert`).

## Was nicht erfunden werden darf

Unbekannte Tags oder Blocktypen sind unbekannt — nicht raten. Der
Converter bewahrt sie in `tags` bzw. `unknownBlocks` auf.
Regel-Fragen, die in
den Referenzen nicht stehen, im Wiki nachschlagen, statt sie aus
dem CR zu erschließen.
