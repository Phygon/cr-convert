---
name: cr-convert
description: "Run the cr-convert CLI to turn an Eressea computer report (.cr) into JSON or SQLite, and know its output schema. Load when a .cr file has to be converted or queried. This skill is only about the tool; for the raw CR format load eressea-cr-format, for game-rule interpretation load eressea-e2."
---

# cr-convert — CR in JSON oder SQLite

## Installieren

```sh
npm install -g github:Phygon/cr-convert
cr-convert --help
```

Node >= 23.6 nötig (`node:sqlite` ist eingebaut, keine Zusatzabhängigkeit).
Aus dem Quellbaum: `npm run cr-convert -- <report.cr>` (Dev-Modus, Node 26
mit Type-Stripping).

## Benutzen

```sh
cr-convert report.cr                    # JSON auf stdout
cr-convert report.cr --out report.json  # JSON in Datei
cr-convert report.cr --sqlite           # report.sqlite (Default: <file>.sqlite)
cr-convert report.cr --sqlite --out db.sqlite --force
cr-convert report.cr --sqlite --out db.sqlite --append   # Runde in bestehende DB aufnehmen
cr-convert report.cr --summary          # nur Counts, kein Modell
cr-convert report.cr --only units,regions --compact
cat report.cr | cr-convert -            # von stdin lesen
```

`--json`, `--sqlite` und `--summary` schließen sich aus. Bestehende
Ausgaben werden ohne `--force` nicht überschrieben; `--append` ist
nur mit `--sqlite` erlaubt und ersetzt `--force`. `--only` filtert
JSON auf die genannten Sammlungen (`parties,units,regions,messages,
buildings,ships,allies,alliances,groups,spells,potions,battles`), `--compact`
spart die Einrückung. `--quiet` blendet
die Bestätigungszeile auf stderr aus.

## Index — lade nur die passende Referenz

| Thema | Datei |
|---|---|
| JSON-Ausgabe: Top-Level, Felder je Sammlung | `references/schema.md` |
| SQLite: Tabellen, Indizes, Views | `references/sqlite.md` |

## Werkzeug-Fallstricke

- Fehlende Felder sind meist Sichtbarkeit, kein Fehler. Welche
  Felder wann im CR stehen und was `COMMANDS` und `MESSAGE`
  bedeuten: Skill `eressea-cr-format`.
- Ein CR enthält Daten anderer Parteien. Reale `.cr`-Dateien nicht
  committen oder weitergeben.

## Weiter

- Rohes `.cr` verstehen (Blöcke, Subblöcke, IDs, Base36): Skill
  `eressea-cr-format`.
- Felder interpretieren (Helden, Magiegebiete, Schiffe, Burgen):
  Skill `eressea-e2`.
