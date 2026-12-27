import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const fixture = new URL('./fixtures/tiny.cr', import.meta.url).pathname;
const cli = new URL('../src/cli.ts', import.meta.url).pathname;

function run(
  args: string[],
  input?: string,
): { stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [cli, ...args], {
    input,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return { stdout: result.stdout, stderr: result.stderr };
}

describe('cr-convert CLI', () => {
  test('--summary prints counts, not the full model', () => {
    const { stdout } = run([fixture, '--summary']);
    const summary = JSON.parse(stdout) as {
      game: string;
      turn: number;
      counts: { units: number; regions: number };
    };
    assert.equal(summary.game, 'Eressea');
    assert.equal(summary.turn, 100);
    assert.equal(summary.counts.units, 2);
    assert.equal(summary.counts.regions, 2);
  });

  test('--only keeps just the requested collections', () => {
    const { stdout } = run([fixture, '--only', 'units,regions']);
    const model = JSON.parse(stdout) as {
      units: unknown[];
      regions: unknown[];
      parties: unknown[];
      ships: unknown[];
    };
    assert.equal(model.units.length, 2);
    assert.equal(model.regions.length, 2);
    assert.deepEqual(model.parties, []);
    assert.deepEqual(model.ships, []);
  });

  test('--compact emits one line', () => {
    const { stdout } = run([fixture, '--compact']);
    assert.equal(stdout.trim().split('\n').length, 1);
  });

  test('reads from stdin with -', () => {
    const { stdout } = run(['-'], readFileSync(fixture, 'utf8'));
    const model = JSON.parse(stdout) as { turn: number };
    assert.equal(model.turn, 100);
  });

  test('--version prints the package version', () => {
    const out = execFileSync(process.execPath, [cli, '--version'], {
      encoding: 'utf8',
    });
    assert.match(out.trim(), /^\d+\.\d+\.\d+$/);
  });

  test('rejects --only with --sqlite', () => {
    const result = spawnSync(
      process.execPath,
      [cli, fixture, '--sqlite', '--only', 'units'],
      { encoding: 'utf8' },
    );
    assert.notEqual(result.status, 0);
  });

  test('rejects --append without --sqlite', () => {
    const result = spawnSync(process.execPath, [cli, fixture, '--append'], {
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /--append applies to --sqlite only/);
  });

  test('rejects --only with --summary', () => {
    const result = spawnSync(
      process.execPath,
      [cli, fixture, '--summary', '--only', 'units'],
      { encoding: 'utf8' },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /--only applies to JSON output, not --summary/);
  });

  test('reports a missing input file without a stack trace', () => {
    const result = spawnSync(process.execPath, [cli, 'no-such-file.cr'], {
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /cannot read no-such-file\.cr/);
    assert.doesNotMatch(result.stderr, /node:internal/);
  });
});
