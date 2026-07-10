# Website Refactor — Design

**Date:** 2026-07-04
**Scope:** `apps/website` only (plus asset renames referenced by `apps/website/vite.config.ts`)
**Goal:** Refactor the Figma Make-generated website into clean, well-architected React code with zero visual or behavioral change. Performance work targets the marketing site; the demo pages' re-render problems are intentional product showcases and are preserved.

## Constraints

- **Pixel-identical rendering.** No visual change on any route, desktop or mobile.
- **Demo behavior preserved.** CounterDemo, TodoDemo, and ComplexDemo keep their deliberate re-render anti-patterns, `❌ ISSUE` comments, and `debug.render` logging. react-render-insights must highlight exactly what it highlights today.
- **CSS pipeline untouched.** The pre-compiled `index.css` stays the styling source of truth; only existing utility classes may be used (new classes silently do nothing — Tailwind is not in the build). `globals.css` stays as reference. Wiring Tailwind v4 properly is a recorded follow-up, not part of this refactor.
- **Vendored shadcn `ui/` primitives untouched** (`button`, `card`, `badge`, `input`, `checkbox`, `switch`, `slider`, `tabs`, `utils.ts`).
- **Router setup untouched:** `createRouter` config, `__root.tsx`, `*.lazy.tsx` file-based routes, `routeTree.gen.ts`.
- **`packages/core` is out of scope.** Its uncommitted WIP (`event-handlers.ts` "Coming Soon" alert) is left as-is.

## Phase 0 — Baseline prep

- Revert the uncommitted website WIP: restore `main.tsx` (global `init()` with visible toolbar), restore the three demo files, delete `use-rri.ts`. Per-demo activation was explored and rejected; global init is the intended behavior.
- Capture reference screenshots of all 5 routes (`/`, `/examples`, `/examples/counter`, `/examples/todo`, `/examples/complex`) at desktop (1440px) and mobile (390px) widths. These are the ground truth for every later phase.

## Phase 1 — Content extraction (`src/content/`)

Move repeated or structured data out of components into typed modules:

- `features.ts` — features array from `Features.tsx:16-73`
- `use-cases.ts` — from `UseCases.tsx:7-52`
- `how-it-works.ts` — steps from `HowItWorks.tsx:6-31`
- `comparison.ts` — comparison rows from `Comparison.tsx:7-22` (renamed from the misleading `features`) plus the inline USP array (`:132-147`)
- `installation.ts` — install commands as single constants feeding both clipboard and display (today each command string exists twice), including the babel config and wrap-app snippets
- `render-causes.ts` — one `RENDER_CAUSE_LEGEND` constant (hook/prop/class-state/parent + hex colors) replacing the four divergent copies in `Hero.tsx` (HERO_STATS colors), `Demo.tsx:122-127`, `ProblemSolution.tsx:94-98`, and `Features.tsx` prose
- `demos.ts` — the demos list already at module scope in `DemosList.tsx:8-33`, moved for consistency

One-off prose stays in its component. Data shapes get explicit TypeScript types (e.g. `RenderCause`, `Feature` with `icon: LucideIcon`, never `any`).

## Phase 2 — Shared components

Extract exactly what the duplication inventory demands, nothing speculative:

- `ColorLegend` — renders `RENDER_CAUSE_LEGEND`; used by `Demo` and `ProblemSolution`
- `HookNamesSnippet` — the "Hook 0 / Hook 1 / Hook 2" mono block duplicated in `Features.tsx:113-117` and `ProblemSolution.tsx:34-38`
- `NavLinks` — data-driven nav list used by both desktop and mobile Header (kills the 8× link + 4× underline-span repetition)
- `DemosOverview` — `SectionHeader` + `DemosList` + trailing paragraph, rendered by both `DemoShowcase.tsx` and `routes/examples.lazy.tsx` (near-identical today, byte-identical description string)
- Demo-page shell (presentational only; demo render behavior untouched):
  - `DemoPageLayout` — top-level motion wrapper + "← Back to Home" link + title/"Rendering Issues Present" badge header (duplicated across all three demos)
  - `PerformanceIssuesCard` — the red "Performance Issues in This Demo" card shell
  - `RenderCountCard` — the render-count stat card
- `Installation` restructure — steps 2–4 render once outside the per-tab map (today they render identically 3×; only step 1 differs per package manager)
- `GradientButton` — small wrapper (`cn()` over the existing `Button`) for the gradient class string repeated inline in Hero, FinalCTA, Header, and demos

## Phase 3 — Performance

