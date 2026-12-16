// @vitest-environment node
import { combine, latestTag, nextVersion, parseBump, releaseNotes } from './release.mjs';
import { describe, expect, it } from 'vitest';

import { readFileSync } from 'node:fs';

const pr = (number, body, title = `PR ${number}`) => ({ subject: title, pr: { number, title, body } });

describe('parseBump', () => {
  it.each(['patch', 'minor', 'major'])('reads %s', (bump) => {
    expect(parseBump(`Version bump: ${bump}\n\ntext`)).toBe(bump);
  });

  it.each(['version bump: MAJOR', '**Version bump:** major', '- Version bump: `major`', 'Version bump: major.'])(
    'ignores case and formatting in %s',
    (line) => expect(parseBump(`text\r\n${line}\r\nmore`)).toBe('major'),
  );

  it.each([null, undefined, '', 'Just a description', '<!-- Version bump: major -->'])(
    'is a patch without the line: %s',
    (body) => expect(parseBump(body)).toBe('patch'),
  );

  it.each(['Version bump: mjaor', 'Version bump:', 'Version bump: patch or minor'])(
    'rejects %s',
    (body) => expect(() => parseBump(body)).toThrow('must be one of patch, minor or major'),
  );
});

describe('a description that also talks about the version bump', () => {
  const body = 'Version bump: minor\n\n## What changed\n- **Version bump:** the line now sets the version.';

  it('uses only the first line', () => expect(parseBump(body)).toBe('minor'));

  it('keeps the later text in the notes', () => {
    expect(releaseNotes(body)).toBe('## What changed\n- **Version bump:** the line now sets the version.');
  });
});

describe('nextVersion', () => {
  const tags = ['v1.0.9', 'v1.0.17', 'v1.0.2', 'not-a-version', 'v9.9', 'v9.0.0-beta'];

  it('bumps the highest tag by number', () => {
    expect(latestTag(tags)).toBe('v1.0.17');
    expect(nextVersion(tags, 'patch')).toBe('1.0.18');
    expect(nextVersion(tags, 'minor')).toBe('1.1.0');
    expect(nextVersion(tags, 'major')).toBe('2.0.0');
  });

  it('starts from zero without tags', () => {
    expect(nextVersion([], 'patch')).toBe('0.0.1');
  });
});

describe('releaseNotes', () => {
  it('removes the version line and hidden hints', () => {
    expect(releaseNotes('<!-- hint -->\nVersion bump: minor\n\n## What changed\nNew page.')).toBe('## What changed\nNew page.');
  });

  it('keeps shell characters unchanged', () => {
    const text = 'Uses `code`, "quotes", $HOME, $(whoami) and \'single\' \\ 100%';
    expect(releaseNotes(text)).toBe(text);
  });

  it('is empty for an unfilled template, which is still a patch', () => {
    const template = readFileSync('.github/pull_request_template.md', 'utf-8');
    expect(releaseNotes(template)).toBe('');
    expect(parseBump(template)).toBe('patch');
  });
});

describe('combine', () => {
  it('uses the largest bump and lists the newest change first', () => {
    const { bump, notes } = combine([pr(2, 'Newest\n\nVersion bump: patch'), pr(1, 'Older\n\nVersion bump: minor')]);
    expect(bump).toBe('minor');
    expect(notes).toBe('Newest\n\n---\n\nOlder');
  });

  it('counts a rebase-merged pull request once', () => {
    expect(combine([pr(1, 'Change'), pr(1, 'Change')]).notes).toBe('Change');
  });

  it('falls back to the title when the description is empty', () => {
    expect(combine([pr(1, null, 'Fix the menu')])).toEqual({ bump: 'patch', notes: 'Fix the menu' });
  });

  it('treats a direct push as a patch, whatever its message says', () => {
    expect(combine([{ subject: 'feat!: quick fix', pr: null }])).toEqual({ bump: 'patch', notes: 'feat!: quick fix' });
  });
});
