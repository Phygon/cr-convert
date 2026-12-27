import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, test } from 'node:test';
import { parseModel } from '../src/convert.ts';
import { decodeCr } from '../src/cr/decode.ts';
import type { Model } from '../src/model.ts';
import { toSqlite } from '../src/sqlite.ts';

const fixture = readFileSync(
  new URL('./fixtures/tiny.cr', import.meta.url),
  'utf8',
);
const model = parseModel(fixture, 'utf-8');

describe('parseModel', () => {
  test('reads VERSION and counts every block', () => {
    assert.equal(model.schemaVersion, 3);
    assert.equal(model.game, 'Eressea');
    assert.equal(model.base, 36);
    assert.equal(model.turn, 100);
    assert.equal(model.epoch, 2);
    assert.equal(model.build, '31.3.1');
    assert.equal(model.maxUnits, 2500);
    assert.equal(model.blockCounts['REGION'], 2);
    assert.equal(model.blockCounts['ALLIANZ'], 2);
    assert.equal(model.blockCounts['BATTLE'], 2);
    assert.deepEqual(model.allies, [
      {
        id: '7',
        name: 'Prüfbund',
        status: 59,
        statusFlags: ['money', 'fight', 'give', 'guard', 'fstealth'],
        partyId: '900001',
        groupId: undefined,
      },
      // Same ally id again, this time under the GRUPPE: a distinct
      // relationship, kept as its own entry.
      {
        id: '7',
        name: 'Prüfbund',
        status: 59,
        statusFlags: ['money', 'fight', 'give', 'guard', 'fstealth'],
        partyId: '900001',
        groupId: '1679586',
      },
    ]);
    assert.deepEqual(model.alliances, [
      { id: '7', name: 'Prüfbund', leaderId: '900001' },
    ]);
    assert.deepEqual(model.groups, [
      { id: '1679586', name: 'Prüftrupp', racePrefix: 'Probe' },
    ]);
    assert.deepEqual(model.spells, [
      {
        id: '12345',
        name: 'Schlaf',
        level: 30,
        rank: 2,
        info: 'Versetzt in Schlaf.',
        syntax: 'SCHLAF <Ziel>',
        class: 'normal',
        far: true,
        ocean: true,
        ship: false,
        familiar: false,
        components: [
          { name: 'Eisen', amount: 10, linear: true },
          { name: 'Knochen', amount: 5, linear: false },
        ],
      },
    ]);
    assert.deepEqual(model.potions, [
      {
        id: '678',
        name: 'Heiltrank',
        level: 3,
        description: 'Heilt Wunden.',
        ingredients: ['Kraut'],
      },
    ]);
  });

  test('keeps party fields and party GEGENSTAENDE', () => {
    assert.equal(model.parties.length, 2);
    // The second PARTEI (900002) intervenes between BATTLE and MESSAGE 46.
    assert.equal(model.parties[1]!.id, '900002');
    assert.equal(model.parties[1]!.name, 'Fremde');
    const party = model.parties[0]!;
    assert.equal(party.id, '900001');
    assert.equal(party.magicSchool, 'cerddor');
    assert.equal(party.heroes, 30);
    assert.equal(party.recruitCost, 100);
    assert.equal(party.immigrants, 12);
    assert.equal(party.maxImmigrants, 20);
    assert.equal(party.averageScore, 42);
    assert.equal(party.missedTurns, 3);
    assert.equal(party.allianceId, '7');
    assert.equal(party.allianceJoined, 95);
    assert.equal(party.email, 'test@example.org');
    assert.equal(party.banner, 'Ein Banner');
    assert.equal(party.locale, 'de');
    assert.deepEqual(party.options, { show_score: 1, show_magic: 0 });
    assert.deepEqual(party.items, [{ name: 'Schneekugel', count: 2 }]);
  });

  test('attaches GRENZE/PREISE/EFFECTS/DURCHSCHIFFUNG to their REGION', () => {
    const region = model.regions[0]!;
    assert.deepEqual(
      { x: region.x, y: region.y, plane: region.plane },
      { x: 5, y: 7, plane: 0 },
    );
    assert.deepEqual(region.borders, [
      {
        id: '1',
        type: 'Straße',
        direction: 3,
        directionName: 'southeast',
        percent: 100,
      },
    ]);
    assert.deepEqual(region.prices, { Balsam: 100 });
    assert.deepEqual(region.effects, [
      'Untote schrecken vor dieser Region zurück.',
    ]);
    assert.deepEqual(region.travelShips, []);
    assert.equal(region.peasants, 6000);
    assert.equal(region.silver, 250);
    assert.equal(region.tags, undefined);
    assert.deepEqual(model.regions[1]!.travelUnits, []);
  });

  test('BURG and SCHIFF carry the preceding REGION and their own EFFECTS', () => {
    const building = model.buildings[0]!;
    assert.deepEqual(building.region, { x: 6, y: 7, plane: 0 });
    assert.equal(building.description, 'Festungsbeschreibung');
    assert.deepEqual(building.effects, ['Burg-Effekt']);
    const ship = model.ships[0]!;
    assert.deepEqual(ship.region, { x: 6, y: 7, plane: 0 });
    assert.equal(ship.description, 'Schiffsbeschreibung');
    assert.equal(ship.coast, 5);
    assert.equal(ship.coastName, 'west');
    assert.equal(ship.damage, 10);
    assert.equal(ship.capacity, 300000);
    assert.equal(ship.cargo, 20000);
    assert.equal(ship.speed, 5);
    assert.deepEqual(ship.effects, ['Schiff-Effekt']);
  });

  test('unit subblocks belong to the EINHEIT before them', () => {
    const captain = model.units[0]!;
    assert.deepEqual(captain.region, { x: 6, y: 7, plane: 0 });
    assert.equal(captain.guarding, true);
    assert.equal(captain.health, 'erschöpft');
    assert.equal(captain.hungry, true);
    assert.equal(captain.silver, 435);
    assert.equal(captain.groupId, '1679586');
    assert.equal(captain.description, 'Kapitänsbeschreibung');
    assert.equal(captain.temp, 5);
    assert.equal(captain.unaided, true);
    assert.equal(captain.stealth, 3);
    assert.equal(captain.privateNote, 'geheim');
    const disguised = model.units[1]!;
    assert.equal(disguised.otherPartyId, '900001');
    assert.equal(disguised.traitor, true);
    assert.equal(disguised.partyHidden, true);
    assert.equal(captain.hero, false);
    assert.deepEqual(model.regions[1]!.travelShips, []);
    assert.deepEqual(captain.skills, [
      { name: 'Magie', points: 450, level: 5 },
    ]);
    assert.deepEqual(captain.spells, ['Schlaf']);
    assert.deepEqual(captain.combatSpells, [
      { slot: 0, name: 'Schlaf', level: 30 },
    ]);
    assert.deepEqual(captain.items, [{ name: 'Schild', count: 1 }]);
    assert.deepEqual(captain.effects, ['5 Gehirnschmalz']);
    assert.deepEqual(captain.commands, ['SEGEL OST']);
    const hero = model.units[1]!;
    assert.equal(hero.hero, true);
    assert.equal(hero.combatStatus, 4);
    assert.equal(hero.combatStatusName, 'avoid');
    assert.equal(hero.mageId, '1679583');
    assert.equal(hero.trueRace, 'Menschen');
    assert.equal(hero.followsId, '1679582');
    assert.equal(hero.hungry, false);
    assert.equal(hero.buildingId, '1679584');
  });

  test('ids come with their base 36 code', () => {
    assert.equal(model.units[1]!.code, 'zzz1');
    assert.equal(model.parties[0]!.code, (900001).toString(36));
    assert.equal(model.buildings[0]!.code, 'zzz4');
    assert.equal(model.ships[0]!.code, 'zzz5');
  });

  test('only the first PARTEI is the own one', () => {
    assert.deepEqual(
      model.parties.map((p) => p.own),
      [true, false],
    );
  });

  test('MESSAGE maps its tags and keeps the others', () => {
    const get = (id: string) => model.messages.find((m) => m.id === id);
    const present = (m: object | undefined) => JSON.parse(JSON.stringify(m));
    assert.deepEqual(present(get('42')), {
      id: '42',
      section: 'events',
      type: '1',
      text: 'Hallo; Welt',
      unitId: '1679582',
      region: { x: 5, y: 7, plane: 0 },
      regions: [{ x: 6, y: 7, plane: 0 }],
      command: 'SEGEL OST',
    });
    assert.deepEqual(present(get('44')), {
      id: '44',
      section: 'battle',
      text: 'Heer 0: Testpartei (test)',
      battle: { x: 5, y: 7, plane: 0 },
      battleSide: 0,
      name: 'Testpartei (test)',
      partyId: '900001',
      tags: { dead: 3, fled: 1 },
    });
    assert.equal(get('45')?.battleRow, 1);
    // after an intervening PARTEI block, no longer part of the battle
    assert.equal(get('46')?.battle, undefined);
  });

  test('MESSAGE regions may list several, one or none', () => {
    const cr = `VERSION 69
MESSAGE 1
"1 2 0, -3 4 1";regions
MESSAGE 2
"";regions
MESSAGE 3
"kaputt";regions
`;
    assert.deepEqual(
      parseModel(cr, 'utf-8').messages.map((m) => [m.regions, m.tags]),
      [
        [
          [
            { x: 1, y: 2, plane: 0 },
            { x: -3, y: 4, plane: 1 },
          ],
          undefined,
        ],
        [undefined, undefined],
        [undefined, { regions: 'kaputt' }],
      ],
    );
  });

  test('battle messages get the side of their army, not of the last header', () => {
    assert.deepEqual(
      model.messages.filter((m) => m.battle).map((m) => [m.id, m.battleSide]),
      [
        ['44', 0],
        ['45', 0],
        ['43', 0],
        ['53', 0],
        ['49', 1],
        ['50', 0],
        ['52', 0],
        ['51', undefined],
        ['47', 0],
        ['48', 1],
      ],
    );
  });

  test('a unit named again later keeps the side of its roster', () => {
    const cr = `VERSION 69
BATTLE 1 2
MESSAGE 1
0;index
"A";name
1;faction
MESSAGE 2
10;unit
MESSAGE 3
1;index
"B";name
2;faction
MESSAGE 4
20;unit
MESSAGE 5
10;unit
MESSAGE 6
10;unit
1;fallen
`;
    assert.deepEqual(
      parseModel(cr, 'utf-8').messages.map((m) => m.battleSide),
      [0, 0, 1, 1, 0, 0],
    );
  });

  test('derives battles from MESSAGE blocks under BATTLE headers', () => {
    assert.deepEqual(model.battles, [
      {
        region: { x: 5, y: 7, plane: 0 },
        sides: [
          {
            index: 0,
            name: 'Testpartei (test)',
            partyId: '900001',
            abbrev: 'test',
            dead: 3,
            fled: 1,
            survived: 5,
            own: true,
          },
          {
            index: 1,
            name: 'Gegner (geg)',
            partyId: '900002',
            abbrev: 'geg',
            dead: 2,
            fled: 0,
            survived: 0,
            own: false,
          },
        ],
        units: [
          {
            unitId: '1679581',
            side: 0,
            dead: 2,
            survived: 1,
            fled: 0,
            hits: 2,
            kills: 1,
          },
        ],
        spells: [{ mageId: '1679582', spell: 'Hagel', kills: 4 }],
        winnerSide: 0,
        ownWon: true,
        complete: true,
      },
    ]);
  });
});

