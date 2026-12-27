// The output model: one entry per CR block, English field names, values as
// the CR writes them. skills/cr-convert/references/schema.md maps CR tags
// to these names; src/sqlite.ts uses the same names in snake_case.

/** tags without a named field, so nothing from the CR gets lost */
export type ExtraTags = Record<string, string | number | (string | number)[]>;

interface Tagged {
  tags?: ExtraTags | undefined;
}

export interface RegionRef {
  x: number;
  y: number;
  plane: number;
}

export interface Skill {
  name: string;
  points?: number | undefined;
  level?: number | undefined;
}

export interface CombatSpell extends Tagged {
  slot: number;
  name?: string | undefined;
  level?: number | undefined;
}

export interface Item {
  name: string;
  count?: number | undefined;
}

export interface Unit extends Tagged {
  id: string;
  /** the id in base 36, as players and orders write it */
  code?: string | undefined;
  region?: RegionRef | undefined;
  name?: string | undefined;
  description?: string | undefined;
  /** the visible party; may be a disguise */
  partyId?: string | undefined;
  race?: string | undefined;
  /** real race, when disguised */
  trueRace?: string | undefined;
  racePrefix?: string | undefined;
  number?: number | undefined;
  buildingId?: string | undefined;
  shipId?: string | undefined;
  groupId?: string | undefined;
  /** the unit this unit follows */
  followsId?: string | undefined;
  /** the mage whose familiar this unit is */
  mageId?: string | undefined;
  /** the party an allied or own unit pretends to belong to */
  otherPartyId?: string | undefined;
  combatStatus?: number | undefined;
  /** decoded `combatStatus` (server `enum status_t`) */
  combatStatusName?: string | undefined;
  /** 1/100 GE */
  weight?: number | undefined;
  aura?: number | undefined;
  maxAura?: number | undefined;
  hero: boolean;
  guarding: boolean;
  /** health as text, e.g. "erschöpft" */
  health?: string | undefined;
  hungry: boolean;
  silver?: number | undefined;
  /** looks like one of ours, but is not */
  traitor: boolean;
  partyHidden: boolean;
  unaided: boolean;
  stealth?: number | undefined;
  /** temporary alias id, own units only */
  temp?: number | undefined;
  /** permanent alias id, own units only */
  alias?: number | undefined;
  privateNote?: string | undefined;
  skills: Skill[];
  spells: string[];
  combatSpells: CombatSpell[];
  items: Item[];
  effects: string[];
  commands: string[];
}

export interface Party extends Tagged {
  id: string;
  code?: string | undefined;
  /** the party the report belongs to: the server writes it first */
  own: boolean;
  name?: string | undefined;
  race?: string | undefined;
  racePrefix?: string | undefined;
  magicSchool?: string | undefined;
  personCount?: number | undefined;
  heroes?: number | undefined;
  maxHeroes?: number | undefined;
  score?: number | undefined;
  /** average score of parties of the same age */
  averageScore?: number | undefined;
  age?: number | undefined;
  recruitCost?: number | undefined;
  immigrants?: number | undefined;
  maxImmigrants?: number | undefined;
  /** rounds without orders */
  missedTurns?: number | undefined;
  allianceId?: string | undefined;
  /** turn the party joined the alliance */
  allianceJoined?: number | undefined;
  email?: string | undefined;
  banner?: string | undefined;
  locale?: string | undefined;
  options: Record<string, number>;
  items: Item[];
}

export interface Resource extends Tagged {
  id: string;
  type?: string | undefined;
  number?: number | undefined;
  /** skill level needed to mine it */
  skill?: number | undefined;
}

/** astral scheme region visible from here */
export interface Scheme extends Tagged {
  x: number;
  y: number;
  name?: string | undefined;
}

export interface Border extends Tagged {
  id: string;
  type?: string | undefined;
  direction?: number | undefined;
  directionName?: string | undefined;
  percent?: number | undefined;
}

export interface Traveller {
  name: string;
  code?: string | undefined;
}

export interface Region extends Tagged {
  x: number;
  y: number;
  plane: number;
  id?: string | undefined;
  terrain?: string | undefined;
  name?: string | undefined;
  description?: string | undefined;
  /** reduced sight level; absent when an own unit is there */
  visibility?: string | undefined;
  island?: string | undefined;
  peasants?: number | undefined;
  silver?: number | undefined;
  horses?: number | undefined;
  trees?: number | undefined;
  saplings?: number | undefined;
  recruits?: number | undefined;
  wage?: number | undefined;
  entertainment?: number | undefined;
  resources: Resource[];
  borders: Border[];
  prices: Record<string, number>;
  schemes: Scheme[];
  effects: string[];
  /** units that travelled through this turn */
  travelUnits: Traveller[];
  /** ships that travelled through this turn */
  travelShips: Traveller[];
}

export interface Building extends Tagged {
  id: string;
  code?: string | undefined;
  region?: RegionRef | undefined;
  name?: string | undefined;
  description?: string | undefined;
  type?: string | undefined;
  trueType?: string | undefined;
  size?: number | undefined;
  partyId?: string | undefined;
  /** the owning unit */
  ownerId?: string | undefined;
  effects: string[];
}

