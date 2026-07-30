# GitHub Pages Deployment — Design

**Date:** 2026-07-30
**Goal:** Deploy `apps/website` to GitHub Pages at `https://apperside.github.io/react-render-insights/`, automatically on relevant pushes to `main`.

## Decisions

- **Mechanism:** official GitHub Pages actions (`actions/configure-pages` → `actions/upload-pages-artifact` → `actions/deploy-pages`). No `gh-pages` branch.
- **URL:** project subpath `apperside.github.io/react-render-insights/` (no custom domain).
- **Trigger:** push to `main` filtered to `apps/website/**`, `packages/core/**` (core changes affect the demos), and the workflow file itself; plus `workflow_dispatch` for manual deploys.

## Changes

### 1. `.github/workflows/deploy-pages.yml` (new)

Two jobs, standard Pages topology:

- **build:** checkout → setup-node 20 + npm cache → `npm ci` → `npm run build` (builds `packages/core`, required by the website's babel plugin) → `npm --workspace apps/website run build` with `VITE_BASE_PATH=/react-render-insights/` → `cp build/index.html build/404.html` (GitHub Pages SPA fallback so deep links like `/examples/counter` survive refresh) → upload `apps/website/build` as the Pages artifact.
- **deploy:** `actions/deploy-pages` into the `github-pages` environment.

Permissions scoped to `contents: read`, `pages: write`, `id-token: write`. Concurrency group `pages` with `cancel-in-progress` so overlapping deploys don't race. `HUSKY: 0` like the other workflows.

### 2. `apps/website/vite.config.ts`

Add `base: process.env.VITE_BASE_PATH || '/'`. Local dev and existing builds are unchanged (`/`); only the Pages workflow sets the env var.

### 3. `apps/website/src/App.tsx`

Add `basepath: import.meta.env.BASE_URL` to `createRouter` options. Vite derives `BASE_URL` from `base`, so the router follows the deploy target automatically and this is a no-op locally.

### Not changed

- Asset imports go through Vite's pipeline and respect `base` automatically.
- `DocumentHead` canonical/og:url tags derive from `window.location` at runtime — subpath-safe.

## One-time setup

Repo Settings → Pages → Source = "GitHub Actions" (done via `gh api` POST `/repos/apperside/react-render-insights/pages` with `build_type: workflow`).

## Verification

- Local: default `npm --workspace apps/website run build` output unchanged (asset URLs start with `/assets/`); `VITE_BASE_PATH=/react-render-insights/` build prefixes asset URLs with `/react-render-insights/assets/`; tsc error count unchanged vs baseline (8 pre-existing).
- Remote: workflow run green; site loads at the Pages URL; client-side navigation and a hard refresh on `/react-render-insights/examples/counter` both work; demo highlights functional.
