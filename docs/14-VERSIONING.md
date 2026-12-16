# Versioning & Release Guide

This document describes how the public-site app is versioned and released.

## Overview

Versioning is handled in four complementary layers:

1. **Release / semantic versioning** — human-readable `v1.2.3` tags tied to GitHub Releases.
2. **Build metadata** — version + git SHA + environment + timestamp embedded into every build at compile time.
3. **Runtime exposure** — the current version shown in the expanded sidebar, plus a `version.json` you can curl to see what's deployed.
4. **Content versioning** — Vite content-hashes assets so users never get stale bundles. A socket-based push notification for new versions is planned for later.

---

## 1. How build metadata is injected

`vite.config.ts` defines four compile-time globals (via Vite's `define`):

| Global               | Source                                                        |
| -------------------- | ------------------------------------------------------------- |
| `__APP_VERSION__`    | `VITE_APP_VERSION` env, else `0.0.0-dev`                      |
| `__BUILD_SHA__`      | `VITE_GIT_SHA` env, else short `git HEAD` (falls back to `unknown`) |
| `__BUILD_TIMESTAMP__`| Build time (ISO 8601)                                         |
| `__BUILD_ENVIRONMENT__` | `VITE_ENVIRONMENT` env, defaults to `development`          |

These are read in `src/version.ts`, which exports:

- `APP_VERSION` — the full metadata object
- `IS_PRODUCTION` — convenience boolean
- `formatVersion()` — display helper

> **Production display**: `formatVersion()` returns only `v1.2.3` in production.
> The git SHA and environment are intentionally **not** shown in prod. They are
> only appended for non-production builds (e.g. `v1.2.3 · a1b2c3d · development`).

Type declarations for the globals live in `src/vite-env.d.ts`.

## 2. `version.json` (what's deployed)

The `npm run generate:version` script (`scripts/generate-version.mjs`) writes
`public/version.json` before each build:

```json
{
  "version": "1.2.3",
  "sha": "a1b2c3d",
  "environment": "production",
  "buildTime": "2026-07-31T12:00:00.000Z"
}
```

- It runs automatically as part of `npm run build` (first step).
- The file is **gitignored** (`public/version.json`) — it is always regenerated.
- It is uploaded with the app, so `GET /version.json` on any deployed
  environment tells you exactly which build is live.

## 3. Sidebar version readout

The current version is displayed at the very bottom of the **expanded** sidebar
(`src/components/HomePage/HomePage.tsx`). It is hidden when the sidebar is
collapsed. In non-production builds, hovering it shows the build timestamp.

## 4. Planned: new-version push notifications

> Removed for now — a polling timer + refresh banner was not the right approach.
> A socket-based push solution will be worked out later so the app can notify
> users the moment a new build ships, without periodic polling.

## 5. Releasing a new version

Every merge to `main` is a release. The git tag is the **only** place the version is stored: it is not in
`package.json`, and nothing is committed back to `main`. Release notes are on
[GitHub Releases](https://github.com/Perfect-Toss/public-site/releases).

### The pull request description

```
Version bump: patch

## What changed
What is different, and why it matters to someone using the site.
```

| Line                    | Version change           |
| ----------------------- | ------------------------ |
| `Version bump: patch`, or no line | `1.0.0 -> 1.0.1` |
| `Version bump: minor`   | `1.0.0 -> 1.1.0`         |
| `Version bump: major`   | `1.0.0 -> 2.0.0`         |

- Only the first `Version bump:` line counts, and it is left out of the release notes. The rest of the description becomes the notes, or the PR
  title if the description is empty.
- A typo such as `Version bump: mjaor` fails **PR Checks**, and fixing the description reruns them.
- Titles and commit messages never affect the version.
- A direct push to `main` has no pull request, so it is a patch with the commit subject as its notes.

### What the deploy does

```
merge to main ──► Deploy to Development
                     1. run the tests and verify the environment config
                     2. work out the version: latest tag + the PR's "Version bump:" line
                     3. build with that version
                     4. push tag vX.Y.Z and create the GitHub release
                     5. upload to the development app

later, by hand ──► Deploy to Production <version> ──► checkout tag ──► build ──► production app
```

- The tag comes after the build, so a commit that doesn't build never becomes a release.
- If the upload fails, the tag already exists. Rerunning is safe: it keeps the same version.
- If several merges land while a deploy is running, the next deploy releases them together, with the
  largest bump and all of their notes.
- Rerunning an *old* run after a newer release fails on purpose, so it can't put older code on
  development under a newer version.
- A manual run from a topic branch deploys that branch to development without releasing it. It shows a
  version like `1.0.17-3-gabc1234`: three commits after v1.0.17.
- The production deploy releases nothing. It checks out the requested tag, verifies that commit is on
  `main`, builds it and uploads it. Blank version = the latest tag.

## 6. CI wiring

Both deploy workflows pass `VITE_APP_VERSION` and `VITE_GIT_SHA` to the build, so every deployed build
embeds its exact version and commit, and print them in the run summary. `VITE_ENVIRONMENT` is set per
workflow (`production` / `development`). `pr-checks.yml` sets none of them, so its validation builds are
`0.0.0-dev`, like local ones.

## Files involved

| File                                          | Purpose                                    |
| --------------------------------------------- | ------------------------------------------ |
| `vite.config.ts`                              | Injects `__APP_VERSION__`, `__BUILD_SHA__`, `__BUILD_TIMESTAMP__`, `__BUILD_ENVIRONMENT__` |
| `src/vite-env.d.ts`                           | Type declarations for injected globals     |
| `src/version.ts`                              | Version metadata + display helpers         |
| `scripts/generate-version.mjs`                | Writes `public/version.json`               |
| `src/components/HomePage/HomePage.tsx`        | Sidebar version readout                    |
| `.github/workflows/deploy-development.yml`    | Builds, releases and deploys `main` to development |
| `.github/workflows/deploy-production.yml`     | Deploys a chosen release tag to production |
| `.github/workflows/pr-checks.yml`                    | Builds + tests pull requests               |
| `.github/pull_request_template.md`            | The description format, with the `Version bump:` line |
| `scripts/release.mjs`                         | Works out the version and release notes    |
| `scripts/release.test.mjs`                    | Tests for those rules                      |
