# JSON-Ausgabe

Feldnamen sind englisch, Werte bleiben, wie der CR sie schreibt
(`Elfen`, `Karavelle`). SQLite benutzt dieselben Namen in
snake_case. IDs sind Strings (dezimal), Zahlen sind Zahlen,
optionale Felder fehlen statt `null`.

Kopf: `schemaVersion` (aktuell 3), `charset`, `crVersion`, `game`,
`turn`, `epoch` (2 = E2, 3 = E3), `build`, `base`, `maxUnits`,
`tags`, `translations`, `unknownBlocks`, `blockCounts`.

Sammlungen: `parties`, `units`, `regions`, `messages`,
`buildings`, `ships`, `allies`, `alliances`, `groups`, `spells`,
`potions`, `battles`.

Überall gleich:

- `code` ist die ID in Base36, klein geschrieben (`zzz1`), wie
  Spieler, Befehle und NR sie benutzen. Der Server schreibt den
  Buchstaben l dort als `L`.
- `region` bei Einheiten, Gebäuden und Schiffen ist die
  vorausgehende `REGION` als `{x, y, plane}`.
- `<etwas>Id` verweist auf eine andere Sammlung. Das Ziel kann im
  Report fehlen.
- `tags` enthält jeden Tag ohne eigenes Feld. Was keinem Eintrag
  zuzuordnen ist, steht in `unknownBlocks[]` (`type`, `header`,
  `region`, `parent`, `tags`). Bei Unterblöcken nennt `parent`
  (`type`, `id`) den Block, zu dem sie gehören, sofern das nicht die
  Region ist. Es geht nichts verloren.

Welche Felder wann im CR stehen: Skill `eressea-cr-format`.

## CR-Tag → Feld

Umbenannte Tags; die gleichnamigen folgen darunter. `Name`, `Beschr` und `Partei` heißen überall `name`,
`description` und `partyId`.

| Block | CR-Tag → Feld |
|---|---|
| `VERSION` | `Spiel` → `game`, `Runde` → `turn`, `Zeitalter` → `epoch`, `Basis` → `base`, `max_units` → `maxUnits` |
| `PARTEI` | `Parteiname` → `name`, `Typ` → `race`, `typprefix` → `racePrefix`, `Magiegebiet` → `magicSchool`, `Anzahl Personen` → `personCount`, `max_heroes` → `maxHeroes`, `Punkte` → `score`, `Punktedurchschnitt` → `averageScore`, `Rekrutierungskosten` → `recruitCost`, `Anzahl Immigranten` → `immigrants`, `Max. Immigranten` → `maxImmigrants`, `nmr` → `missedTurns`, `alliance` → `allianceId`, `joined` → `allianceJoined` |
| `EINHEIT` | `Typ` → `race`, `wahrerTyp` → `trueRace`, `typprefix` → `racePrefix`, `Anzahl` → `number`, `Burg` → `buildingId`, `Schiff` → `shipId`, `gruppe` → `groupId`, `folgt` → `followsId`, `familiarmage` → `mageId`, `Anderepartei` → `otherPartyId`, `Kampfstatus` → `combatStatus`, `Auramax` → `maxAura`, `bewacht` → `guarding`, `hp` → `health`, `hunger` → `hungry`, `Silber` → `silver`, `Verraeter` → `traitor`, `Parteitarnung` → `partyHidden`, `Tarnung` → `stealth`, `privat` → `privateNote` |
| `BURG` | `Typ` → `type`, `wahrerTyp` → `trueType`, `Groesse` → `size`, `Besitzer` → `ownerId` |
| `SCHIFF` | `Typ` → `type`, `Anzahl` → `number`, `Groesse` → `size`, `Kapitaen` → `captainId`, `Kueste` → `coast`, `Schaden` → `damage` |
| `REGION` | `Terrain` → `terrain`, `Insel` → `island`, `Bauern` → `peasants`, `Silber` → `silver`, `Pferde` → `horses`, `Baeume` → `trees`, `Schoesslinge` → `saplings`, `Rekruten` → `recruits`, `Lohn` → `wage`, `Unterh` → `entertainment`; übrige Zahlen wie `Eisen` in `tags` |
| `GRENZE` | `typ` → `type`, `richtung` → `direction`, `prozent` → `percent` |
| `MESSAGE` | `rendered` → `text`, `unit` → `unitId`, `index` → `battleSide`, `row` → `battleRow`, `faction` → `partyId` |
| `ALLIANZ` | `Parteiname` → `name`, `Status` → `status` |
| `ALLIANCE` | `leader` → `leaderId` |
| `TRANK` | `Stufe` → `level` |