/** write a model and read it back, one array per row */
function database(
  source: Model,
  name: string,
): { path: string; rows: (sql: string) => unknown[][]; close: () => void } {
  const path = join(tmpdir(), `cr-convert-${name}-${process.pid}.sqlite`);
  toSqlite(source, path);
  const db = new DatabaseSync(path, { readOnly: true });
  return {
    path,
    rows: (sql) =>
      db
        .prepare(sql)
        .all()
        .map((r) => Object.values(r)),
    close: () => db.close(),
  };
}

describe('toSqlite', () => {
  test('tables hold the report', () => {
    const db = database(model, 'tables');
    const cases: [string, unknown[][]][] = [
      [
        'SELECT turn, game, epoch, build, base, max_units, charset FROM reports',
        [[100, 'Eressea', 2, '31.3.1', 36, 2500, 'utf-8']],
      ],
      [
        'SELECT id, own, alliance_id FROM parties ORDER BY own DESC',
        [
          ['900001', 1, '7'],
          ['900002', 0, null],
        ],
      ],
      [
        "SELECT id, code, race, health, hungry, silver, group_id, region_x FROM units WHERE code = 'zzz2'",
        [['1679582', 'zzz2', 'Elfen', 'erschöpft', 1, 435, '1679586', 6]],
      ],
      [
        'SELECT code, combat_status_name, mage_id FROM units WHERE hero = 1',
        [['zzz1', 'avoid', '1679583']],
      ],
      [
        'SELECT unit_id, item, count FROM unit_items',
        [['1679582', 'Schild', 1]],
      ],
      [
        'SELECT unit_id, skill, level, points FROM unit_skills',
        [['1679582', 'Magie', 5, 450]],
      ],
      [
        'SELECT region_x, region_y, type, number, skill FROM region_resources',
        [[5, 7, 'Bauern', 6000, null]],
      ],
      [
        'SELECT region_x, id, type, direction_name, percent FROM region_borders',
        [[5, '1', 'Straße', 'southeast', 100]],
      ],
      ['SELECT region_x, item, price FROM region_prices', [[5, 'Balsam', 100]]],
      [
        'SELECT code, type, capacity, coast_name FROM ships',
        [['zzz5', 'Karavelle', 300000, 'west']],
      ],
      [
        'SELECT party_id, group_id, status_flags FROM allies ORDER BY seq',
        [
          ['900001', null, '["money","fight","give","guard","fstealth"]'],
          ['900001', '1679586', '["money","fight","give","guard","fstealth"]'],
        ],
      ],
      ["SELECT tags FROM messages WHERE id = '44'", [['{"dead":3,"fled":1}']]],
      [
        'SELECT components FROM spells',
        [
          [
            '[{"name":"Eisen","amount":10,"linear":true},{"name":"Knochen","amount":5,"linear":false}]',
          ],
        ],
      ],
      ['SELECT level, ingredients FROM potions', [[3, '["Kraut"]']]],
      [
        'SELECT region_x, region_y, winner_side, own_won, complete FROM battles',
        [[5, 7, 0, 1, 1]],
      ],
      [
        'SELECT side, party_id, abbrev, survived, own FROM battle_sides',
        [
          [0, '900001', 'test', 5, 1],
          [1, '900002', 'geg', 0, 0],
        ],
      ],
      [
        'SELECT unit_id, side, dead, survived, fled, hits, kills FROM battle_units',
        [['1679581', 0, 2, 1, 0, 2, 1]],
      ],
      [
        'SELECT mage_id, spell, kills FROM battle_spells',
        [['1679582', 'Hagel', 4]],
      ],
    ];
    for (const [sql, expected] of cases)
      assert.deepEqual(db.rows(sql), expected, sql);
    assert.equal(
      db.rows('SELECT max(seq) + 1 FROM messages')[0]![0],
      model.messages.length,
    );
    db.close();
  });

  test('views add the names, NULL where the report shows none', () => {
    const db = database(model, 'views');
    const cases: [string, unknown[][]][] = [
      [
        `SELECT code, party_name, own, region_name, terrain, building_name,
          ship_name, group_name, follows_name, mage_name, other_party_name
        FROM v_units ORDER BY code`,
        [
          [
            'zzz1',
            'Testpartei',
            1,
            null,
            'Ozean',
            'Musterburg',
            null,
            null,
            'Testkapitän',
            null,
            'Testpartei',
          ],
          [
            'zzz2',
            null,
            0,
            null,
            'Ozean',
            null,
            'Testkahn',
            'Prüftrupp',
            null,
            null,
            null,
          ],
        ],
      ],
      [
        'SELECT name, party_name, terrain, owner_name FROM v_buildings',
        [['Musterburg', null, 'Ozean', null]],
      ],
      [
        'SELECT name, captain_name, terrain FROM v_ships',
        [['Testkahn', 'Testkapitän', 'Ozean']],
      ],
      [
        'SELECT alliance_name, alliance_leader_id FROM v_parties WHERE own = 1',
        [['Prüfbund', '900001']],
      ],
      [
        "SELECT unit_name, region_name, terrain FROM v_messages WHERE id = '42'",
        [['Testkapitän', 'Testheim', 'Hochland']],
      ],
      [
        'SELECT region_name, winner_name FROM v_battles',
        [['Testheim', 'Testpartei (test)']],
      ],
      [
        'SELECT unit_name, party_name, own, region_name, kills FROM v_battle_units',
        [['Testwächter', 'Testpartei', 1, 'Testheim', 1]],
      ],
      [
        'SELECT mage_name, spell, region_name FROM v_battle_spells',
        [['Testkapitän', 'Hagel', 'Testheim']],
      ],
    ];
    for (const [sql, expected] of cases)
      assert.deepEqual(db.rows(sql), expected, sql);
    db.close();
  });

  test('append adds a second turn and re-import replaces that turn', () => {
    const { path, close } = database(model, 'append');
    close();
    toSqlite({ ...model, turn: 101 }, path, { append: true });
    toSqlite(model, path, { append: true });
    const db = new DatabaseSync(path, { readOnly: true });
    const count = (table: string) =>
      db
        .prepare(`SELECT turn, count(*) AS n FROM ${table} GROUP BY turn`)
        .all()
        .map((r) => [r['turn'], r['n']]);
    for (const [table, n] of [
      ['reports', 1],
      ['units', model.units.length],
      ['unit_items', 1],
      ['messages', model.messages.length],
      ['battle_units', 1],
    ] as const)
      assert.deepEqual(
        count(table),
        [
          [100, n],
          [101, n],
        ],
        table,
      );
    db.close();
  });

  test('append refuses another game, epoch or schema version', () => {
    const { path, close } = database(model, 'refuse');
    close();
    // E3 also reports `Spiel` "Eressea"; only the Zeitalter differs
    for (const other of [{ game: 'Anderes' }, { epoch: 3 }])
      assert.throws(
        () => toSqlite({ ...model, ...other }, path, { append: true }),
        /separate database per game/,
      );
    const db = new DatabaseSync(path);
    db.exec('PRAGMA user_version = 4');
    db.close();
    assert.throws(
      () => toSqlite(model, path, { append: true }),
      /user_version 4; expected 5/,
    );
  });

  test('a refused append leaves the database untouched', () => {
    const path = join(tmpdir(), `cr-convert-foreign-${process.pid}.sqlite`);
    rmSync(path, { force: true });
    const old = new DatabaseSync(path);
    old.exec('CREATE TABLE foo (a)');
    old.close();
    assert.throws(
      () => toSqlite(model, path, { append: true }),
      /user_version 0/,
    );
    const db = new DatabaseSync(path, { readOnly: true });
    assert.deepEqual(
      db
        .prepare('SELECT name FROM sqlite_master')
        .all()
        .map((r) => r['name']),
      ['foo'],
    );
    db.close();
  });

  test('append creates a missing database', () => {
    const path = join(tmpdir(), `cr-convert-new-${process.pid}.sqlite`);
    rmSync(path, { force: true });
    toSqlite(model, path, { append: true });
    toSqlite(model, path, { append: true });
  });

  test('a failed append rolls back, leaving the previous rows intact', () => {
    const { path, close } = database(model, 'rollback');
    close();
    const parties = [...model.parties, model.parties[0]!]; // duplicate key
    assert.throws(() =>
      toSqlite({ ...model, parties }, path, { append: true }),
    );
    const db = new DatabaseSync(path, { readOnly: true });
    const { n } = db.prepare('SELECT count(*) AS n FROM parties').get() as {
      n: number;
    };
    assert.equal(n, model.parties.length);
    db.close();
  });

  test('refuses a model without a turn', () => {
    const noTurn = { ...model };
    delete noTurn.turn;
    assert.throws(
      () => toSqlite(noTurn, join(tmpdir(), 'cr-convert-noturn.sqlite')),
      /no Runde/,
    );
  });
});

