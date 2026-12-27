// Write a parsed Model to SQLite (`node:sqlite`, no extra dependency).
//
// `turn` leads every primary key, so one database holds many reports of
// one game; importing a turn again replaces it. Tables hold what the CR
// says, the `v_` views add the names behind the ids. References are not
// foreign keys: a CR may point at things the report does not show.
import { renameSync, rmSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Model, Region, RegionRef } from './model.ts';

const USER_VERSION = 5;

/** BOOL is stored as 0/1, JSON as text */
type Kind = 'TEXT' | 'INTEGER' | 'BOOL' | 'JSON';
type Value<K extends Kind> = {
  TEXT: string | null | undefined;
  INTEGER: number | null | undefined;
  BOOL: boolean | null | undefined;
  JSON: unknown;
}[K];

interface Table {
  /** `turn` is implied, here and in the key */
  columns: Record<string, Kind>;
  key: string[];
  indexes?: string[][];
}

const REGION = {
  region_x: 'INTEGER',
  region_y: 'INTEGER',
  region_plane: 'INTEGER',
} as const;
const REGION_KEY = ['region_x', 'region_y', 'region_plane'];

const TABLES = {
  reports: {
    columns: {
      game: 'TEXT',
      epoch: 'INTEGER',
      build: 'TEXT',
      base: 'INTEGER',
      max_units: 'INTEGER',
      charset: 'TEXT',
      cr_version: 'TEXT',
      block_counts: 'JSON',
      translations: 'JSON',
      unknown_blocks: 'JSON',
      tags: 'JSON',
    },
    key: [],
  },
  parties: {
    columns: {
      id: 'TEXT',
      code: 'TEXT',
      own: 'BOOL',
      name: 'TEXT',
      race: 'TEXT',
      race_prefix: 'TEXT',
      magic_school: 'TEXT',
      person_count: 'INTEGER',
      heroes: 'INTEGER',
      max_heroes: 'INTEGER',
      score: 'INTEGER',
      average_score: 'INTEGER',
      age: 'INTEGER',
      recruit_cost: 'INTEGER',
      immigrants: 'INTEGER',
      max_immigrants: 'INTEGER',
      missed_turns: 'INTEGER',
      alliance_id: 'TEXT',
      alliance_joined: 'INTEGER',
      email: 'TEXT',
      banner: 'TEXT',
      locale: 'TEXT',
      options: 'JSON',
      items: 'JSON',
      tags: 'JSON',
    },
    key: ['id'],
  },
  units: {
    columns: {
      id: 'TEXT',
      code: 'TEXT',
      ...REGION,
      name: 'TEXT',
      description: 'TEXT',
      party_id: 'TEXT',
      race: 'TEXT',
      true_race: 'TEXT',
      race_prefix: 'TEXT',
      number: 'INTEGER',
      building_id: 'TEXT',
      ship_id: 'TEXT',
      group_id: 'TEXT',
      follows_id: 'TEXT',
      mage_id: 'TEXT',
      other_party_id: 'TEXT',
      combat_status: 'INTEGER',
      combat_status_name: 'TEXT',
      weight: 'INTEGER',
      aura: 'INTEGER',
      max_aura: 'INTEGER',
      hero: 'BOOL',
      guarding: 'BOOL',
      health: 'TEXT',
      hungry: 'BOOL',
      silver: 'INTEGER',
      traitor: 'BOOL',
      party_hidden: 'BOOL',
      unaided: 'BOOL',
      stealth: 'INTEGER',
      temp: 'INTEGER',
      alias: 'INTEGER',
      private_note: 'TEXT',
      spells: 'JSON',
      combat_spells: 'JSON',
      effects: 'JSON',
      commands: 'JSON',
      tags: 'JSON',
    },
    key: ['id'],
    indexes: [
      ['code'],
      ['turn', 'party_id'],
      ['turn', ...REGION_KEY],
      ['turn', 'building_id'],
      ['turn', 'ship_id'],
    ],
  },
  unit_items: {
    columns: {
      unit_id: 'TEXT',
      seq: 'INTEGER',
      item: 'TEXT',
      count: 'INTEGER',
    },
    key: ['unit_id', 'seq'],
    indexes: [['turn', 'item']],
  },
  unit_skills: {
    columns: {
      unit_id: 'TEXT',
      seq: 'INTEGER',
      skill: 'TEXT',
      level: 'INTEGER',
      points: 'INTEGER',
    },
    key: ['unit_id', 'seq'],
    indexes: [['turn', 'skill', 'level']],
  },
  regions: {
    columns: {
      x: 'INTEGER',
      y: 'INTEGER',
      plane: 'INTEGER',
      id: 'TEXT',
      terrain: 'TEXT',
      name: 'TEXT',
      description: 'TEXT',
      visibility: 'TEXT',
      island: 'TEXT',
      peasants: 'INTEGER',
      silver: 'INTEGER',
      horses: 'INTEGER',
      trees: 'INTEGER',
      saplings: 'INTEGER',
      recruits: 'INTEGER',
      wage: 'INTEGER',
      entertainment: 'INTEGER',
      schemes: 'JSON',
      effects: 'JSON',
      tags: 'JSON',
    },
    key: ['x', 'y', 'plane'],
    indexes: [['turn', 'name']],
  },
  region_resources: {
    columns: {
      ...REGION,
      seq: 'INTEGER',
      id: 'TEXT',
      type: 'TEXT',
      number: 'INTEGER',
      skill: 'INTEGER',
      tags: 'JSON',
    },
    key: [...REGION_KEY, 'seq'],
    indexes: [['turn', 'type']],
  },
  region_borders: {
    columns: {
      ...REGION,
      seq: 'INTEGER',
      id: 'TEXT',
      type: 'TEXT',
      direction: 'INTEGER',
      direction_name: 'TEXT',
      percent: 'INTEGER',
      tags: 'JSON',
    },
    key: [...REGION_KEY, 'seq'],
  },
  region_prices: {
    columns: { ...REGION, item: 'TEXT', price: 'INTEGER' },
    key: [...REGION_KEY, 'item'],
  },
  region_travel: {
    columns: {
      ...REGION,
      seq: 'INTEGER',
      kind: 'TEXT',
      name: 'TEXT',
      code: 'TEXT',
    },
    key: [...REGION_KEY, 'kind', 'seq'],
    indexes: [['code']],
  },
  buildings: {
    columns: {
      id: 'TEXT',
      code: 'TEXT',
      ...REGION,
      name: 'TEXT',
      description: 'TEXT',
      type: 'TEXT',
      true_type: 'TEXT',
      size: 'INTEGER',
      party_id: 'TEXT',
      owner_id: 'TEXT',
      effects: 'JSON',
      tags: 'JSON',
    },
    key: ['id'],
    indexes: [['turn', ...REGION_KEY]],
  },
  ships: {
    columns: {
      id: 'TEXT',
      code: 'TEXT',
      ...REGION,
      name: 'TEXT',
      description: 'TEXT',
      type: 'TEXT',
      number: 'INTEGER',
      size: 'INTEGER',
      party_id: 'TEXT',
      captain_id: 'TEXT',
      coast: 'INTEGER',
      coast_name: 'TEXT',
      damage: 'INTEGER',
      capacity: 'INTEGER',
      cargo: 'INTEGER',
      speed: 'INTEGER',
      effects: 'JSON',
      tags: 'JSON',
    },
    key: ['id'],
    indexes: [['turn', ...REGION_KEY]],
  },
  messages: {
    columns: {
      seq: 'INTEGER',
      id: 'TEXT',
      section: 'TEXT',
      type: 'TEXT',
      text: 'TEXT',
      unit_id: 'TEXT',
      ...REGION,
      regions: 'JSON',
      command: 'TEXT',
      battle_x: 'INTEGER',
      battle_y: 'INTEGER',
      battle_plane: 'INTEGER',
      battle_side: 'INTEGER',
      battle_row: 'INTEGER',
      name: 'TEXT',
      party_id: 'TEXT',
      factions: 'TEXT',
      tags: 'JSON',
    },
    key: ['seq'],
    indexes: [
      ['turn', 'section'],
      ['turn', 'unit_id'],
      ['turn', ...REGION_KEY],
      ['turn', 'battle_x', 'battle_y', 'battle_plane'],
    ],
  },
  allies: {
    columns: {
      seq: 'INTEGER',
      id: 'TEXT',
      name: 'TEXT',
      status: 'INTEGER',
      status_flags: 'JSON',
      party_id: 'TEXT',
      group_id: 'TEXT',
      tags: 'JSON',
    },
    key: ['seq'],
  },
  alliances: {
    columns: { id: 'TEXT', name: 'TEXT', leader_id: 'TEXT', tags: 'JSON' },
    key: ['id'],
  },
  groups: {
    columns: { id: 'TEXT', name: 'TEXT', race_prefix: 'TEXT', tags: 'JSON' },
    key: ['id'],
  },
  spells: {
    columns: {
      id: 'TEXT',
      name: 'TEXT',
      level: 'INTEGER',
      rank: 'INTEGER',
      info: 'TEXT',
      syntax: 'TEXT',
      class: 'TEXT',
      far: 'BOOL',
      ocean: 'BOOL',
      ship: 'BOOL',
      familiar: 'BOOL',
      components: 'JSON',
      tags: 'JSON',
    },
    key: ['id'],
  },
  potions: {
    columns: {
      id: 'TEXT',
      name: 'TEXT',
      level: 'INTEGER',
      description: 'TEXT',
      ingredients: 'JSON',
      tags: 'JSON',
    },
    key: ['id'],
  },
  battles: {
    columns: {
      ...REGION,
      winner_side: 'INTEGER',
      own_won: 'BOOL',
      complete: 'BOOL',
    },
    key: REGION_KEY,
  },
  battle_sides: {
    columns: {
      ...REGION,
      side: 'INTEGER',
      name: 'TEXT',
      party_id: 'TEXT',
      abbrev: 'TEXT',
      dead: 'INTEGER',
      fled: 'INTEGER',
      survived: 'INTEGER',
      own: 'BOOL',
    },
    key: [...REGION_KEY, 'side'],
  },
  battle_units: {
    columns: {
      ...REGION,
      seq: 'INTEGER',
      unit_id: 'TEXT',
      side: 'INTEGER',
      dead: 'INTEGER',
      survived: 'INTEGER',
      fled: 'INTEGER',
      hits: 'INTEGER',
      kills: 'INTEGER',
    },
    key: [...REGION_KEY, 'seq'],
    indexes: [['turn', 'unit_id']],
  },
  battle_spells: {
    columns: {
      ...REGION,
      seq: 'INTEGER',
      mage_id: 'TEXT',
      spell: 'TEXT',
      kills: 'INTEGER',
    },
    key: [...REGION_KEY, 'seq'],
  },
} as const satisfies Record<string, Table>;

