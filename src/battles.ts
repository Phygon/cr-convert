// Battle summaries, derived from the MESSAGE blocks under BATTLE headers.
//
// The server writes a battle in this order: for each army a header
// (`index`+`name`+`faction`), two lines about its enemies, then its roster
// (`row` lines and `unit` lines); after the last army the course of the
// battle, unit losses and hits, and one summary per army (`abbrev`).
// Messages are told apart by their tags, not by the `type` hash.
import type {
  Battle,
  BattleSide,
  BattleUnit,
  Message,
  Model,
} from './model.ts';

function tagNum(m: Message, key: string): number | undefined {
  const v = m.tags?.[key];
  return typeof v === 'number' ? v : undefined;
}

type Kind = 'header' | 'summary' | 'unit' | 'spell' | 'roster' | 'other';

function kindOf(m: Message): Kind {
  if (m.battleSide !== undefined) {
    if (m.tags?.['abbrev'] !== undefined) return 'summary';
    if (m.name !== undefined && m.partyId !== undefined) return 'header';
  }
  if (
    ['fallen', 'alive', 'run', 'hits', 'kills'].some(
      (key) => tagNum(m, key) !== undefined,
    )
  )
    return 'unit';
  if (m.tags?.['spell'] !== undefined && tagNum(m, 'dead') !== undefined)
    return 'spell';
  if (m.battleRow !== undefined || m.unitId !== undefined) return 'roster';
  return 'other';
}

/** set `battleSide` on messages that do not carry it themselves */
function assignSides(msgs: Message[], kinds: Kind[]): void {
  const sideOfUnit = new Map<string, number>();
  let army: number | undefined;
  let inRoster = false;
  msgs.forEach((m, i) => {
    const kind = kinds[i];
    if (kind === 'header') {
      army = m.battleSide;
      inRoster = false;
    } else if (kind === 'roster') {
      inRoster = true;
      // the course of the battle names units again; the roster came first
      if (
        army !== undefined &&
        m.unitId !== undefined &&
        !sideOfUnit.has(m.unitId)
      )
        sideOfUnit.set(m.unitId, army);
    } else if (kind !== 'other' || inRoster) {
      // the roster is over, what follows is about the battle as a whole
      army = undefined;
    }
    m.battleSide ??=
      (m.unitId === undefined ? undefined : sideOfUnit.get(m.unitId)) ?? army;
  });
}

function summarize(
  region: Battle['region'],
  msgs: Message[],
  ownPartyId: string | undefined,
): Battle {
  const kinds = msgs.map(kindOf);
  assignSides(msgs, kinds);
  const sides = new Map<number, BattleSide>();
  const headers = new Set<number>();
  const summaries = new Set<number>();
  const units: BattleUnit[] = [];
  const spells: Battle['spells'] = [];

  const sideOf = (index: number): BattleSide => {
    const side = sides.get(index) ?? { index, own: false };
    sides.set(index, side);
    return side;
  };
  // losses and hits of a unit are separate messages; a value that is
  // already taken starts a new entry instead of being overwritten
  const addUnit = (m: Message, values: Partial<BattleUnit>): void => {
    const set = Object.entries(values).filter(([, v]) => v !== undefined);
    const known = units.find(
      (u) =>
        m.unitId !== undefined &&
        u.unitId === m.unitId &&
        set.every(([key]) => u[key as keyof BattleUnit] === undefined),
    );
    if (known) Object.assign(known, Object.fromEntries(set));
    else
      units.push({
        unitId: m.unitId,
        side: m.battleSide,
        ...Object.fromEntries(set),
      });
  };

  msgs.forEach((m, i) => {
    switch (kinds[i]) {
      case 'header': {
        const index = m.battleSide!;
        headers.add(index);
        const side = sideOf(index);
        side.name = m.name;
        side.partyId = m.partyId;
        side.own = m.partyId === ownPartyId;
        break;
      }
      case 'summary': {
        const index = m.battleSide!;
        summaries.add(index);
        const side = sideOf(index);
        side.abbrev = String(m.tags!['abbrev']);
        side.dead = tagNum(m, 'dead');
        side.fled = tagNum(m, 'fled');
        side.survived = tagNum(m, 'survived');
        break;
      }
      case 'unit':
        addUnit(m, {
          dead: tagNum(m, 'fallen'),
          survived: tagNum(m, 'alive'),
          fled: tagNum(m, 'run'),
          hits: tagNum(m, 'hits'),
          kills: tagNum(m, 'kills'),
        });
        break;
      case 'spell': {
        const mage = m.tags!['mage'];
        spells.push({
          mageId: mage === undefined ? undefined : String(mage),
          spell: String(m.tags!['spell']),
          kills: tagNum(m, 'dead'),
        });
        break;
      }
    }
  });

  const sorted = [...sides.values()].sort((a, b) => a.index - b.index);
  const alive = sorted.filter((s) => (s.survived ?? 0) > 0);
  const winner = alive.length === 1 ? alive[0] : undefined;
  return {
    region,
    sides: sorted,
    units,
    spells,
    winnerSide: winner?.index ?? null,
    ownWon: winner?.own ?? null,
    complete:
      headers.size > 0 &&
      headers.size === summaries.size &&
      [...headers].every((i) => summaries.has(i)),
  };
}

/** also sets `battleSide` on the battle messages of the model */
export function deriveBattles(model: Model): Battle[] {
  const groups = new Map<string, Message[]>();
  for (const m of model.messages) {
    if (!m.battle) continue;
    const key = `${m.battle.x} ${m.battle.y} ${m.battle.plane}`;
    const list = groups.get(key);
    if (list) list.push(m);
    else groups.set(key, [m]);
  }
  const ownPartyId = model.parties.find((p) => p.own)?.id;
  return [...groups.values()].map((msgs) =>
    summarize(msgs[0]!.battle!, msgs, ownPartyId),
  );
}