describe('failures and leftovers', () => {
  const head = 'VERSION 69\n7;Runde\n';

  test('a failed import keeps the existing database', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cr-convert-keep-'));
    const path = join(dir, 'keep.sqlite');
    toSqlite(parseModel(`${head}PARTEI 1\n`, 'utf-8'), path);
    const before = readFileSync(path);
    assert.throws(() =>
      toSqlite(parseModel(`${head}PARTEI 1\nPARTEI 1\n`, 'utf-8'), path),
    );
    assert.deepEqual(readFileSync(path), before);
    assert.deepEqual(readdirSync(dir), ['keep.sqlite']);
    rmSync(dir, { recursive: true });
  });

  test('unknown subblocks name their parent, translations keep both', () => {
    const model = parseModel(
      `${head}TRANSLATION\n"Holz";wood\n"Balken";wood\nEINHEIT 10\nNEU\n1;wert\n`,
      'utf-8',
    );
    assert.deepEqual(model.translations, { wood: 'Holz' });
    assert.deepEqual(
      model.unknownBlocks.map((b) => [b.type, b.parent, b.tags]),
      [
        ['TRANSLATION', undefined, { wood: 'Balken' }],
        ['NEU', { type: 'EINHEIT', id: '10' }, { wert: 1 }],
      ],
    );
  });
});