- **Motion presets everywhere.** `FinalCTA`, `FeatureCard`, `Demo`, and the demo pages' page-level wrappers currently recreate inline `initial/animate/whileInView/transition` objects every render; they adopt `lib/motion-presets.ts` (adding presets where needed). Any remaining variants objects are hoisted to module scope.
- **Header.** Stable callbacks via `useCallback` + data-driven nav items instead of 8 fresh closures per render; Header re-renders on route change via `useLocation()` — keep, it's cheap, but the nav list becomes a memoized child.
- **LazySection.** Moves out of `routes/index.lazy.tsx` into its own component; the hand-rolled IntersectionObserver logic and the dead `lib/performance.ts:createSectionObserver` are unified into one implementation (use it or delete it — no two copies).
- **Web-vitals.** `onFID` no longer exists in web-vitals v5 and currently throws (swallowed); replace with `onINP`, keep dev-only console reporting.
- **No blanket memoization.** Static marketing sections receive no props and render once; wrapping them in `React.memo` is dead weight. Memoize only where a measurable re-render path exists (Header nav, LazySection children).

## Phase 4 — Cleanup (approved: full, including fake SEO)

- `lib/performance.ts`: delete the no-op `preloadCriticalAssets` (and its `App.tsx` call); fix web-vitals per Phase 3; standardize env access on `import.meta.env` (also in `ErrorBoundary.tsx` — `process.env` in a Vite client bundle is non-standard).
- `ErrorBoundary.handleReset`: drop the hash-router leftover (`window.location.hash = '#/'` does nothing under browser-history routing); navigate home properly.
- Unify the two error UIs: App's inline `RouteErrorComponent` duplicates the ErrorBoundary fallback — one shared error view.
- `DocumentHead`: remove preconnects to unsplash/google-fonts (never used), the fabricated `aggregateRating` (4.9/1234), and `twitter:creator @reactinsights`. Legitimate meta stays. The 139-line imperative head-mutation effect gets tidied but not replaced with a helmet library (YAGNI for a single-page marketing site).
- `Comparison.tsx`: delete the leftover TODO comment; rename `features` → comparison-specific name (Phase 1).
- `ComplexDemo.tsx`: `icon: any` → `LucideIcon`; drop the dead `avatar` field (set, never rendered).
- Assets: rename the three hashed PNGs to descriptive names (e.g. `demo-inspector-open.png`), update imports, delete the `figma:asset/*` aliases from `vite.config.ts`.
- Dependencies: align `@types/react` / `@types/react-dom` to `^18` (runtime is React 18.3; types are currently v19).
- `Attributions.md` stays (license attribution, harmless).
- Record in the gitignored `TODO` file: "Wire Tailwind v4 properly (vite plugin + globals.css as source, drop pre-compiled index.css) with pixel-parity verification."
- Fix the rendered marketing copy that instructs visitors to use `react-render-insights/babel`: the real plugin path is `react-render-insights/babel-plugin` (`HowItWorks.tsx:17`, `Installation.tsx` babel snippets). Approved exception to the zero-visual-change rule — the site currently gives wrong instructions.
- Fix the rendered API instructions (second approved copy exception, 2026-07-10): the site tells users to wrap their app in `<RenderInsights>` — that component does not exist — and to "Press Ctrl+Shift+D", a shortcut the library does not implement. Corrected copy: initialize with `init()` from `react-render-insights` (styles auto-injected, auto-disables in production) and use the floating toolbar to toggle highlights/inspector. Affects `HowItWorks` steps 03–04 and `Installation` step 3 snippet + step 4 text.

## Phase 5 — Demos (duplication only)

Only the presentational shells extracted in Phase 2 are applied. Every intentional anti-pattern stays byte-for-byte where possible: fat context with per-render value object (`ComplexDemo`), non-memoized expensive work and inline handlers (`CounterDemo`), per-render filters and handlers passed to list children (`TodoDemo`).

## Verification

Gate after **every** phase:

1. `npm run build --workspace apps/website` (vite build) passes
2. `tsc --noEmit` for the website passes
3. `eslint apps/website` passes
4. Screenshots of all 5 routes at both widths re-taken and compared against the Phase 0 baseline — any visible diff is a defect in the phase, fixed before proceeding
5. Demo pages: library toolbar appears, highlights fire on the same interactions as baseline

## Delivery

Feature branch off `main`; one conventional commit per phase (no AI co-author trailers, matching repo history). Each commit's diff is reviewable against the "nothing changed" guarantee.

## Explicitly out of scope

- Tailwind v4 wiring (recorded follow-up)
- Any `packages/core` change
- New unit tests for the website (marketing site; the library's 532 tests are unaffected)
- Copy/SEO rewrites beyond removing fabricated data and the approved Phase 4 accuracy fixes (`/babel-plugin` path, `init()` API, toolbar toggle)