type TableName = keyof typeof TABLES;
/** every column has to be named; `undefined` becomes NULL */
type Row<T extends TableName> = {
  [C in keyof (typeof TABLES)[T]['columns']]: Value<
    (typeof TABLES)[T]['columns'][C] & Kind
  >;
};

const tables = Object.entries(TABLES) as [TableName, Table][];

const joinRegion = `LEFT JOIN regions r ON r.turn = t.turn AND r.x = t.region_x
     AND r.y = t.region_y AND r.plane = t.region_plane`;
const join = (table: string, alias: string, ref: string) =>
  `LEFT JOIN ${table} ${alias} ON ${alias}.turn = t.turn AND ${alias}.id = ${ref}`;

const VIEWS: Record<string, string> = {
  v_units: `SELECT t.*, p.name AS party_name, coalesce(p.own, 0) AS own,
      r.name AS region_name, r.terrain, b.name AS building_name,
      b.type AS building_type, s.name AS ship_name, s.type AS ship_type,
      g.name AS group_name, f.name AS follows_name, m.name AS mage_name,
      o.name AS other_party_name
    FROM units t
    ${join('parties', 'p', 't.party_id')}
    ${joinRegion}
    ${join('buildings', 'b', 't.building_id')}
    ${join('ships', 's', 't.ship_id')}
    ${join('groups', 'g', 't.group_id')}
    ${join('units', 'f', 't.follows_id')}
    ${join('units', 'm', 't.mage_id')}
    ${join('parties', 'o', 't.other_party_id')}`,
  v_buildings: `SELECT t.*, p.name AS party_name, coalesce(p.own, 0) AS own,
      r.name AS region_name, r.terrain, u.name AS owner_name
    FROM buildings t
    ${join('parties', 'p', 't.party_id')}
    ${joinRegion}
    ${join('units', 'u', 't.owner_id')}`,
  v_ships: `SELECT t.*, p.name AS party_name, coalesce(p.own, 0) AS own,
      r.name AS region_name, r.terrain, u.name AS captain_name
    FROM ships t
    ${join('parties', 'p', 't.party_id')}
    ${joinRegion}
    ${join('units', 'u', 't.captain_id')}`,
  v_parties: `SELECT t.*, a.name AS alliance_name, a.leader_id AS alliance_leader_id
    FROM parties t
    ${join('alliances', 'a', 't.alliance_id')}`,
  v_messages: `SELECT t.*, u.name AS unit_name, r.name AS region_name, r.terrain
    FROM messages t
    ${join('units', 'u', 't.unit_id')}
    ${joinRegion}`,
  v_battles: `SELECT t.*, r.name AS region_name, r.terrain, s.name AS winner_name
    FROM battles t
    ${joinRegion}
    LEFT JOIN battle_sides s ON s.turn = t.turn AND s.region_x = t.region_x
     AND s.region_y = t.region_y AND s.region_plane = t.region_plane
     AND s.side = t.winner_side`,
  v_battle_units: `SELECT t.*, u.name AS unit_name, u.party_id,
      p.name AS party_name, coalesce(p.own, 0) AS own, r.name AS region_name
    FROM battle_units t
    ${join('units', 'u', 't.unit_id')}
    ${join('parties', 'p', 'u.party_id')}
    ${joinRegion}`,
  v_battle_spells: `SELECT t.*, u.name AS mage_name, r.name AS region_name
    FROM battle_spells t
    ${join('units', 'u', 't.mage_id')}
    ${joinRegion}`,
};