describe('nothing gets lost', () => {
  const cr = `VERSION 69
"Eressea";Spiel
7;Runde
"de";locale
TRANSLATION
"Holz";wood
PARTEI 1
"Probe";typprefix
3;neuesFeld
REGION 1 2
"Ebene";Terrain
"Testkraut";herb
"Er sagte \\"Halt\\" \\\\ ging";Beschr
RESOURCE 77
"Eisen";type
4;skill
20;number
MESSAGE 5
"erste";rendered
"zweite";rendered
DURCHSCHIFFUNG
"Testkahn (a)"
DURCHREISE
"Testtrupp (b)"
"Testtrupp (1L)"
SCHEMEN 3 4
"Testschemen";Name
EINHEIT 9
"viel";Anzahl
TALENTE
5;Magie
NEUERBLOCK 1
1;wert
`;
  const lossy = parseModel(cr, 'utf-8');

  test('RESOURCE, travel names and SCHEMEN survive, also after a MESSAGE', () => {
    const region = lossy.regions[0]!;
    assert.deepEqual(region.resources, [
      { id: '77', type: 'Eisen', skill: 4, number: 20 },
    ]);
    assert.deepEqual(region.travelShips, [{ name: 'Testkahn', code: 'a' }]);
    assert.deepEqual(region.travelUnits, [
      { name: 'Testtrupp', code: 'b' },
      // the server writes the letter l as L in short codes
      { name: 'Testtrupp', code: '1l' },
    ]);
    assert.deepEqual(region.schemes, [{ x: 3, y: 4, name: 'Testschemen' }]);
  });

  test('keeps tags and blocks without a named field', () => {
    assert.equal(lossy.crVersion, '69');
    assert.deepEqual(lossy.tags, { locale: 'de' });
    assert.deepEqual(lossy.translations, { wood: 'Holz' });
    assert.deepEqual(lossy.parties[0]!.tags, {
      neuesFeld: 3,
    });
    assert.deepEqual(lossy.regions[0]!.tags, { herb: 'Testkraut' });
    assert.deepEqual(lossy.messages[0]!.tags, { rendered: 'erste' });
    assert.deepEqual(lossy.units[0]!.tags, { Anzahl: 'viel' });
    assert.deepEqual(
      lossy.unknownBlocks.map((b) => [b.type, b.tags]),
      [
        ['TALENTE', { Magie: 5 }],
        ['NEUERBLOCK', { wert: 1 }],
      ],
    );
    assert.deepEqual(lossy.units[0]!.skills, [
      { name: 'Magie', points: undefined, level: undefined },
    ]);
  });

  test('unescapes quoted values', () => {
    assert.equal(lossy.regions[0]!.description, 'Er sagte "Halt" \\ ging');
  });

  test('SQLite stores the same', () => {
    const db = database(lossy, 'lossless');
    const cases: [string, unknown[][]][] = [
      ['SELECT type, skill, number FROM region_resources', [['Eisen', 4, 20]]],
      [
        'SELECT kind, name, code FROM region_travel ORDER BY kind, seq',
        [
          ['ship', 'Testkahn', 'a'],
          ['unit', 'Testtrupp', 'b'],
          ['unit', 'Testtrupp', '1l'],
        ],
      ],
      [
        'SELECT schemes, tags FROM regions',
        [['[{"x":3,"y":4,"name":"Testschemen"}]', '{"herb":"Testkraut"}']],
      ],
      [
        'SELECT tags, translations FROM reports',
        [['{"locale":"de"}', '{"wood":"Holz"}']],
      ],
      ["SELECT unknown_blocks ->> '$[1].type' FROM reports", [['NEUERBLOCK']]],
    ];
    for (const [sql, expected] of cases)
      assert.deepEqual(db.rows(sql), expected, sql);
    db.close();
  });
});

