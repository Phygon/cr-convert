// Convert a decoded CR text into a queryable model.
//
// Block structure (wiki.eressea.de "CR Format"): a CR is a flat sequence of
// blocks. A block without an id is a subblock of the last preceding block
// with an id, so TALENTE / SPRUECHE / KAMPFZAUBER / GEGENSTAENDE /
// COMMANDS / EFFECTS belong to the EINHEIT before them, and GRENZE /
// RESOURCE / PREISE / DURCHREISE / DURCHSCHIFFUNG belong to the REGION
// before them. EINHEIT, BURG and SCHIFF carry no coordinates of their own;
// the REGION they follow is their location. Header ids are decimal in
// Eressea CRs, even though VERSION carries `Basis 36` (base36 is used for
// the short codes in the human-readable report, e.g. (zzz1) = id 1679581).

import { deriveBattles } from './battles.ts';
import {
  type CrTag,
  isTagLine,
  parseHeader,
  parseTag,
  trimStart,
} from './cr/parse.ts';
import type {
  Alliance,
  Ally,
  Border,
  Building,
  CombatSpell,
  ExtraTags,
  Group,
  Item,
  Message,
  Model,
  Party,
  Potion,
  Region,
  RegionRef,
  Resource,
  Scheme,
  Ship,
  Spell,
  Traveller,
  Unit,
} from './model.ts';

/** decode a `direction_t` value (server kernel/direction.h) */
const DIRECTIONS = [
  'northwest',
  'northeast',
  'east',
  'southeast',
  'southwest',
  'west',
] as const;
function directionName(direction: number | undefined): string | undefined {
  return direction !== undefined &&
    direction >= 0 &&
    direction < DIRECTIONS.length
    ? DIRECTIONS[direction]
    : undefined;
}

/** decode `Kampfstatus` (server `enum status_t`, kernel/status.h) */
const COMBAT_STATUS = [
  'aggro',
  'fight',
  'behind',
  'chicken',
  'avoid',
  'flee',
] as const;
function combatStatusName(status: number | undefined): string | undefined {
  return status !== undefined && status >= 0 && status < COMBAT_STATUS.length
    ? COMBAT_STATUS[status]
    : undefined;
}

/** decode the `Status` bitmask of ALLIANZ blocks (server kernel/ally.h) */
const ALLY_FLAGS: ReadonlyArray<readonly [number, string]> = [
  [1, 'money'],
  [2, 'fight'],
  [4, 'observe'],
  [8, 'give'],
  [16, 'guard'],
  [32, 'fstealth'],
  [64, 'travel'],
];
function allyStatusFlags(status: number | undefined): string[] | undefined {
  if (status === undefined) return undefined;
  return ALLY_FLAGS.filter(([bit]) => (status & bit) !== 0).map(
    ([, name]) => name,
  );
}

/** tags consumed by a named field; the rest is kept as `tags` */
const used = new WeakSet<CrTag>();

/** tags as an object, numeric-aware, repeated keys become arrays;
 *  undefined when there are none */
function collectTags(tags: CrTag[]): ExtraTags | undefined {
  const out: ExtraTags = {};
  for (const t of tags) {
    const value =
      t.numeric && /^-?\d+$/.test(t.value.trim()) ? Number(t.value) : t.value;
    const prev = out[t.key];
    if (prev === undefined) out[t.key] = value;
    else if (Array.isArray(prev)) prev.push(value);
    else out[t.key] = [prev, value];
  }
  return tags.length > 0 ? out : undefined;
}

/** parse a "x y plane" coordinate triple (CR `region`/`regions` tags) */
function regionOf(text: string | undefined): RegionRef | undefined {
  if (text === undefined) return undefined;
  const parts = text.trim().split(/\s+/);
  if (parts.length !== 3 || !parts.every((p) => /^-?\d+$/.test(p)))
    return undefined;
  const [x, y, plane] = parts.map(Number) as [number, number, number];
  return { x, y, plane };
}

