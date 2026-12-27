import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

const skillsRoot = new URL('../skills/', import.meta.url).pathname;

function skillDirs(): string[] {
  return readdirSync(skillsRoot, { withFileTypes: true })
    .filter(
      (e) =>
        e.isDirectory() && existsSync(join(skillsRoot, e.name, 'SKILL.md')),
    )
    .map((e) => e.name)
    .sort();
}

function frontmatterName(text: string): string | undefined {
  const match = text.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return undefined;
  return match[1]!.match(/^name:\s*(\S+)\s*$/m)?.[1];
}

function hubReferences(text: string): string[] {
  return [
    ...new Set(
      [...text.matchAll(/`references\/([\w.-]+\.md)`/g)].map((m) => m[1]!),
    ),
  ];
}

describe('agent skills', () => {
  test('schema.md names every field of the model', () => {
    const read = (path: string) =>
      readFileSync(new URL(path, import.meta.url), 'utf8');
    const fields = [
      ...read('../src/model.ts').matchAll(/^ {2}(\w+)\??:/gm),
    ].map((m) => m[1]!);
    const documented = new Set(
      [
        ...read('../skills/cr-convert/references/schema.md').matchAll(
          /`([^`\n]+)`/g,
        ),
      ].flatMap((m) => m[1]!.match(/\w+/g) ?? []),
    );
    assert.ok(fields.length > 0);
    assert.deepEqual(
      fields.filter((f) => !documented.has(f)),
      [],
    );
  });

  test('install-skills.sh links every skill', () => {
    const script = readFileSync(
      new URL('../scripts/install-skills.sh', import.meta.url),
      'utf8',
    );
    const listed = script.match(/^for skill in (.*); do$/m)?.[1]?.split(' ');
    assert.deepEqual(listed?.sort(), skillDirs());
  });

  test('frontmatter name matches the skill folder', () => {
    for (const dir of skillDirs()) {
      const text = readFileSync(join(skillsRoot, dir, 'SKILL.md'), 'utf8');
      assert.equal(frontmatterName(text), dir, `${dir}/SKILL.md`);
    }
  });

  test('every references/ file linked from a hub exists', () => {
    for (const dir of skillDirs()) {
      const text = readFileSync(join(skillsRoot, dir, 'SKILL.md'), 'utf8');
      for (const ref of hubReferences(text)) {
        assert.ok(
          existsSync(join(skillsRoot, dir, 'references', ref)),
          `${dir}/SKILL.md links missing references/${ref}`,
        );
      }
    }
  });

  test('every references/ file on disk is linked from its hub', () => {
    for (const dir of skillDirs()) {
      const refsDir = join(skillsRoot, dir, 'references');
      if (!existsSync(refsDir)) continue;
      const text = readFileSync(join(skillsRoot, dir, 'SKILL.md'), 'utf8');
      const linked = new Set(hubReferences(text));
      for (const file of readdirSync(refsDir).filter((f) =>
        f.endsWith('.md'),
      )) {
        assert.ok(
          linked.has(file),
          `${dir}/references/${file} not linked from ${dir}/SKILL.md`,
        );
      }
    }
  });
});
