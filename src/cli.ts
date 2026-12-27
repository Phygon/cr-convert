#!/usr/bin/env node
// Convert an Eressea computer report (CR) into a queryable form: JSON
// (default) or SQLite (`--sqlite`).
//
//   cr-convert report.cr                  # JSON on stdout
//   cr-convert report.cr --out out.json   # JSON to a file
//   cr-convert report.cr --sqlite --out db.sqlite
//   cr-convert report.cr --summary        # counts only, no full model
//   cat report.cr | cr-convert -          # read from stdin
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Command } from 'commander';
import { parseModel } from './convert.ts';
import { decodeCr } from './cr/decode.ts';
import type { Model } from './model.ts';
import { toSqlite } from './sqlite.ts';

interface Opts {
  json?: boolean;
  sqlite?: boolean;
  summary?: boolean;
  compact?: boolean;
  only?: string;
  quiet?: boolean;
  out?: string;
  force?: boolean;
  append?: boolean;
}

const COLLECTIONS = [
  'parties',
  'units',
  'regions',
  'messages',
  'buildings',
  'ships',
  'allies',
  'alliances',
  'groups',
  'spells',
  'potions',
  'battles',
] as const;
type Collection = (typeof COLLECTIONS)[number];

function readVersion(): string {
  try {
    const pkg = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    ) as { version?: unknown };
    return typeof pkg.version === 'string' ? pkg.version : '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/** never clobber an existing output by accident — require an explicit --force */
function ensureWritable(path: string, force: boolean | undefined): void {
  if (existsSync(path) && !force) {
    console.error(`refusing to overwrite ${path}; pass --force to replace it`);
    process.exit(1);
  }
}

function readInput(file: string): Buffer {
  // `-` reads the report from stdin, for pipelines like `cat report.cr | cr-convert -`
  return file === '-' ? readFileSync(0) : readFileSync(file);
}

function summaryOf(model: Model): Record<string, unknown> {
  return {
    schemaVersion: model.schemaVersion,
    charset: model.charset,
    game: model.game,
    base: model.base,
    turn: model.turn,
    counts: {
      parties: model.parties.length,
      units: model.units.length,
      regions: model.regions.length,
      messages: model.messages.length,
      buildings: model.buildings.length,
      ships: model.ships.length,
      allies: model.allies.length,
      alliances: model.alliances.length,
      groups: model.groups.length,
      spells: model.spells.length,
      potions: model.potions.length,
      battles: model.battles.length,
    },
    blockCounts: model.blockCounts,
  };
}

/** keep only the requested collections; the meta fields stay */
function onlyOf(model: Model, only: string[]): Model {
  const keep = new Set(only);
  const out: Model = {
    ...model,
    parties: keep.has('parties') ? model.parties : [],
    units: keep.has('units') ? model.units : [],
    regions: keep.has('regions') ? model.regions : [],
    messages: keep.has('messages') ? model.messages : [],
    buildings: keep.has('buildings') ? model.buildings : [],
    ships: keep.has('ships') ? model.ships : [],
    allies: keep.has('allies') ? model.allies : [],
    alliances: keep.has('alliances') ? model.alliances : [],
    groups: keep.has('groups') ? model.groups : [],
    spells: keep.has('spells') ? model.spells : [],
    potions: keep.has('potions') ? model.potions : [],
    battles: keep.has('battles') ? model.battles : [],
  };
  return out;
}

function writeJson(value: unknown, opts: Opts, compact: boolean): void {
  const json = compact ? JSON.stringify(value) : JSON.stringify(value, null, 2);
  if (opts.out) {
    ensureWritable(opts.out, opts.force);
    writeFileSync(opts.out, `${json}\n`);
    if (!opts.quiet)
      console.error(`wrote ${opts.out} (${Buffer.byteLength(json)} bytes)`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

const program = new Command();
program
  .name('cr-convert')
  .version(readVersion())
  .description(
    'convert an Eressea computer report (CR) to JSON (default) or SQLite',
  )
  .argument('<file>', 'the .cr file to read, or - for stdin')
  .option('--json', 'emit the JSON model (default)')
  .option('--sqlite', 'write a SQLite database instead')
  .option('--summary', 'print counts only, not the full model')
  .option('--compact', 'compact JSON, no indentation')
  .option(
    '--only <list>',
    'JSON only: comma-separated collections, e.g. --only units,regions',
  )
  .option('--quiet', 'suppress the confirmation line on stderr')
  .option(
    '--out <path>',
    'output path; default: stdout for --json/--summary, <file>.sqlite for --sqlite',
  )
  .option('--force', 'overwrite the output file if it already exists')
  .option(
    '--append',
    'SQLite only: add this turn to an existing database instead of replacing it',
  )
  .action((file: string, opts: Opts) => {
    const modes = [opts.json, opts.sqlite, opts.summary].filter(Boolean).length;
    if (modes > 1) {
      console.error('--json, --sqlite and --summary are mutually exclusive');
      process.exit(1);
    }
    if (opts.append && !opts.sqlite) {
      console.error('--append applies to --sqlite only');
      process.exit(1);
    }
    let only: Collection[] | undefined;
    if (opts.only !== undefined) {
      if (opts.sqlite) {
        console.error('--only applies to JSON output, not --sqlite');
        process.exit(1);
      }
      if (opts.summary) {
        console.error('--only applies to JSON output, not --summary');
        process.exit(1);
      }
      only = opts.only.split(',').map((s) => s.trim()) as Collection[];
      for (const name of only) {
        if (!(COLLECTIONS as readonly string[]).includes(name)) {
          console.error(
            `unknown collection "${name}"; expected one of ${COLLECTIONS.join(', ')}`,
          );
          process.exit(1);
        }
      }
    }
    let buffer: Buffer;
    try {
      buffer = readInput(file);
    } catch (err) {
      console.error(`cannot read ${file}: ${(err as Error).message}`);
      process.exit(1);
    }
    const decoded = decodeCr(
      buffer.buffer.slice(
        buffer.byteOffset,
        buffer.byteOffset + buffer.byteLength,
      ) as ArrayBuffer,
    );
    const model = parseModel(decoded.text, decoded.charset);

    if (opts.summary) {
      writeJson(summaryOf(model), opts, opts.compact ?? false);
    } else if (opts.sqlite) {
      if (opts.append && opts.force) {
        console.error('--append and --force are mutually exclusive');
        process.exit(1);
      }
      const target =
        opts.out ??
        (file === '-'
          ? 'report.sqlite'
          : `${file.replace(/\.cr$/i, '')}.sqlite`);
      if (!opts.append) ensureWritable(target, opts.force);
      const { rows, conflicts } = toSqlite(model, target, {
        append: opts.append,
      });
      if (conflicts.length > 0)
        console.error(
          `warning: differing duplicate regions, first copy kept, others in reports.unknown_blocks: ` +
            conflicts.map((r) => `(${r.x} ${r.y} ${r.plane})`).join(', '),
        );
      if (!opts.quiet)
        console.error(
          `wrote ${target}: ${model.parties.length} parties, ` +
            `${model.units.length} units, ${rows} regions, ` +
            `${model.messages.length} messages, ${model.buildings.length} buildings, ` +
            `${model.ships.length} ships`,
        );
    } else {
      const value = only ? onlyOf(model, only) : model;
      writeJson(value, opts, opts.compact ?? false);
    }
  });

program.parse();