function createSchema(db: DatabaseSync): void {
  for (const [name, { columns, key, indexes = [] }] of tables) {
    const defs = Object.entries(columns).map(
      ([column, kind]) =>
        `${column} ${kind === 'BOOL' ? 'INTEGER' : kind === 'JSON' ? 'TEXT' : kind}`,
    );
    db.exec(
      `CREATE TABLE IF NOT EXISTS ${name} (turn INTEGER, ${defs.join(', ')},
        PRIMARY KEY (${['turn', ...key].join(', ')})) STRICT`,
    );
    for (const on of indexes)
      db.exec(
        `CREATE INDEX IF NOT EXISTS idx_${name}_${on.join('_')} ON ${name} (${on.join(', ')})`,
      );
  }
  for (const [name, select] of Object.entries(VIEWS))
    db.exec(`CREATE VIEW IF NOT EXISTS ${name} AS ${select}`);
}

function encode(kind: Kind, value: unknown): SQLInputValue {
  if (value === undefined || value === null) return null;
  if (kind === 'BOOL') return value ? 1 : 0;
  if (kind === 'JSON') return JSON.stringify(value);
  return value as SQLInputValue;
}

type Insert = <T extends TableName>(table: T, row: Row<T>) => void;

function inserter(db: DatabaseSync, turn: number): Insert {
  const prepared = new Map(
    tables.map(([name, { columns }]) => {
      const names = Object.keys(columns);
      return [
        name,
        db.prepare(
          `INSERT INTO ${name} (turn, ${names.join(', ')}) VALUES (?${', ?'.repeat(names.length)})`,
        ),
      ];
    }),
  );
  return (table, row) => {
    const values = row as Record<string, unknown>;
    prepared
      .get(table)!
      .run(
        turn,
        ...Object.entries(TABLES[table].columns).map(([column, kind]) =>
          encode(kind, values[column]),
        ),
      );
  };
}

