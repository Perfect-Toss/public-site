# Perfect Toss Public Site

A React + TypeScript web application built with Vite, featuring Firebase authentication and automatic deployment to Azure.

## Features

- ⚛️ React 18 with TypeScript
- ⚡ Vite for blazing fast development
- 🔥 Firebase Authentication (Magic Link, Google, Apple)
- 🎨 Font Awesome icons
- 🚀 Automated deployment to Azure Static Web Apps
- 🔀 React Router for navigation
- 📝 OpenAPI type-safe API client

## Quick Start

### Prerequisites

- Node.js 20 or higher
- npm or yarn
- Firebase account
- Azure account (for deployment)

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   ```
   
4. Edit `.env` and add your Firebase configuration

5. Start development server:
   ```bash
   npm run dev
   ```

## Development

```bash
# Start dev server with HMR
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run linting
npm run lint

# Generate API types from OpenAPI spec
npm run generate:api
```

## Deployment

This project uses GitHub Actions to deploy to two Azure Static Web Apps from a single branch (`main`).

### Setup

- [Azure Deployment Guide](./docs/10-AZURE_DEPLOYMENT.md)
- [GitHub Secrets Setup](./docs/11-GITHUB_SECRETS_SETUP.md) — one secret set per GitHub environment

### Pipeline

- **Development**: every merge to `main` creates the release and deploys to the development app
- **Production**: manual — **Actions → Deploy to Production → Run workflow**. The `version` input picks
  which release to ship (blank = latest tag), so rolling back is just shipping an older version
- **Pull requests**: validated by `pr-checks.yml` (tests + build); they never deploy

See [Deployment Triggers](./docs/13-DEPLOYMENT_TRIGGERS.md) for the full flow.

### Releases & Versioning

Every merge to `main` is a release. The pull request description drives it, and the template has the format:

```
Version bump: patch

## What changed
What is different, and why it matters to someone using the site.
```

- **Version bump** is `patch`, `minor` or `major`. Without this line it is a patch. A typo fails the PR check.
- **The rest** of the description becomes the release notes on GitHub.
- PR titles and commit messages don't affect the version, so prefixes like `feat:` are optional.

The version is stored only in the `vX.Y.Z` git tag. Nothing is committed back to the repo, and local builds
show `0.0.0-dev`. The released version is shown at the bottom of the expanded sidebar and at `/version.json`.
See the [Versioning & Release Guide](./docs/14-VERSIONING.md) for details.

## Documentation

- [Firebase Setup](./docs/01-FIREBASE_SETUP.md)
- [Firebase Integration](./docs/02-FIREBASE_INTEGRATION.md)
- [Magic Link Authentication](./docs/03-MAGIC_LINK_AUTH.md)
- [Home Page](./docs/04-HOME_PAGE.md)
- [API Integration](./docs/05-API_INTEGRATION.md)
- [TypeScript Migration](./docs/06-TYPESCRIPT_MIGRATION.md)
- [API Management](./docs/07-API_MANAGEMENT.md)
- [Font Awesome Icons](./docs/08-FONT_AWESOME.md)
- [React Router Migration](./docs/09-REACT_ROUTER_MIGRATION.md)
- [Azure Deployment](./docs/10-AZURE_DEPLOYMENT.md)
- [GitHub Secrets Setup](./docs/11-GITHUB_SECRETS_SETUP.md)
- [Versioning & Release Guide](./docs/14-VERSIONING.md)

## Project Structure

```
public-site/
├── .github/
│   └── workflows/          # GitHub Actions workflows
├── docs/                   # Documentation
├── public/                 # Static assets
├── scripts/                # Build and utility scripts
└── src/
    ├── api/               # API client and types
    ├── assets/            # Images and static resources
    ├── components/        # React components
    ├── contexts/          # React contexts (Auth, etc.)
    └── firebase/          # Firebase configuration
```

## Technology Stack

- **Framework**: React 18
- **Language**: TypeScript 6
- **Build Tool**: Vite 5
- **Authentication**: Firebase Auth
- **Routing**: React Router v7
- **Icons**: Font Awesome
- **API Client**: openapi-fetch
- **Deployment**: Azure Static Web Apps
- **CI/CD**: GitHub Actions

## Icons

This project uses [Font Awesome](https://fontawesome.com/) for all icons. See [docs/08-FONT_AWESOME.md](./docs/08-FONT_AWESOME.md) for usage guide and examples.