/** "name (code)"; the server writes the letter l as L in short codes */
function travellerOf(text: string): Traveller {
  const m = /^(.*) \(([0-9a-zL]+)\)$/s.exec(text);
  return m ? { name: m[1]!, code: m[2]!.toLowerCase() } : { name: text };
}

/** the id in base 36, as players and orders write it */
function codeOf(id: string): string | undefined {
  return /^\d+$/.test(id) ? Number(id).toString(36) : undefined;
}

interface Block {
  type: string;
  /** first token after the block type — the id for EINHEIT/PARTEI/BURG/SCHIFF/MESSAGE */
  head: string;
  x: number;
  y: number;
  plane: number;
  tags: CrTag[];
}

type Owner =
  | { kind: 'unit'; unit: Unit }
  | { kind: 'party'; party: Party }
  | { kind: 'region'; region: Region }
  | { kind: 'building'; building: Building }
  | { kind: 'ship'; ship: Ship }
  | { kind: 'spell'; spell: Spell }
  | { kind: 'potion'; potion: Potion }
  | null;

function last(tags: CrTag[], key: string): CrTag | undefined {
  return tags.filter((t) => t.key === key).at(-1);
}

function str(tags: CrTag[], key: string): string | undefined {
  const tag = last(tags, key);
  if (tag) used.add(tag);
  return tag?.value;
}

function num(tags: CrTag[], key: string): number | undefined {
  const tag = last(tags, key);
  if (!tag || !/^-?\d+$/.test(tag.value.trim())) return undefined;
  used.add(tag);
  return Number.parseInt(tag.value.trim(), 10);
}

function has(tags: CrTag[], key: string): boolean {
  const tag = last(tags, key);
  if (tag) used.add(tag);
  return tag !== undefined;
}

/** tag values in order, for blocks whose lines are bare `"value"` (key '') */
function values(tags: CrTag[]): string[] {
  const list = tags.filter((t) => t.key === '');
  for (const t of list) used.add(t);
  return list.map((t) => t.value);
}

function itemsOf(tags: CrTag[]): Item[] {
  return tags.map((t) => ({ name: t.key, count: num(tags, t.key) }));
}

/** two numbers in one value, as in `TALENTE` and `KOMPONENTEN` */
function pair(tag: CrTag): [number, number] | undefined {
  const m = /^(-?\d+)\s+(-?\d+)$/.exec(tag.value.trim());
  if (!m) return undefined;
  used.add(tag);
  return [Number(m[1]), Number(m[2])];
}