/** one row per coordinate: identical copies of a region (map exports) are
 *  dropped, differing ones are returned separately */
function splitRegions(all: Region[]): {
  regions: Region[];
  conflicts: Region[];
} {
  const first = new Map<string, string>();
  const regions: Region[] = [];
  const conflicts: Region[] = [];
  for (const r of all) {
    const key = `${r.x} ${r.y} ${r.plane}`;
    const json = JSON.stringify(r);
    const seen = first.get(key);
    if (seen === undefined) {
      first.set(key, json);
      regions.push(r);
    } else if (seen !== json) conflicts.push(r);
  }
  return { regions, conflicts };
}

const at = (r: RegionRef | undefined) => ({
  region_x: r?.x,
  region_y: r?.y,
  region_plane: r?.plane,
});

function insertRegion(insert: Insert, r: Region): void {
  const region = at(r);
  insert('regions', {
    x: r.x,
    y: r.y,
    plane: r.plane,
    id: r.id,
    terrain: r.terrain,
    name: r.name,
    description: r.description,
    visibility: r.visibility,
    island: r.island,
    peasants: r.peasants,
    silver: r.silver,
    horses: r.horses,
    trees: r.trees,
    saplings: r.saplings,
    recruits: r.recruits,
    wage: r.wage,
    entertainment: r.entertainment,
    schemes: r.schemes,
    effects: r.effects,
    tags: r.tags,
  });
  r.resources.forEach((e, seq) => {
    insert('region_resources', {
      ...region,
      seq,
      id: e.id,
      type: e.type,
      number: e.number,
      skill: e.skill,
      tags: e.tags,
    });
  });
  r.borders.forEach((e, seq) => {
    insert('region_borders', {
      ...region,
      seq,
      id: e.id,
      type: e.type,
      direction: e.direction,
      direction_name: e.directionName,
      percent: e.percent,
      tags: e.tags,
    });
  });
  for (const [item, price] of Object.entries(r.prices))
    insert('region_prices', { ...region, item, price });
  for (const [kind, list] of [
    ['unit', r.travelUnits],
    ['ship', r.travelShips],
  ] as const)
    list.forEach(({ name, code }, seq) => {
      insert('region_travel', { ...region, seq, kind, name, code });
    });
}

