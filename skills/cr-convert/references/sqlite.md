# SQLite-Ausgabe

`turn` ist in jeder Tabelle die erste Spalte und Teil des
Schlüssels. Eine Datenbank hält viele Runden **eines Spiels**:
weitere Runden mit `--append` importieren, ein erneuter Import
ersetzt die Runde. `--append` verweigert Datenbanken mit anderem
`game` oder `epoch` und solche mit fremdem Schema (`PRAGMA
user_version`, aktuell 5). Ohne `--append` entsteht die Datenbank
neu.

Spaltennamen sind die JSON-Felder in snake_case (`partyId` →
`party_id`), siehe `schema.md`. Ja/Nein ist 0/1. IDs sind Text.
Alle Spalten einer Tabelle oder View zeigt
`PRAGMA table_info(v_units)`.

## Tabellen

| Tabelle | Schlüssel nach `turn` | Inhalt |
|---|---|---|
| `reports` | – | Kopfdaten, `unknown_blocks`, `translations` |
| `parties` | `id` | `own` = 1 ist die eigene Partei |
| `units` | `id` | Einheiten |
| `unit_items` | `unit_id, seq` | `item`, `count` |
| `unit_skills` | `unit_id, seq` | `skill`, `level`, `points` |
| `regions` | `x, y, plane` | Regionen mit `peasants`, `silver`, `horses`, `trees`, `wage`, … |
| `region_resources` | Region, `seq` | `type`, `number`, `skill` (nötige Stufe) |
| `region_borders` | Region, `seq` | `type`, `direction_name`, `percent` |
| `region_prices` | Region, `item` | `price` |
| `region_travel` | Region, `kind, seq` | `kind` (`unit`/`ship`), `name`, `code` |
| `buildings`, `ships` | `id` | Gebäude, Schiffe |
| `messages` | `seq` | Meldungen in der Reihenfolge des Reports |
| `allies` | `seq` | wem wer hilft (`status_flags`) |
| `alliances`, `groups`, `spells`, `potions` | `id` | je ein Block |
| `battles` | Region | `winner_side`, `own_won`, `complete` |
| `battle_sides` | Region, `side` | Heere mit `dead`, `fled`, `survived` |
| `battle_units` | Region, `seq` | `unit_id`, `side`, Verluste, `hits`, `kills` |
| `battle_spells` | Region, `seq` | `mage_id`, `spell`, `kills` |

„Region“ steht für `region_x, region_y, region_plane`; so heißt der
Ort in allen Tabellen außer `regions` selbst. Die `battle_*`-Tabellen
sind abgeleitet, die Meldungen stehen in `messages`.

JSON-Text sind nur seltene Listen: `tags`, `effects`, `commands`,
`spells`, `combat_spells`, `schemes`, `options`, `components`,
`ingredients`, `parties.items`. Zugriff mit `->>`, z. B.
`tags ->> 'morale'`.

## Views

Jede View hat alle Spalten ihrer Tabelle und dazu die Namen hinter
den IDs. `NULL` heißt: Das Ziel steht nicht im Report.

| View | Zusätzlich |
|---|---|
| `v_units` | `party_name`, `own`, `region_name`, `terrain`, `building_name`, `building_type`, `ship_name`, `ship_type`, `group_name`, `follows_name`, `mage_name`, `other_party_name` |
| `v_buildings` | `party_name`, `own`, `region_name`, `terrain`, `owner_name` |
| `v_ships` | `party_name`, `own`, `region_name`, `terrain`, `captain_name` |
| `v_parties` | `alliance_name`, `alliance_leader_id` |
| `v_messages` | `unit_name`, `region_name`, `terrain` |
| `v_battles` | `region_name`, `terrain`, `winner_name` |
| `v_battle_units` | `unit_name`, `party_id`, `party_name`, `own`, `region_name` |
| `v_battle_spells` | `mage_name`, `region_name` |

## Beispiele

```sql
-- eigene Einheiten mit Pferden
SELECT u.code, u.name, u.region_name, i.count
FROM v_units u JOIN unit_items i ON i.turn = u.turn AND i.unit_id = u.id
WHERE u.turn = 100 AND u.own = 1 AND i.item = 'Pferd';

-- wo eine Einheit in jeder Runde war
SELECT turn, region_name, region_x, region_y
FROM v_units WHERE code = 'zzz1' ORDER BY turn;
```

## Doppelte Regionen

Kommt eine Region mehrfach vor (Karten-Exporte), steht sie einmal
in `regions`: Identische Kopien werden zusammengefasst. Von
abweichenden gewinnt die erste, die übrigen stehen vollständig in
`reports.unknown_blocks` (`type` `REGION`, `data`), und die CLI
warnt mit den Koordinaten.