Felder, die wie ihr CR-Tag heißen (bis auf Großschreibung):

- `parties`: `age`, `heroes`, `email`, `banner`, `locale`
- `units`: `weight` (Hundertstel GE), `aura`, `hero`, `unaided`,
  `temp`, `alias`
- `ships`: `capacity`, `cargo` (beide Hundertstel GE), `speed`
- `regions`: `id`, `visibility`
- `messages`: `section`, `type`, `region`, `regions`, `command`,
  `name`, `factions`
- `alliances`, `groups`: `name`
- `spells`: `name`, `level`, `rank`, `info`, `syntax`, `class`,
  `far`, `ocean`, `ship`, `familiar`

Subblöcke: `GEGENSTAENDE` → `items[]` (`{name, count}`),
`TALENTE` → `skills[]` (`{name, points, level}`), `SPRUECHE` →
`spells[]`, `KAMPFZAUBER` → `combatSpells[]` (`{slot, name, level}`),
`COMMANDS` → `commands[]`, `EFFECTS` → `effects[]`, `OPTIONEN` →
`options`, `RESOURCE` → `resources[]` (`{id, type, number, skill}`),
`GRENZE` → `borders[]`, `PREISE` → `prices`, `SCHEMEN` →
`schemes[]` (`{x, y, name}`), `DURCHREISE` → `travelUnits[]`,
`DURCHSCHIFFUNG` → `travelShips[]` (beide `{name, code}`), `KOMPONENTEN` →
`components[]` (`{name, amount, linear}`), `ZUTATEN` →
`ingredients[]`.

## Was der Converter ergänzt

- `parties[].own`: die Partei, der der Report gehört (der erste
  `PARTEI`-Block).
- `units[].combatStatusName`: `aggro`/`fight`/`behind`/`chicken`/
  `avoid`/`flee`. `ships[].coastName` und
  `borders[].directionName`: `northwest` … `west`.
- `allies[]`: `id` ist die Partei, der geholfen wird, `partyId` die
  helfende, `groupId` gesetzt, wenn nur eine Gruppe hilft.
  `statusFlags` entschlüsselt `status`: `money`, `fight`,
  `observe`, `give`, `guard`, `fstealth`, `travel`.
- `messages[].battle`: Region des umgebenden `BATTLE`-Blocks.
  `battleSide`: das Heer, zu dem die Meldung gehört. Es kommt aus
  dem `index`-Tag, sonst aus der Aufstellung, in der die Einheit
  genannt ist. Bei allgemeinen Kampfmeldungen fehlt es.
- Ja/Nein-Felder (`hero`, `guarding`, `hungry`, `traitor`,
  `partyHidden`, `unaided`) stehen immer da; fehlt der Tag, sind
  sie `false`.

`messages[].id` ist im Report nicht eindeutig. `type` ist ein
Hash des Meldungstyps, kein Enum: nach `section` und `text`
unterscheiden.

## Kämpfe

`battles[]` ist aus den Kampfmeldungen abgeleitet, die Meldungen
selbst bleiben in `messages[]`:

- `region`
- `sides[]`: `index`, `name`, `partyId`, `abbrev`, `dead`, `fled`,
  `survived`, `own`
- `units[]`: `unitId`, `side`, `dead`, `survived`, `fled`, `hits`,
  `kills` — Verluste und Treffer einer Einheit zusammen
- `spells[]`: `mageId`, `spell`, `kills`
- `winnerSide`: das einzige Heer mit Überlebenden, sonst `null`
- `ownWon`: ob das die eigene Partei ist, ohne Sieger `null`
- `complete`: jedes Heer hat Kopf und Zusammenfassung