export interface Ship extends Tagged {
  id: string;
  code?: string | undefined;
  region?: RegionRef | undefined;
  name?: string | undefined;
  description?: string | undefined;
  type?: string | undefined;
  number?: number | undefined;
  size?: number | undefined;
  partyId?: string | undefined;
  /** the commanding unit */
  captainId?: string | undefined;
  coast?: number | undefined;
  coastName?: string | undefined;
  /** percent */
  damage?: number | undefined;
  /** 1/100 GE */
  capacity?: number | undefined;
  /** 1/100 GE */
  cargo?: number | undefined;
  speed?: number | undefined;
  effects: string[];
}

export interface Message extends Tagged {
  /** not unique within a report */
  id: string;
  section?: string | undefined;
  /** hash of the server's message type name */
  type?: string | undefined;
  text?: string | undefined;
  unitId?: string | undefined;
  region?: RegionRef | undefined;
  regions?: RegionRef[] | undefined;
  /** the order that caused the message */
  command?: string | undefined;
  /** region of the enclosing `BATTLE` block */
  battle?: RegionRef | undefined;
  /** army the message belongs to, when it can be told */
  battleSide?: number | undefined;
  battleRow?: number | undefined;
  /** army name, on army headers */
  name?: string | undefined;
  /** party of the army, on army headers */
  partyId?: string | undefined;
  /** display string of the parties involved */
  factions?: string | undefined;
}

/** a party the owner helps (`ALLIANZ` block) — not an alliance itself */
export interface Ally extends Tagged {
  /** the helped party */
  id: string;
  name?: string | undefined;
  /** server bitmask */
  status?: number | undefined;
  statusFlags?: string[] | undefined;
  /** the party that helps */
  partyId?: string | undefined;
  /** set when only this group helps */
  groupId?: string | undefined;
}

/** the report owner's alliance (`ALLIANCE` block) */
export interface Alliance extends Tagged {
  id: string;
  name?: string | undefined;
  /** the leading party */
  leaderId?: string | undefined;
}

export interface Group extends Tagged {
  id: string;
  name?: string | undefined;
  racePrefix?: string | undefined;
}

export interface SpellComponent {
  name: string;
  amount?: number | undefined;
  /** the cost scales with the level */
  linear?: boolean | undefined;
}

export interface Spell extends Tagged {
  id: string;
  name?: string | undefined;
  level?: number | undefined;
  rank?: number | undefined;
  info?: string | undefined;
  syntax?: string | undefined;
  /** normal, combat, precombat or postcombat */
  class?: string | undefined;
  far: boolean;
  ocean: boolean;
  ship: boolean;
  familiar: boolean;
  components: SpellComponent[];
}

export interface Potion extends Tagged {
  id: string;
  name?: string | undefined;
  level?: number | undefined;
  description?: string | undefined;
  ingredients: string[];
}

export interface BattleSide {
  index: number;
  name?: string | undefined;
  partyId?: string | undefined;
  abbrev?: string | undefined;
  dead?: number | undefined;
  fled?: number | undefined;
  survived?: number | undefined;
  own: boolean;
}

export interface BattleUnit {
  unitId?: string | undefined;
  side?: number | undefined;
  dead?: number | undefined;
  survived?: number | undefined;
  fled?: number | undefined;
  hits?: number | undefined;
  kills?: number | undefined;
}

export interface BattleSpell {
  mageId?: string | undefined;
  spell?: string | undefined;
  /** persons killed by the spell */
  kills?: number | undefined;
}

/** derived from the `MESSAGE` blocks under one `BATTLE` header */
export interface Battle {
  region: RegionRef;
  sides: BattleSide[];
  units: BattleUnit[];
  spells: BattleSpell[];
  /** index of the only side with survivors, else null */
  winnerSide: number | null;
  /** whether the winner is the report owner, null without a winner */
  ownWon: boolean | null;
  /** every army header has a summary and vice versa */
  complete: boolean;
}

/** a block, or the rest of one, that no named field took */
export interface UnknownBlock extends Tagged {
  type: string;
  /** first token of the header after the block type */
  header: string;
  region?: RegionRef | undefined;
  /** the block a subblock belongs to, unless that is the region */
  parent?: { type: string; id: string } | undefined;
}

export interface Model extends Tagged {
  /** bump when the shape of the JSON changes */
  schemaVersion: 3;
  charset: string;
  /** format version from the `VERSION` header */
  crVersion?: string | undefined;
  game?: string | undefined;
  turn?: number | undefined;
  /** 2 = E2, 3 = E3 */
  epoch?: number | undefined;
  /** server version, e.g. "31.3.1" */
  build?: string | undefined;
  /** number base of the short codes */
  base?: number | undefined;
  /** unit limit per party */
  maxUnits?: number | undefined;
  translations: Record<string, string>;
  unknownBlocks: UnknownBlock[];
  blockCounts: Record<string, number>;
  parties: Party[];
  units: Unit[];
  regions: Region[];
  messages: Message[];
  buildings: Building[];
  ships: Ship[];
  allies: Ally[];
  alliances: Alliance[];
  groups: Group[];
  spells: Spell[];
  potions: Potion[];
  battles: Battle[];
}
