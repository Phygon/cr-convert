import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { isTagLine, parseHeader, parseTag } from '../src/cr/parse.ts';

describe('parseHeader', () => {
  test('parses coordinates and defaults the plane to 0', () => {
    assert.deepEqual(parseHeader('REGION 5 7'), {
      type: 'REGION',
      x: 5,
      y: 7,
      plane: 0,
    });
    assert.deepEqual(parseHeader('REGION 5 7 1'), {
      type: 'REGION',
      x: 5,
      y: 7,
      plane: 1,
    });
  });

  test('parses negative coordinates and single ids', () => {
    assert.deepEqual(parseHeader('BATTLE -5 4'), {
      type: 'BATTLE',
      x: -5,
      y: 4,
      plane: 0,
    });
    assert.deepEqual(parseHeader('EINHEIT 1679581'), {
      type: 'EINHEIT',
      x: 1679581,
      y: 0,
      plane: 0,
    });
  });

  test('parses id-less headers and keeps a non-numeric third field', () => {
    assert.deepEqual(parseHeader('VERSION'), {
      type: 'VERSION',
      x: 0,
      y: 0,
      plane: 0,
    });
    assert.deepEqual(parseHeader('REGION 5 7 extra'), {
      type: 'REGION',
      x: 5,
      y: 7,
      plane: 0,
      headerExtra: 'extra',
    });
  });

  test('returns null for non-headers', () => {
    assert.equal(parseHeader('"foo";bar'), null);
    assert.equal(parseHeader('123;id'), null);
    assert.equal(parseHeader(''), null);
  });
});

describe('parseTag', () => {
  test('parses quoted and numeric values', () => {
    assert.deepEqual(parseTag('"Testpartei";Parteiname'), {
      key: 'Parteiname',
      value: 'Testpartei',
      numeric: false,
    });
    assert.deepEqual(parseTag('450 5;Magie'), {
      key: 'Magie',
      value: '450 5',
      numeric: true,
    });
    assert.deepEqual(parseTag('-5;delta'), {
      key: 'delta',
      value: '-5',
      numeric: true,
    });
  });

  test('keeps semicolons inside quoted values', () => {
    assert.deepEqual(parseTag('"Hallo; Welt";rendered'), {
      key: 'rendered',
      value: 'Hallo; Welt',
      numeric: false,
    });
  });

  test('parses bare list entries without a key', () => {
    assert.deepEqual(parseTag('"Wert"'), {
      key: '',
      value: 'Wert',
      numeric: false,
    });
  });
});

describe('isTagLine', () => {
  test('recognises tag lines and rejects headers and comments', () => {
    assert.equal(isTagLine('123;id'), true);
    assert.equal(isTagLine('"x";y'), true);
    assert.equal(isTagLine('-5;z'), true);
    assert.equal(isTagLine('REGION 5 7'), false);
    assert.equal(isTagLine(';comment'), false);
    assert.equal(isTagLine(''), false);
  });
});
