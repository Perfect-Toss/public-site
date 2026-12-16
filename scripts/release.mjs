/**
 * Release logic for the GitHub workflows.
 *
 *   node scripts/release.mjs check    PR Checks: is the "Version bump:" line valid?
 *   node scripts/release.mjs prepare  Deploy to Development: work out the version and release notes
 *
 * The git tag is the only place the version is stored. Nothing is committed back to the repo.
 */

import { appendFileSync, writeFileSync } from 'node:fs';

import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const BUMPS = ['major', 'minor', 'patch'];
const BUMP_LINE = /^[ \t>*_-]*version bump[ \t*_]*:[ \t*_`]*(.*?)[ \t*_`.]*$/gim;

/** A problem for whoever opened the PR or started the run, shown without a stack trace. */
export class ReleaseError extends Error {}

/** The description without Windows line endings and the template's hidden hints. */
const clean = (body) =>
  (body ?? '').replaceAll('\r\n', '\n').replace(/<!--.*?-->/gs, '').trim();

/** patch, minor or major. A description without the line is a patch; a typo is an error. */
export function parseBump(body) {
  const values = new Set(
    [...clean(body).matchAll(BUMP_LINE)].map((match) => match[1].trim().toLowerCase()),
  );
  if (values.size === 0) return 'patch';
  const [bump] = values;
  if (values.size > 1 || !BUMPS.includes(bump)) {
    const found = [...values].map((value) => value || '(empty)').join(', ');
    throw new ReleaseError(`"Version bump:" must be one of patch, minor or major. Found: ${found}.`);
  }
  return bump;
}

/** The description without the version line. Empty when only the template's headings are left. */
export function releaseNotes(body) {
  const notes = clean(body).replace(BUMP_LINE, '').replace(/\n{3,}/g, '\n\n').trim();
  return notes.replace(/^#{1,6}[ \t].*$/gm, '').trim() ? notes : '';
}

export function parseVersion(tag) {
  const match = /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag);
  return match && match.slice(1).map(Number);
}

/** The highest vX.Y.Z tag, compared as numbers. Other tags are ignored. */
export function latestTag(tags) {
  const order = new Intl.Collator('en', { numeric: true }).compare;
  return tags.filter(parseVersion).sort(order).at(-1);
}

export function nextVersion(tags, bump) {
  const [major, minor, patch] = parseVersion(latestTag(tags) ?? 'v0.0.0');
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/**
 * Bump and notes for everything merged since the last release, newest first.
 *
 * Usually that is one pull request. It is more when merges land faster than deploys run.
 * Each commit is `{ subject, pr }`, where `pr` is null for a direct push to main.
 */
export function combine(commits) {
  const seen = new Set();
  const bumps = ['patch'];
  const notes = [];
  for (const { subject, pr } of commits) {
    if (!pr) {
      notes.push(subject);
    } else if (!seen.has(pr.number)) {
      // A rebase merge puts several commits of one pull request on main.
      seen.add(pr.number);
      bumps.push(parseBump(pr.body));
      notes.push(releaseNotes(pr.body) || pr.title);
    }
  }
  const bump = BUMPS.find((candidate) => bumps.includes(candidate));
  return { bump, notes: notes.join('\n\n---\n\n') || 'No changes described.' };
}

const run = (command, ...args) => execFileSync(command, args, { encoding: 'utf-8' }).trim();
const lines = (text) => text.split('\n').filter(Boolean);

function mergedPullRequest(sha) {
  const pulls = JSON.parse(run('gh', 'api', `repos/{owner}/{repo}/commits/${sha}/pulls`));
  return pulls.find((pr) => pr.merged_at && pr.base.ref === 'main') ?? null;
}

function prepare() {
  const sha = run('git', 'rev-parse', 'HEAD');

  // A manual run from a topic branch deploys it without releasing: 1.0.17-3-gabc1234.
  if (process.env.GITHUB_REF_NAME !== 'main') {
    const version = run('git', 'describe', '--tags', '--long', '--match', 'v*').slice(1);
    return { sha, version, tag: '', notes: '' };
  }

  // A rerun of a released commit keeps its version, and can still finish a half-made release.
  const existing = latestTag(lines(run('git', 'tag', '--points-at', 'HEAD')));
  const newer = latestTag(lines(run('git', 'tag', '--contains', 'HEAD')));
  if (!existing && newer) {
    throw new ReleaseError(`This commit was already released as part of ${newer}. Rerun the newest deploy instead.`);
  }

  const tags = lines(run('git', 'tag', '--merged', 'HEAD')).filter((tag) => tag !== existing);
  const last = latestTag(tags);
  const commits = lines(
    run('git', 'log', '--first-parent', '--format=%H %s', last ? `${last}..HEAD` : 'HEAD'),
  ).map((line) => ({
    subject: line.slice(line.indexOf(' ') + 1),
    pr: mergedPullRequest(line.slice(0, line.indexOf(' '))),
  }));

  const { bump, notes } = combine(commits);
  const version = existing ? existing.slice(1) : nextVersion(tags, bump);
  return { sha, version, tag: `v${version}`, notes };
}

function main(command) {
  if (command === 'check') {
    console.log(`This will be a ${parseBump(process.env.PR_BODY)} release.`);
  } else if (command === 'prepare') {
    const { sha, version, tag, notes } = prepare();
    if (process.env.NOTES_FILE) writeFileSync(process.env.NOTES_FILE, `${notes}\n`);
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, `sha=${sha}\nversion=${version}\ntag=${tag}\n`);
    }
    console.log(tag ? `Releasing ${tag}` : `Not on main, so nothing is released. Building ${version}`);
  } else {
    throw new ReleaseError('Usage: node scripts/release.mjs check|prepare');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv[2]);
  } catch (error) {
    if (!(error instanceof ReleaseError)) throw error;
    console.error(`::error::${error.message}`);
    process.exit(1);
  }
}