describe('duplicate regions', () => {
  const cr = `VERSION 69
7;Runde
REGION 1 2
"Ebene";Terrain
REGION 1 2
"Ebene";Terrain
REGION 3 4
"Wald";Terrain
REGION 3 4
"Sumpf";Terrain
`;

  test('drops identical copies, keeps differing ones aside', () => {
    const path = join(tmpdir(), `cr-convert-dup-${process.pid}.sqlite`);
    const { conflicts } = toSqlite(parseModel(cr, 'utf-8'), path);
    assert.deepEqual(
      conflicts.map((r) => [r.x, r.y, r.terrain]),
      [[3, 4, 'Sumpf']],
    );
    const db = new DatabaseSync(path, { readOnly: true });
    const rows = db.prepare('SELECT x, terrain FROM regions ORDER BY x').all();
    assert.deepEqual(
      rows.map((r) => [r['x'], r['terrain']]),
      [
        [1, 'Ebene'],
        [3, 'Wald'],
      ],
    );
    const { unknown_blocks } = db
      .prepare('SELECT unknown_blocks FROM reports')
      .get() as { unknown_blocks: string };
    const kept = JSON.parse(unknown_blocks);
    assert.equal(kept.length, 1);
    assert.equal(kept[0].data.terrain, 'Sumpf');
    db.close();
  });
});

describe('decodeCr', () => {
  test('detects ISO-8859-15 without a BOM', () => {
    const bytes = new Uint8Array([0x57, 0xfc, 0x73, 0x74, 0x65]);
    const decoded = decodeCr(bytes);
    assert.equal(decoded.charset, 'iso-8859-15');
    assert.equal(decoded.text, 'Wüste');
  });

  test('detects UTF-8 by BOM', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x57]);
    const decoded = decodeCr(bytes);
    assert.equal(decoded.charset, 'utf-8');
    assert.equal(decoded.bom, true);
    assert.equal(decoded.text, 'W');
  });

  test('detects UTF-8 by the charset tag without a BOM', () => {
    const text = 'VERSION\n"UTF-8";charset\n"Wüste";Name\n';
    const decoded = decodeCr(new TextEncoder().encode(text));
    assert.equal(decoded.charset, 'utf-8');
    assert.equal(decoded.bom, false);
    assert.equal(decoded.text, text);
  });
});