function insertModel(insert: Insert, model: Model, regions: Region[]): void {
  for (const p of model.parties)
    insert('parties', {
      id: p.id,
      code: p.code,
      own: p.own,
      name: p.name,
      race: p.race,
      race_prefix: p.racePrefix,
      magic_school: p.magicSchool,
      person_count: p.personCount,
      heroes: p.heroes,
      max_heroes: p.maxHeroes,
      score: p.score,
      average_score: p.averageScore,
      age: p.age,
      recruit_cost: p.recruitCost,
      immigrants: p.immigrants,
      max_immigrants: p.maxImmigrants,
      missed_turns: p.missedTurns,
      alliance_id: p.allianceId,
      alliance_joined: p.allianceJoined,
      email: p.email,
      banner: p.banner,
      locale: p.locale,
      options: p.options,
      items: p.items,
      tags: p.tags,
    });
  for (const u of model.units) {
    insert('units', {
      id: u.id,
      code: u.code,
      ...at(u.region),
      name: u.name,
      description: u.description,
      party_id: u.partyId,
      race: u.race,
      true_race: u.trueRace,
      race_prefix: u.racePrefix,
      number: u.number,
      building_id: u.buildingId,
      ship_id: u.shipId,
      group_id: u.groupId,
      follows_id: u.followsId,
      mage_id: u.mageId,
      other_party_id: u.otherPartyId,
      combat_status: u.combatStatus,
      combat_status_name: u.combatStatusName,
      weight: u.weight,
      aura: u.aura,
      max_aura: u.maxAura,
      hero: u.hero,
      guarding: u.guarding,
      health: u.health,
      hungry: u.hungry,
      silver: u.silver,
      traitor: u.traitor,
      party_hidden: u.partyHidden,
      unaided: u.unaided,
      stealth: u.stealth,
      temp: u.temp,
      alias: u.alias,
      private_note: u.privateNote,
      spells: u.spells,
      combat_spells: u.combatSpells,
      effects: u.effects,
      commands: u.commands,
      tags: u.tags,
    });
    u.items.forEach((e, seq) => {
      insert('unit_items', {
        unit_id: u.id,
        seq,
        item: e.name,
        count: e.count,
      });
    });
    u.skills.forEach((e, seq) => {
      insert('unit_skills', {
        unit_id: u.id,
        seq,
        skill: e.name,
        level: e.level,
        points: e.points,
      });
    });
  }
  for (const r of regions) insertRegion(insert, r);
  for (const b of model.buildings)
    insert('buildings', {
      id: b.id,
      code: b.code,
      ...at(b.region),
      name: b.name,
      description: b.description,
      type: b.type,
      true_type: b.trueType,
      size: b.size,
      party_id: b.partyId,
      owner_id: b.ownerId,
      effects: b.effects,
      tags: b.tags,
    });
  for (const s of model.ships)
    insert('ships', {
      id: s.id,
      code: s.code,
      ...at(s.region),
      name: s.name,
      description: s.description,
      type: s.type,
      number: s.number,
      size: s.size,
      party_id: s.partyId,
      captain_id: s.captainId,
      coast: s.coast,
      coast_name: s.coastName,
      damage: s.damage,
      capacity: s.capacity,
      cargo: s.cargo,
      speed: s.speed,
      effects: s.effects,
      tags: s.tags,
    });
  model.messages.forEach((m, seq) => {
    insert('messages', {
      seq,
      id: m.id,
      section: m.section,
      type: m.type,
      text: m.text,
      unit_id: m.unitId,
      ...at(m.region),
      regions: m.regions,
      command: m.command,
      battle_x: m.battle?.x,
      battle_y: m.battle?.y,
      battle_plane: m.battle?.plane,
      battle_side: m.battleSide,
      battle_row: m.battleRow,
      name: m.name,
      party_id: m.partyId,
      factions: m.factions,
      tags: m.tags,
    });
  });
  model.allies.forEach((a, seq) => {
    insert('allies', {
      seq,
      id: a.id,
      name: a.name,
      status: a.status,
      status_flags: a.statusFlags,
      party_id: a.partyId,
      group_id: a.groupId,
      tags: a.tags,
    });
  });
  for (const a of model.alliances)
    insert('alliances', {
      id: a.id,
      name: a.name,
      leader_id: a.leaderId,
      tags: a.tags,
    });
  for (const g of model.groups)
    insert('groups', {
      id: g.id,
      name: g.name,
      race_prefix: g.racePrefix,
      tags: g.tags,
    });
  for (const s of model.spells)
    insert('spells', {
      id: s.id,
      name: s.name,
      level: s.level,
      rank: s.rank,
      info: s.info,
      syntax: s.syntax,
      class: s.class,
      far: s.far,
      ocean: s.ocean,
      ship: s.ship,
      familiar: s.familiar,
      components: s.components,
      tags: s.tags,
    });
  for (const p of model.potions)
    insert('potions', {
      id: p.id,
      name: p.name,
      level: p.level,
      description: p.description,
      ingredients: p.ingredients,
      tags: p.tags,
    });
  for (const b of model.battles) {
    const region = at(b.region);
    insert('battles', {
      ...region,
      winner_side: b.winnerSide,
      own_won: b.ownWon,
      complete: b.complete,
    });
    for (const { index, ...side } of b.sides)
      insert('battle_sides', {
        ...region,
        side: index,
        name: side.name,
        party_id: side.partyId,
        abbrev: side.abbrev,
        dead: side.dead,
        fled: side.fled,
        survived: side.survived,
        own: side.own,
      });
    b.units.forEach((u, seq) => {
      insert('battle_units', {
        ...region,
        seq,
        unit_id: u.unitId,
        side: u.side,
        dead: u.dead,
        survived: u.survived,
        fled: u.fled,
        hits: u.hits,
        kills: u.kills,
      });
    });
    b.spells.forEach((s, seq) => {
      insert('battle_spells', {
        ...region,
        seq,
        mage_id: s.mageId,
        spell: s.spell,
        kills: s.kills,
      });
    });
  }
}

