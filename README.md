# cr-convert

Wandelt einen Eressea-Computer-Report (CR) in eine auswertbare Form
um: JSON (Standard) oder SQLite. Jeder Datenblock bleibt mit allen
Feldern erhalten — `PARTEI`, `EINHEIT` (mit `TALENTE` / `SPRUECHE` /
`KAMPFZAUBER` / `GEGENSTAENDE` / `EFFECTS` / `COMMANDS`), `BURG`,
`SCHIFF`, `MESSAGE`, `REGION`, `ALLIANZ`, `ALLIANCE`, `GRUPPE`,
`ZAUBER` und `TRANK` — und Einheiten, Gebäude und Schiffe werden an
die `REGION` verknüpft, der sie in der Datei folgen.

## Verwendung

```sh
npm install -g --install-links github:Phygon/cr-convert
cr-convert report.cr                  # JSON auf stdout
cr-convert report.cr --out out.json   # JSON in Datei
cr-convert report.cr --sqlite --out db.sqlite
cr-convert report.cr --sqlite --out db.sqlite --append  # diese Runde in bestehende DB aufnehmen
cr-convert report.cr --summary        # nur Counts, kein vollständiges Modell
cr-convert report.cr --only units,regions --compact
cat report.cr | cr-convert -          # von stdin lesen
```

Jede SQLite-Tabelle trägt `turn` als erste Spalte (Teil des
Primärschlüssels), also kann eine Datenbank viele Reports halten.
Spätere Runden mit `--append` importieren; ein erneuter Import einer
Runde ersetzt deren Zeilen. Eine Datenbank hält ein Spiel (E2 oder
E3, nicht gemischt — `turn` allein ist der Schlüssel). Bestehende
Ausgaben werden nie still überschrieben: `--force` ersetzt eine
vorhandene Datei.

Benötigt Node >= 23.6 (`node:sqlite` ist eingebaut, keine
Zusatzabhängigkeit).

## Agent-Skills

Fünf Skills liegen in `skills/` für Agenten, die das Paket
installieren:

- `skills/cr-convert/` — wie der Converter läuft und sein
  Ausgabeschema.
- `skills/eressea-cr-format/` — das rohe CR-Format: Grammatik,
  Subblöcke, dezimale IDs vs. Base36-Kurzcodes, die Block-Übersicht.
- `skills/eressea-e2/` — Eressea-2-Regelwissen für die
  Interpretation (Helden, Magieschulen, Schiffe und Konvois,
  Gebäude), als Hub mit `references/`-Dateien zum Bedarf laden.
- `skills/eressea-e3/` — Eressea-3-Regelwissen („Das dritte
  Zeitalter", 2009–2019, beendet) für die Interpretation
  archivierter E3-Daten (Rassenpaare, vier Magieschulen, neue
  Schiffsklassen, Wache-Besitz), gleiche Hub-Struktur.
- `skills/eressea-nr/` — Aufbau des menschenlesbaren Reports (NR)
  und seine Base36-IDs.

```sh
scripts/install-skills.sh              # Symlinks nach ~/.pi/agent/skills
scripts/install-skills.sh ~/.agents/skills
```

(Nach einer GitHub-Installation liegt das Skript im Paket unter dem
globalen npm-Prefix, z. B. `$(npm root -g)/cr-convert/scripts/install-skills.sh`.)

## Aufbau

- `src/cli.ts` — die CLI (commander).
- `src/convert.ts` — `parseModel`: CR-Text zu einem `Model`.
- `src/model.ts` — die Typen der Ausgabe.
- `src/battles.ts` — Kampf-Zusammenfassungen aus den Meldungen.
- `src/sqlite.ts` — `Model` zu einer SQLite-Datenbank.
- `src/cr/decode.ts` — Zeichensatz-Behandlung (UTF-8-BOM /
  `charset`-Tag / ISO-8859-15), portiert aus portolan.
- `src/cr/parse.ts` — CR-Grammatik-Primitiven (`parseHeader`,
  `parseTag`, `isTagLine`), portiert über portolan aus csmapfx.
- `test/` — node:test-Suite gegen eine synthetische Fixture.

## Checks

```sh
npm run typecheck   # tsc --noEmit
npm run check       # biome
npm test            # node --test
npm run build       # tsc -> dist/ (bin-Ziel)
```