export function parseModel(text: string, charset: string): Model {
  const model: Model = {
    schemaVersion: 3,
    charset,
    translations: {},
    unknownBlocks: [],
    blockCounts: {},
    parties: [],
    units: [],
    regions: [],
    messages: [],
    buildings: [],
    ships: [],
    allies: [],
    alliances: [],
    groups: [],
    spells: [],
    potions: [],
    battles: [],
  };
  let game: string | undefined;
  let base: number | undefined;
  let turn: number | undefined;
  let epoch: number | undefined;
  let build: string | undefined;
  let maxUnits: number | undefined;

  let current: Block | null = null;
  let owner: Owner = null;
  // the last block with an id; subblocks have none and belong to it
  let parent: { type: string; id: string } | undefined;
  // Region subblocks follow the last REGION, even across MESSAGE blocks.
  let region: Region | undefined;
  let lastRegion: RegionRef | undefined;
  // ALLIANZ blocks follow the PARTEI or GRUPPE they belong to.
  let allyParty: string | undefined;
  let allyGroup: string | undefined;
  // MESSAGE blocks between a BATTLE header and the next top-level block
  // belong to that battle.
  let lastBattle: RegionRef | undefined;

  const ingest = (b: Block): void => {
    // Any top-level block (header with an id) other than MESSAGE ends the
    // battle run; subblocks (no id) never do.
    if (b.type !== 'MESSAGE' && b.head !== '') lastBattle = undefined;
    model.blockCounts[b.type] = (model.blockCounts[b.type] ?? 0) + 1;
    if (b.head !== '')
      parent =
        b.type === 'REGION' || b.type === 'VERSION'
          ? undefined
          : { type: b.type, id: b.head };
    // where this block's unused tags go; unset = `unknownBlocks`
    let sink: { tags?: ExtraTags | undefined } | undefined;
    let known = true;
    switch (b.type) {
      case 'VERSION':
        sink = model;
        if (b.head !== '') model.crVersion = b.head;
        game = str(b.tags, 'Spiel');
        base = num(b.tags, 'Basis');
        turn = num(b.tags, 'Runde');
        epoch = num(b.tags, 'Zeitalter');
        build = str(b.tags, 'Build');
        maxUnits = num(b.tags, 'max_units');
        owner = null;
        break;
      case 'PARTEI': {
        const party: Party = {
          id: b.head,
          code: codeOf(b.head),
          own: model.parties.length === 0,
          name: str(b.tags, 'Parteiname'),
          race: str(b.tags, 'Typ'),
          racePrefix: str(b.tags, 'typprefix'),
          magicSchool: str(b.tags, 'Magiegebiet'),
          personCount: num(b.tags, 'Anzahl Personen'),
          heroes: num(b.tags, 'heroes'),
          maxHeroes: num(b.tags, 'max_heroes'),
          score: num(b.tags, 'Punkte'),
          averageScore: num(b.tags, 'Punktedurchschnitt'),
          age: num(b.tags, 'age'),
          recruitCost: num(b.tags, 'Rekrutierungskosten'),
          immigrants: num(b.tags, 'Anzahl Immigranten'),
          maxImmigrants: num(b.tags, 'Max. Immigranten'),
          missedTurns: num(b.tags, 'nmr'),
          allianceId: str(b.tags, 'alliance'),
          allianceJoined: num(b.tags, 'joined'),
          email: str(b.tags, 'email'),
          banner: str(b.tags, 'banner'),
          locale: str(b.tags, 'locale'),
          options: {},
          items: [],
        };
        model.parties.push(party);
        sink = party;
        allyParty = b.head;
        allyGroup = undefined;
        owner = { kind: 'party', party };
        break;
      }
      case 'OPTIONEN':
        if (owner?.kind === 'party')
          for (const t of b.tags) {
            const n = num(b.tags, t.key);
            if (n !== undefined) owner.party.options[t.key] = n;
          }
        break;
      case 'EINHEIT': {
        const unit: Unit = {
          id: b.head,
          code: codeOf(b.head),
          region: lastRegion,
          name: str(b.tags, 'Name'),
          partyId: str(b.tags, 'Partei'),
          race: str(b.tags, 'Typ'),
          racePrefix: str(b.tags, 'typprefix'),
          number: num(b.tags, 'Anzahl'),
          buildingId: str(b.tags, 'Burg'),
          shipId: str(b.tags, 'Schiff'),
          combatStatus: num(b.tags, 'Kampfstatus'),
          combatStatusName: combatStatusName(num(b.tags, 'Kampfstatus')),
          weight: num(b.tags, 'weight'),
          aura: num(b.tags, 'Aura'),
          maxAura: num(b.tags, 'Auramax'),
          mageId: str(b.tags, 'familiarmage'),
          hero: has(b.tags, 'hero'),
          guarding: has(b.tags, 'bewacht'),
          health: str(b.tags, 'hp'),
          hungry: (num(b.tags, 'hunger') ?? 0) !== 0,
          silver: num(b.tags, 'Silber'),
          followsId: str(b.tags, 'folgt'),
          groupId: str(b.tags, 'gruppe'),
          trueRace: str(b.tags, 'wahrerTyp'),
          description: str(b.tags, 'Beschr'),
          otherPartyId: str(b.tags, 'Anderepartei'),
          traitor: has(b.tags, 'Verraeter'),
          partyHidden: has(b.tags, 'Parteitarnung'),
          temp: num(b.tags, 'temp'),
          alias: num(b.tags, 'alias'),
          unaided: has(b.tags, 'unaided'),
          stealth: num(b.tags, 'Tarnung'),
          privateNote: str(b.tags, 'privat'),
          skills: [],
          spells: [],
          combatSpells: [],
          items: [],
          effects: [],
          commands: [],
        };
        model.units.push(unit);
        sink = unit;
        owner = { kind: 'unit', unit };
        break;
      }
      case 'TALENTE':
        if (owner?.kind === 'unit')
          for (const t of b.tags) {
            const m = pair(t);
            owner.unit.skills.push({
              name: t.key,
              points: m?.[0],
              level: m?.[1],
            });
          }
        break;
      case 'SPRUECHE':
        if (owner?.kind === 'unit') owner.unit.spells.push(...values(b.tags));
        break;
      case 'KAMPFZAUBER':
        if (owner?.kind === 'unit') {
          const zauber: CombatSpell = {
            slot: b.x,
            name: str(b.tags, 'name'),
            level: num(b.tags, 'level'),
          };
          owner.unit.combatSpells.push(zauber);
          sink = zauber;
        }
        break;
      case 'GEGENSTAENDE':
        if (owner?.kind === 'unit') owner.unit.items.push(...itemsOf(b.tags));
        else if (owner?.kind === 'party')
          owner.party.items.push(...itemsOf(b.tags));
        break;
      case 'EFFECTS': {
        if (!owner || owner.kind === 'party') break;
        const list = values(b.tags);
        if (owner?.kind === 'unit') owner.unit.effects.push(...list);
        else if (owner?.kind === 'region') owner.region.effects.push(...list);
        else if (owner?.kind === 'building')
          owner.building.effects.push(...list);
        else if (owner?.kind === 'ship') owner.ship.effects.push(...list);
        break;
      }
      case 'COMMANDS':
        if (owner?.kind === 'unit') owner.unit.commands.push(...values(b.tags));
        break;
      case 'BURG': {
        const building: Building = {
          id: b.head,
          code: codeOf(b.head),
          region: lastRegion,
          name: str(b.tags, 'Name'),
          description: str(b.tags, 'Beschr'),
          type: str(b.tags, 'Typ'),
          trueType: str(b.tags, 'wahrerTyp'),
          partyId: str(b.tags, 'Partei'),
          ownerId: str(b.tags, 'Besitzer'),
          size: num(b.tags, 'Groesse'),
          effects: [],
        };
        model.buildings.push(building);
        sink = building;
        owner = { kind: 'building', building };
        break;
      }
      case 'SCHIFF': {
        const ship: Ship = {
          id: b.head,
          code: codeOf(b.head),
          region: lastRegion,
          name: str(b.tags, 'Name'),
          description: str(b.tags, 'Beschr'),
          type: str(b.tags, 'Typ'),
          number: num(b.tags, 'Anzahl'),
          partyId: str(b.tags, 'Partei'),
          captainId: str(b.tags, 'Kapitaen'),
          size: num(b.tags, 'Groesse'),
          coast: num(b.tags, 'Kueste'),
          coastName: directionName(num(b.tags, 'Kueste')),
          damage: num(b.tags, 'Schaden'),
          capacity: num(b.tags, 'capacity'),
          cargo: num(b.tags, 'cargo'),
          speed: num(b.tags, 'speed'),
          effects: [],
        };
        model.ships.push(ship);
        sink = ship;
        owner = { kind: 'ship', ship };
        break;
      }
      case 'MESSAGE': {
        // one tag lists all regions: "x y plane, x y plane", or is empty
        const regions: RegionRef[] = [];
        for (const t of b.tags) {
          if (t.key !== 'regions') continue;
          const refs = t.value.trim() ? t.value.split(',').map(regionOf) : [];
          if (!refs.every((r) => r !== undefined)) continue;
          regions.push(...refs);
          used.add(t);
        }
        const at = last(b.tags, 'region');
        const atRef = regionOf(at?.value);
        if (at && atRef) used.add(at);
        const message: Message = {
          id: b.head,
          section: str(b.tags, 'section'),
          type: str(b.tags, 'type'),
          text: str(b.tags, 'rendered') ?? values(b.tags).join('\n'),
          unitId: str(b.tags, 'unit'),
          region: atRef,
          regions: regions.length > 0 ? regions : undefined,
          command: str(b.tags, 'command'),
          battle: lastBattle,
          battleSide: lastBattle ? num(b.tags, 'index') : undefined,
          name: str(b.tags, 'name'),
          partyId: str(b.tags, 'faction'),
          factions: str(b.tags, 'factions'),
          battleRow: num(b.tags, 'row'),
        };
        model.messages.push(message);
        sink = message;
        owner = null;
        break;
      }
      case 'BATTLE':
        lastBattle = { x: b.x, y: b.y, plane: b.plane };
        owner = null;
        break;
      case 'REGION': {
        const added: Region = {
          x: b.x,
          y: b.y,
          plane: b.plane,
          terrain: str(b.tags, 'Terrain'),
          name: str(b.tags, 'Name'),
          description: str(b.tags, 'Beschr'),
          visibility: str(b.tags, 'visibility'),
          island: str(b.tags, 'Insel'),
          peasants: num(b.tags, 'Bauern'),
          silver: num(b.tags, 'Silber'),
          horses: num(b.tags, 'Pferde'),
          trees: num(b.tags, 'Baeume'),
          saplings: num(b.tags, 'Schoesslinge'),
          recruits: num(b.tags, 'Rekruten'),
          wage: num(b.tags, 'Lohn'),
          entertainment: num(b.tags, 'Unterh'),
          id: str(b.tags, 'id'),
          resources: [],
          schemes: [],
          borders: [],
          prices: {},
          effects: [],
          travelShips: [],
          travelUnits: [],
        };
        model.regions.push(added);
        sink = added;
        region = added;
        lastRegion = { x: b.x, y: b.y, plane: b.plane };
        owner = { kind: 'region', region: added };
        break;
      }
      case 'RESOURCE':
        if (region) {
          const resource: Resource = {
            id: b.head,
            type: str(b.tags, 'type'),
            skill: num(b.tags, 'skill'),
            number: num(b.tags, 'number'),
          };
          region.resources.push(resource);
          sink = resource;
        } else known = false;
        break;
      case 'SCHEMEN':
        if (region) {
          const scheme: Scheme = { x: b.x, y: b.y, name: str(b.tags, 'Name') };
          region.schemes.push(scheme);
          sink = scheme;
        } else known = false;
        break;
      case 'GRENZE':
        if (region) {
          const direction = num(b.tags, 'richtung');
          const border: Border = {
            id: b.head,
            type: str(b.tags, 'typ'),
            direction,
            directionName: directionName(direction),
            percent: num(b.tags, 'prozent'),
          };
          region.borders.push(border);
          sink = border;
        } else known = false;
        break;
      case 'PREISE':
        if (region)
          for (const t of b.tags) {
            const n = num(b.tags, t.key);
            if (n !== undefined) region.prices[t.key] = n;
          }
        break;
      case 'DURCHSCHIFFUNG':
        region?.travelShips.push(...values(b.tags).map(travellerOf));
        break;
      case 'DURCHREISE':
        region?.travelUnits.push(...values(b.tags).map(travellerOf));
        break;
      case 'TRANSLATION':
        // a second, different value stays unused and ends up in unknownBlocks
        for (const t of b.tags) {
          if (!Object.hasOwn(model.translations, t.key))
            model.translations[t.key] = t.value;
          if (model.translations[t.key] === t.value) used.add(t);
        }
        break;
      case 'ALLIANZ': {
        const ally: Ally = {
          id: b.head,
          name: str(b.tags, 'Parteiname'),
          status: num(b.tags, 'Status'),
          statusFlags: allyStatusFlags(num(b.tags, 'Status')),
          partyId: allyParty,
          groupId: allyGroup,
        };
        model.allies.push(ally);
        sink = ally;
        owner = null;
        break;
      }
      case 'ALLIANCE': {
        const alliance: Alliance = {
          id: b.head,
          name: str(b.tags, 'name'),
          leaderId: str(b.tags, 'leader'),
        };
        model.alliances.push(alliance);
        sink = alliance;
        owner = null;
        break;
      }
      case 'GRUPPE': {
        const group: Group = {
          id: b.head,
          name: str(b.tags, 'name'),
          racePrefix: str(b.tags, 'typprefix'),
        };
        model.groups.push(group);
        sink = group;
        allyGroup = b.head;
        owner = null;
        break;
      }
      case 'ZAUBER': {
        const spell: Spell = {
          id: b.head,
          name: str(b.tags, 'name'),
          level: num(b.tags, 'level'),
          rank: num(b.tags, 'rank'),
          info: str(b.tags, 'info'),
          syntax: str(b.tags, 'syntax'),
          class: str(b.tags, 'class'),
          far: has(b.tags, 'far'),
          ocean: has(b.tags, 'ocean'),
          ship: has(b.tags, 'ship'),
          familiar: has(b.tags, 'familiar'),
          components: [],
        };
        model.spells.push(spell);
        sink = spell;
        owner = { kind: 'spell', spell };
        break;
      }
      case 'KOMPONENTEN':
        if (owner?.kind === 'spell')
          for (const t of b.tags) {
            const m = pair(t);
            owner.spell.components.push({
              name: t.key,
              amount: m?.[0],
              linear: m && m[1] === 1,
            });
          }
        break;
      case 'TRANK': {
        const potion: Potion = {
          id: b.head,
          name: str(b.tags, 'Name'),
          level: num(b.tags, 'Stufe'),
          description: str(b.tags, 'Beschr'),
          ingredients: [],
        };
        model.potions.push(potion);
        sink = potion;
        owner = { kind: 'potion', potion };
        break;
      }
      case 'ZUTATEN':
        if (owner?.kind === 'potion')
          owner.potion.ingredients.push(...values(b.tags));
        break;
      default:
        known = false;
        break;
    }
    const rest = collectTags(b.tags.filter((t) => !used.has(t)));
    if (sink) {
      if (rest) sink.tags = { ...sink.tags, ...rest };
    } else if (rest || !known) {
      model.unknownBlocks.push({
        type: b.type,
        header: b.head,
        region: lastRegion,
        // TRANSLATION has no id but is not a subblock
        parent: b.head === '' && b.type !== 'TRANSLATION' ? parent : undefined,
        tags: rest,
      });
    }
  };

  for (const rawLine of text.split('\n')) {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
    if (line.length === 0) continue;
    const stripped = trimStart(line);
    if (stripped.startsWith(';')) continue;
    if (isTagLine(stripped)) {
      if (current) current.tags.push(parseTag(stripped));
      continue;
    }
    const header = parseHeader(line);
    if (!header) continue;
    if (current) ingest(current);
    const space = stripped.indexOf(' ');
    const head =
      space < 0 ? '' : (stripped.slice(space + 1).split(/\s+/)[0] ?? '');
    current = {
      type: header.type,
      head,
      x: header.x,
      y: header.y,
      plane: header.plane,
      tags: [],
    };
  }
  if (current) ingest(current);

  if (game !== undefined) model.game = game;
  if (base !== undefined) model.base = base;
  if (turn !== undefined) model.turn = turn;
  if (epoch !== undefined) model.epoch = epoch;
  if (build !== undefined) model.build = build;
  if (maxUnits !== undefined) model.maxUnits = maxUnits;
  model.battles = deriveBattles(model);
  return model;
}