/** a refused database must stay untouched, so this runs before the schema */
function checkAppendable(db: DatabaseSync, model: Model): void {
  const { user_version } = db.prepare('PRAGMA user_version').get() as {
    user_version: number;
  };
  const { tables: count } = db
    .prepare('SELECT count(*) AS tables FROM sqlite_master')
    .get() as { tables: number };
  if (count === 0) return;
  if (user_version !== USER_VERSION)
    throw new Error(
      `refusing to append to a database with user_version ${user_version}; expected ${USER_VERSION}`,
    );
  // E2 and E3 may both call themselves "Eressea"; mixing them would
  // silently replace each other's turns, so the epoch has to match too.
  const other = db
    .prepare(
      'SELECT game, epoch FROM reports WHERE game IS NOT ? OR epoch IS NOT ? LIMIT 1',
    )
    .get(model.game ?? null, model.epoch ?? null) as
    | { game: string | null; epoch: number | null }
    | undefined;
  if (other)
    throw new Error(
      `refusing to append ${model.game} (Zeitalter ${model.epoch}) turn ${model.turn} to a database holding ${other.game} (Zeitalter ${other.epoch}); use a separate database per game`,
    );
}

export function toSqlite(
  model: Model,
  path: string,
  opts: { append?: boolean | undefined } = {},
): { rows: number; conflicts: Region[] } {
  if (model.turn === undefined)
    throw new Error('cannot write SQLite: no Runde (turn) in VERSION block');
  const turn = model.turn;
  const { regions, conflicts } = splitRegions(model.regions);
  // a fresh database is built aside, so a failed import keeps the old file
  const target = opts.append ? path : `${path}.${process.pid}.tmp`;
  if (!opts.append) rmSync(target, { force: true });
  const db = new DatabaseSync(target);
  try {
    if (opts.append) checkAppendable(db, model);
    db.exec('BEGIN');
    createSchema(db);
    db.exec(`PRAGMA user_version = ${USER_VERSION}`);
    for (const [name] of tables)
      db.prepare(`DELETE FROM ${name} WHERE turn = ?`).run(turn);
    const insert = inserter(db, turn);
    insert('reports', {
      game: model.game,
      epoch: model.epoch,
      build: model.build,
      base: model.base,
      max_units: model.maxUnits,
      charset: model.charset,
      cr_version: model.crVersion,
      block_counts: model.blockCounts,
      translations: model.translations,
      // differing region copies have no row of their own, but must not get lost
      unknown_blocks: [
        ...model.unknownBlocks,
        ...conflicts.map((r) => ({
          type: 'REGION',
          header: `${r.x} ${r.y} ${r.plane}`,
          data: r,
        })),
      ],
      tags: model.tags,
    });
    insertModel(insert, model, regions);
    db.exec('COMMIT');
  } catch (err) {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
    if (!opts.append) rmSync(target, { force: true });
    throw err;
  }
  db.close();
  if (!opts.append) renameSync(target, path);
  return { rows: regions.length, conflicts };
}
