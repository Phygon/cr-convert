/**
 * Minimal parser for the Eressea computer report (CR) grammar, ported from
 * csmapfx `datakey::parse` / `datablock::parse` (datafile.cpp).
 *
 * A line is either
 *   a block header:  starts (after indentation) with A-Z, contains no quote
 *                    `REGION 3 7`, `UNIT 1234`, `FACTION n`, `;` starts a comment
 *   a tag:           starts with `"`, `-` or a digit, `"value";Key` or `123;Key`
 *
 * This module only recognises the grammar. Which blocks mean what lives in
 * src/convert.ts.
 */

export interface CrTag {
  key: string;
  value: string;
  numeric: boolean;
}

export interface CrBlock {
  type: string;
  x: number;
  y: number;
  plane: number;
  /** trailing non-numeric tokens on the header line (older CR dialects) */
  headerExtra?: string;
  tags: CrTag[];
}

export function trimStart(line: string): string {
  let i = 0;
  while (i < line.length && (line[i] === ' ' || line[i] === '\t')) i++;
  return line.slice(i);
}

/** A tag line carries its value: `"Testinsel";Insel`, `1;id`. */
export function isTagLine(s: string): boolean {
  const c = s[0];
  if (!c) return false;
  return c === '"' || c === '-' || (c >= '0' && c <= '9');
}

/** `"value";Key` -> { key, value, numeric:false }; `1234;id` -> numeric:true */
export function parseTag(line: string): CrTag {
  let semi = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (c === ';') semi = i;
    else if (c === '"') semi = -1; // a quote after ';' means the ';' belongs to the value
  }

  const key = semi >= 0 ? line.slice(semi + 1).trim() : '';
  let value = semi >= 0 ? line.slice(0, semi) : line;

  let numeric = true;
  if (value.startsWith('"')) {
    numeric = false;
    if (value.endsWith('"')) value = value.slice(1, -1);
    // server `write_quoted` escapes `"`, `\` and newlines
    value = value.replace(/\\(["\\n])/g, (_, c: string) =>
      c === 'n' ? '\n' : c,
    );
  }
  return { key, value, numeric };
}

/** `REGION 5 7` -> { type, x, y, plane }, `null` for anything that is not a block header. */
export function parseHeader(line: string): Omit<CrBlock, 'tags'> | null {
  const s = trimStart(line);
  const c = s[0];
  if (!c || c < 'A' || c > 'Z') return null; // block headers start with an uppercase letter

  const semi = s.indexOf(';');
  const body = semi >= 0 ? s.slice(0, semi) : s;

  const space = body.indexOf(' ');
  const type = space < 0 ? body : body.slice(0, space);
  if (type.includes('"')) return null;

  const fields =
    space < 0
      ? []
      : body
          .slice(space + 1)
          .split(/\s+/)
          .filter(Boolean);
  const x = toInt(fields[0]);
  const y = toInt(fields[1]);

  let plane = 0;
  let headerExtra: string | undefined;
  const third = fields[2];
  if (third !== undefined) {
    const p = toInt(third);
    if (p === null || third.trim() !== String(p)) headerExtra = third;
    else plane = p;
  }

  const block: Omit<CrBlock, 'tags'> = { type, x: x ?? 0, y: y ?? 0, plane };
  if (headerExtra !== undefined) block.headerExtra = headerExtra;
  return block;
}

function toInt(text: string | undefined): number | null {
  if (text === undefined) return null;
  const t = text.trim();
  if (!/^-?\d+$/.test(t)) return null;
  return Number.parseInt(t, 10);
}
