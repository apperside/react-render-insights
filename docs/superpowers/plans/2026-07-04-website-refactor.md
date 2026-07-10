# Website Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `apps/website` (Figma Make output) into clean, well-architected React code with zero visual change and identical react-render-insights demo behavior.

**Architecture:** In-place refactor keeping the existing folder layout. Repeated data moves to `src/content/`; duplicated JSX becomes a handful of shared components; inline motion configs adopt `lib/motion-presets.ts`; dead/broken code is deleted. Demo pages keep every intentional anti-pattern; their static shells move to the route layer so no new component boundary appears inside the demo render cycles the library highlights.

**Tech Stack:** React 18.3, TanStack Router v1 (file-based lazy routes), motion v12 (`motion/react`), vendored shadcn/ui, Vite 6, pre-compiled Tailwind CSS (no Tailwind in build).

## Global Constraints

- Pixel-identical rendering on all 5 routes (`/`, `/examples`, `/examples/counter`, `/examples/todo`, `/examples/complex`) at 1440px and 390px.
- Demo components' intentional re-render anti-patterns, `❌ ISSUE` comments, and `debug.render` calls stay byte-identical. **Never add a React component boundary inside a demo's re-rendering subtree** — new fibers change what the library highlights.
- Only CSS classes already baked into `src/index.css` may be used (Tailwind is not in the build; new class strings silently do nothing). Never construct class names dynamically.
- Vendored shadcn primitives (`components/ui/button|card|badge|input|checkbox|switch|slider|tabs|utils`) are untouched. `section-header.tsx` and `image-with-fallback.tsx` are also left alone.
- Router config in `App.tsx`, `routes/__root.tsx`, and `routeTree.gen.ts` untouched (except the App.tsx cleanup in Tasks 2–3).
- `packages/core/**` untouched. Its uncommitted `event-handlers.ts` WIP must survive all git operations (never `git checkout .` or `git stash` repo-wide).
- Conventional commits, no AI co-author trailers.
- No new dependencies. No new unit tests (out of scope per spec).

## Verification gates (every task)

Run from the repo root after each task's changes, before committing:

```bash
npm --workspace apps/website run build          # must succeed
npx eslint apps/website/src                     # no new errors vs baseline from Task 1
npx tsc --noEmit -p apps/website/tsconfig.json  # no new errors vs baseline from Task 1
```

Visual comparison against Task 1's baseline screenshots is performed by the orchestrating session (browser tools) after Tasks 5, 10, 11, 13, 14, 16, and 18 — any visible diff is a defect in that task.

## Spec deviations (decided during planning, with rationale)

1. **`RenderCountCard` is NOT extracted.** The three "render count" cards differ in title, typography (text-4xl vs text-5xl), padding, layout (Counter's is a two-row table, not a big number), and footnotes. A shared component would need ~5 props to reproduce 3 divergent usages — over-abstraction, not DRY.
2. **The "Rendering Issues Present" badge header is NOT extracted.** It lives inside `StaticHeader`/`TodoHeader`/`DashboardHeader`, which are themselves intentional demo material (they must keep re-rendering and logging). Extracting would add fibers inside the demo tree.
3. **`GradientButton` becomes shared class constants (`lib/styles.ts`), not a wrapper component.** A wrapper component would add a fiber inside demo trees (Increment/Add buttons) and an unnecessary indirection elsewhere; a `cn()`-composed constant dedupes the string with zero runtime change.
4. **`DemoPageLayout` + `PerformanceIssuesCard` compose in the route files, above the demo components.** Route components hold no state and render once, so the shells never re-render during demo interaction — the highlighted component set during interaction is exactly today's. (Side effect: the back-link and mount animation wrapper no longer re-render on every demo interaction; they are not part of the demo's teaching content.)
5. **`createSectionObserver` is deleted** (not adopted). The extracted `LazySection` keeps its own per-instance observer — simpler, already correct, disconnects after first intersection.
6. **Spec's `ColorLegend` component became shared DATA, not a shared component.** The Demo legend (4 cards with dots) and the ProblemSolution pills (3 emoji pills, different subset, different classes) share no markup — only the cause→color mapping. Task 7's `RENDER_CAUSES` unifies the data; each surface keeps its own markup. ProblemSolution's three one-off pills stay literal.

---

### Task 1: Branch, revert WIP, capture baselines

**Files:**

- Delete: `apps/website/src/components/examples/use-rri.ts`
- Revert to HEAD: `apps/website/src/main.tsx`, `apps/website/src/components/examples/CounterDemo.tsx`, `apps/website/src/components/examples/TodoDemo.tsx`, `apps/website/src/components/examples/ComplexDemo.tsx`

**Interfaces:**

- Produces: branch `refactor/website-code-quality`; baseline files `docs/superpowers/plans/.baseline-eslint.txt` and `.baseline-tsc.txt` (gitignored artifacts of the run, do not commit).

- [ ] **Step 1: Create branch**

```bash
git checkout -b refactor/website-code-quality
```

- [ ] **Step 2: Revert the website WIP (file-scoped — never repo-wide)**

```bash
git checkout -- apps/website/src/main.tsx \
  apps/website/src/components/examples/CounterDemo.tsx \
  apps/website/src/components/examples/TodoDemo.tsx \
  apps/website/src/components/examples/ComplexDemo.tsx
rm apps/website/src/components/examples/use-rri.ts
```

- [ ] **Step 3: Verify the revert restored global init**

Run: `grep -n "init(" apps/website/src/main.tsx`
Expected: shows `init({ enabled: true, showToolbar: true, highlightRenders: true })` imported from `react-render-insights`.
Run: `git status --short` — expected: ONLY `packages/core/src/ui/inspector/event-handlers.ts` modified (pre-existing WIP, leave it) and `graphify-out/` untracked.

- [ ] **Step 4: Capture gate baselines**

```bash
npm --workspace apps/website run build
npx eslint apps/website/src 2>&1 | tee docs/superpowers/plans/.baseline-eslint.txt
npx tsc --noEmit -p apps/website/tsconfig.json 2>&1 | tee docs/superpowers/plans/.baseline-tsc.txt
```

Build must succeed. eslint/tsc output (even if non-empty) is the baseline; later tasks must not add lines to it.

- [ ] **Step 5: Baseline screenshots (orchestrator)**

Start `npm --workspace apps/website run dev` (port 3000), screenshot all 5 routes at 1440px and 390px widths. Store for comparison. Stop the dev server.

- [ ] **Step 6: Commit**

```bash
git add apps/website/src
git commit -m "chore(website): drop per-demo init experiment, restore global init"
```

(If `git status` shows no website changes staged because the revert produced none, skip the commit.)

---

### Task 2: Fix lib/performance.ts and its App.tsx call sites

**Files:**

- Modify: `apps/website/src/lib/performance.ts` (full rewrite, shrinks to one function)
- Modify: `apps/website/src/App.tsx:3-4,81-87`

**Interfaces:**

- Produces: `reportWebVitals(): void` — sole export of `lib/performance.ts`.
- Deletes: `preloadCriticalAssets` (no-op), `createSectionObserver` (dead — `LazySection` in Task 12 keeps its own observer).

- [ ] **Step 1: Replace the entire content of `apps/website/src/lib/performance.ts` with:**

```ts
// Performance monitoring utilities for Web Vitals

export function reportWebVitals() {
  if (typeof window === 'undefined') return;

  // Only report in development
  if (import.meta.env.DEV) {
    // Dynamic import to avoid loading in production
    import('web-vitals')
      .then(({ onCLS, onFCP, onLCP, onTTFB, onINP }) => {
        onCLS(console.log);
        onFCP(console.log);
        onLCP(console.log);
        onTTFB(console.log);
        onINP(console.log);
      })
      .catch(() => {
        // web-vitals not available, skip monitoring
      });
  }
}
```

(`onFID` was removed in web-vitals v5 — the current code crashes and the error is swallowed. `process.env.NODE_ENV` → `import.meta.env.DEV` matches `lib/debug.ts`.)

- [ ] **Step 2: In `apps/website/src/App.tsx`, update the import (line 4) and the effect (lines 81-87)**

Change:

```ts
import { reportWebVitals, preloadCriticalAssets } from './lib/performance';
```

to:

```ts
import { reportWebVitals } from './lib/performance';
```

Change the `useEffect` body inside `App` from:

```ts
useEffect(() => {
  // Initialize performance monitoring in development
  reportWebVitals();

  // Preload critical assets
  preloadCriticalAssets();
}, []);
```

to:

```ts
useEffect(() => {
  // Initialize performance monitoring in development
  reportWebVitals();
}, []);
```

- [ ] **Step 3: Run gates** (build + eslint + tsc; see "Verification gates")

- [ ] **Step 4: Commit**

```bash
git add apps/website/src/lib/performance.ts apps/website/src/App.tsx
git commit -m "fix(website): repair web-vitals v5 reporting, drop dead perf helpers"
```

---

### Task 3: Shared ErrorScreen; fix ErrorBoundary reset; unify route error UI

**Files:**

- Create: `apps/website/src/components/ErrorScreen.tsx`
- Modify: `apps/website/src/components/ErrorBoundary.tsx`
- Modify: `apps/website/src/App.tsx:22-40,67`

**Interfaces:**

- Produces: `ErrorScreen({ error, onRetry, onReload }: { error: Error | null; onRetry?: () => void; onReload: () => void })` — the single error view, styled as today's ErrorBoundary fallback.

- [ ] **Step 1: Create `apps/website/src/components/ErrorScreen.tsx`:**

```tsx
import { Button } from './ui/button';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorScreenProps {
  error: Error | null;
  onRetry?: () => void;
  onReload: () => void;
}

/**
 * Full-screen error view shared by the ErrorBoundary and the router's
 * defaultErrorComponent so both failure paths look the same.
 */
export function ErrorScreen({ error, onRetry, onReload }: ErrorScreenProps) {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-slate-900/50 border border-slate-800 rounded-2xl p-8 text-center">
        <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-8 h-8 text-red-400" />
        </div>

        <h1 className="text-2xl mb-2 text-white">Oops! Something went wrong</h1>

        <p className="text-slate-400 mb-6">
          We encountered an unexpected error. This has been logged and we'll look into it.
        </p>

        {import.meta.env.DEV && error && (
          <div className="mb-6 p-4 bg-slate-950 border border-red-900/30 rounded-lg text-left">
            <p className="text-xs text-red-400 font-mono break-all">{error.toString()}</p>
          </div>
        )}

        <div className="flex gap-3 justify-center">
          {onRetry && (
            <Button onClick={onRetry} variant="outline" className="gap-2">
              <RefreshCw className="w-4 h-4" />
              Try Again
            </Button>
          )}

          <Button
            onClick={onReload}
            className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700"
          >
            Reload Page
          </Button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Replace the entire content of `apps/website/src/components/ErrorBoundary.tsx` with:**

```tsx
import { Component, ErrorInfo, ReactNode } from 'react';
import { ErrorScreen } from './ErrorScreen';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * ErrorBoundary - Catches React errors and shows fallback UI
 * Prevents white screen of death and provides recovery options
 */
export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('React Error Boundary caught an error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <ErrorScreen
          error={this.state.error}
          onRetry={this.handleReset}
          onReload={this.handleReload}
        />
      );
    }

    return this.props.children;
  }
}
```

(This removes the hash-router leftover `window.location.hash = '#/'` — under browser-history routing it only wrote a stray `#/`; resetting state alone is the correct "try again". It also swaps `process.env.NODE_ENV` for `import.meta.env.DEV`.)

- [ ] **Step 3: In `apps/website/src/App.tsx`, replace the inline `RouteErrorComponent` (lines 22-40) with a thin wrapper over ErrorScreen**

Delete the whole `RouteErrorComponent` function and its JSDoc, replace with:

```tsx
/**
 * Error component for route-level errors
 */
function RouteErrorComponent({ error }: { error: Error }) {
  return <ErrorScreen error={error} onReload={() => window.location.reload()} />;
}
```

Add the import at the top of App.tsx:

```ts
import { ErrorScreen } from './components/ErrorScreen';
```

The `defaultErrorComponent: RouteErrorComponent` router option (line 67) stays unchanged.

- [ ] **Step 4: Run gates**

- [ ] **Step 5: Commit**

```bash
git add apps/website/src/components/ErrorScreen.tsx apps/website/src/components/ErrorBoundary.tsx apps/website/src/App.tsx
git commit -m "refactor(website): unify error UIs, fix ErrorBoundary hash-router leftover"
```

---

### Task 4: DocumentHead cleanup (fake SEO, unused preconnects)

**Files:**

- Modify: `apps/website/src/components/layout/DocumentHead.tsx:62-65,88-107,109-135`

- [ ] **Step 1: Remove the fabricated Twitter creator (line 65)**

Delete this line only (the other twitter tags stay):

```ts
addMetaTag('twitter:creator', '@reactinsights');
```

- [ ] **Step 2: Remove the unused preconnect block (lines 88-107)**

Delete from the comment `// Preconnect to critical domains` through the closing `});` of `preconnects.forEach(...)` — the site loads nothing from unsplash or google fonts.

- [ ] **Step 3: Remove the fake aggregateRating from the JSON-LD block**

In the `structuredData` object, delete:

```ts
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.9',
          ratingCount: '1234',
        },
```

and remove the now-trailing comma after the `offers` object if eslint complains.

- [ ] **Step 4: Run gates. Load `/` in a browser (orchestrator optional here — head-only change, no pixels).**

- [ ] **Step 5: Commit**

```bash
git add apps/website/src/components/layout/DocumentHead.tsx
git commit -m "fix(website): remove fabricated SEO data and unused preconnects"
```

---

### Task 5: Rename hashed assets, drop figma: aliases, add vite-env.d.ts

**Files:**

- Rename: `apps/website/src/assets/cd2cd69598f3f568860b2e800981e822dab91d32.png` → `apps/website/src/assets/demo-overview.png`
- Rename: `apps/website/src/assets/26923a01dfbff33af549880e72cf6e2ef79088e5.png` → `apps/website/src/assets/demo-details.png`
- Rename: `apps/website/src/assets/7dc1b6011d4053351013269d6b4f321a61c68777.png` → `apps/website/src/assets/demo-timeline.png`
- Create: `apps/website/src/vite-env.d.ts`
- Modify: `apps/website/src/components/sections/Demo.tsx:6-8`
- Modify: `apps/website/vite.config.ts:17-20`

(Name mapping follows usage in Demo.tsx: `screenshot1`=cd2cd… on the Overview tab, `screenshot2`=26923… on Details, `screenshot3`=7dc1b… on Timeline.)

- [ ] **Step 1: Rename with git mv**

```bash
git mv apps/website/src/assets/cd2cd69598f3f568860b2e800981e822dab91d32.png apps/website/src/assets/demo-overview.png
git mv apps/website/src/assets/26923a01dfbff33af549880e72cf6e2ef79088e5.png apps/website/src/assets/demo-details.png
git mv apps/website/src/assets/7dc1b6011d4053351013269d6b4f321a61c68777.png apps/website/src/assets/demo-timeline.png
```

- [ ] **Step 2: Create `apps/website/src/vite-env.d.ts`** (standard Vite scaffold; gives `.png` imports proper types so tsc understands them)

```ts
/// <reference types="vite/client" />
```

- [ ] **Step 3: Update Demo.tsx imports (lines 6-8)**

Change:

```ts
import screenshot1 from 'figma:asset/cd2cd69598f3f568860b2e800981e822dab91d32.png';
import screenshot2 from 'figma:asset/26923a01dfbff33af549880e72cf6e2ef79088e5.png';
import screenshot3 from 'figma:asset/7dc1b6011d4053351013269d6b4f321a61c68777.png';
```

to:

```ts
import screenshot1 from '../../assets/demo-overview.png';
import screenshot2 from '../../assets/demo-details.png';
import screenshot3 from '../../assets/demo-timeline.png';
```

- [ ] **Step 4: In `apps/website/vite.config.ts`, delete the three alias lines and their comment**

Remove:

```ts
        // Figma asset mappings
        'figma:asset/cd2cd69598f3f568860b2e800981e822dab91d32.png': path.resolve(__dirname, './src/assets/cd2cd69598f3f568860b2e800981e822dab91d32.png'),
        'figma:asset/7dc1b6011d4053351013269d6b4f321a61c68777.png': path.resolve(__dirname, './src/assets/7dc1b6011d4053351013269d6b4f321a61c68777.png'),
        'figma:asset/26923a01dfbff33af549880e72cf6e2ef79088e5.png': path.resolve(__dirname, './src/assets/26923a01dfbff33af549880e72cf6e2ef79088e5.png'),
```

keeping the `'@': path.resolve(__dirname, './src')` alias.

- [ ] **Step 5: Run gates; grep for stragglers**

Run: `grep -rn "figma:asset" apps/website` — expected: no matches.

- [ ] **Step 6: Orchestrator screenshot check** — the `/` Demo section tabs must show all three screenshots.

- [ ] **Step 7: Commit**

```bash
git add -A apps/website
git commit -m "refactor(website): rename hashed Figma assets, drop figma: aliases"
```

---

### Task 6: Align @types/react with React 18 — **DROPPED during execution (2026-07-10)**

> Attempted and reverted. With `@types/react@18`, the type definitions shipped by this dependency set (TanStack Router v1.139, Radix primitives) — which are written against the v19 types — produced 22 new tsc errors, fixable only by editing vendored `ui/*` files and demo internals, both forbidden by Global Constraints. The v19 `@types` are what this dependency set requires; the runtime stays React 18.3 and is unaffected. Keeping `@types/react@^19` is the status quo on `main`, so dropping this task changes nothing. Original task text kept below for the record.

**Files:**

- Modify: `apps/website/package.json:20-21`
- Modify: `package-lock.json` (via npm)

- [ ] **Step 1: In `apps/website/package.json` devDependencies, change**

```json
    "@types/react": "^19.2.7",
    "@types/react-dom": "^19.2.3",
```

to:

```json
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
```

- [ ] **Step 2: Install and run gates**

```bash
npm install
npm --workspace apps/website run build
npx tsc --noEmit -p apps/website/tsconfig.json
npx eslint apps/website/src
```

If the v18 types surface new tsc errors in website files, fix them in this task (they are real React-18 type mismatches previously masked by the v19 types). No behavior changes allowed — types only.

- [ ] **Step 3: Commit**

```bash
git add apps/website/package.json package-lock.json
git commit -m "fix(website): align @types/react with React 18 runtime"
```

---

### Task 7: content/render-causes.ts — one source for the color legend

**Files:**

- Create: `apps/website/src/content/render-causes.ts`
- Modify: `apps/website/src/components/sections/Hero.tsx:6-32,169-185`
- Modify: `apps/website/src/components/sections/Demo.tsx:121-138`
- Modify: `apps/website/src/components/sections/ProblemSolution.tsx:94-98`

**Interfaces:**

- Produces:

  ```ts
  interface RenderCause {
    key: 'hooks' | 'props' | 'classState' | 'parent';
    label: string; // 'Hook Changes' | 'Props Changed' | ...
    emoji: string; // '🔴' | '🔵' | '🟡' | '🟢'
    gradient: string; // Hero tile: 'from-red-500 to-rose-500', ...
    dot: string; // Demo legend dot: 'bg-red-500', ...
    dotBorder: string; // Demo legend card border: 'border-red-500/30', ...
    heroDescription: string; // Hero copy
    legendDescription: string; // Demo legend copy
  }
  export const RENDER_CAUSES: readonly RenderCause[];
  ```

  Per-surface description fields exist because today's Hero and Demo copy genuinely differ ('useState, useEffect, etc.' vs 'useState, useEffect, useMemo, custom hooks') and must stay byte-identical.

- [ ] **Step 1: Create `apps/website/src/content/render-causes.ts`:**

```ts
/**
 * The four render causes react-render-insights color-codes, used by the
 * Hero stat tiles, the Demo color legend, and the ProblemSolution pills.
 * Single source of truth for the cause→color mapping shown across the site.
 */

export interface RenderCause {
  key: 'hooks' | 'props' | 'classState' | 'parent';
  label: string;
  emoji: string;
  /** Hero stat tile gradient */
  gradient: string;
  /** Demo legend dot color */
  dot: string;
  /** Demo legend card border */
  dotBorder: string;
  /** Copy shown on the Hero stat tile */
  heroDescription: string;
  /** Copy shown in the Demo color legend */
  legendDescription: string;
}

export const RENDER_CAUSES: readonly RenderCause[] = [
  {
    key: 'hooks',
    label: 'Hook Changes',
    emoji: '🔴',
    gradient: 'from-red-500 to-rose-500',
    dot: 'bg-red-500',
    dotBorder: 'border-red-500/30',
    heroDescription: 'useState, useEffect, etc.',
    legendDescription: 'useState, useEffect, useMemo, custom hooks',
  },
  {
    key: 'props',
    label: 'Prop Changes',
    emoji: '🔵',
    gradient: 'from-cyan-500 to-teal-500',
    dot: 'bg-cyan-500',
    dotBorder: 'border-cyan-500/30',
    heroDescription: 'Component props',
    legendDescription: 'Component props updated',
  },
  {
    key: 'classState',
    label: 'Class State',
    emoji: '🟡',
    gradient: 'from-yellow-400 to-orange-500',
    dot: 'bg-yellow-500',
    dotBorder: 'border-yellow-500/30',
    heroDescription: 'Class components',
    legendDescription: 'Class component this.state',
  },
  {
    key: 'parent',
    label: 'Parent Updates',
    emoji: '🟢',
    gradient: 'from-green-400 to-emerald-500',
    dot: 'bg-green-500',
    dotBorder: 'border-green-500/30',
    heroDescription: 'Optimize opportunity',
    legendDescription: 'Consider React.memo',
  },
] as const;
```

**Two label/copy divergences exist today and must be preserved exactly where they appear:** the Demo legend titles the props row **'Props Changed'** (not 'Prop Changes') and the parent row **'Parent Re-render'** (not 'Parent Updates'). Handle them with explicit per-surface labels — add these two fields to the interface and data rather than renaming anything: `legendLabel: string` (values: 'Hook Changes', 'Props Changed', 'Class State', 'Parent Re-render'; `label` keeps the Hero values shown above).

- [ ] **Step 2: In Hero.tsx, delete the `HERO_STATS` array (lines 6-32) and map from RENDER_CAUSES**

Add import:

```ts
import { RENDER_CAUSES } from '../../content/render-causes';
```

Replace the stats map (lines 169-185). Current field usages translate as: `stat.color` → `cause.gradient`, `stat.icon` → `cause.emoji`, `stat.label` → `cause.label`, `stat.description` → `cause.heroDescription`:

```tsx
{
  RENDER_CAUSES.map((cause, index) => (
    <motion.div
      key={cause.label}
      className="text-center p-6 rounded-xl bg-slate-900/50 border border-slate-800 hover:border-slate-700 transition-all group"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.7 + index * 0.1 }}
      whileHover={{ y: -5 }}
    >
      <div
        className={`text-4xl mb-3 inline-block px-4 py-2 rounded-lg bg-gradient-to-br ${cause.gradient} group-hover:scale-110 transition-transform`}
      >
        {cause.emoji}
      </div>
      <div className="font-semibold mb-1 text-white">{cause.label}</div>
      <div className="text-sm text-slate-400">{cause.heroDescription}</div>
    </motion.div>
  ));
}
```

- [ ] **Step 3: In Demo.tsx, replace the inline legend array (lines 122-127) with RENDER_CAUSES**

Add import:

```ts
import { RENDER_CAUSES } from '../../content/render-causes';
```

Replace the legend map so each rendered value matches today byte-for-byte (`item.color` → `cause.dot`, `item.border` → `cause.dotBorder`, `item.label` → `cause.legendLabel`, `item.description` → `cause.legendDescription`):

```tsx
{
  RENDER_CAUSES.map((cause, index) => (
    <motion.div
      key={cause.legendLabel}
      className={`p-4 bg-slate-900/50 border ${cause.dotBorder} rounded-lg text-center hover:bg-slate-900/80 transition-all`}
      {...staggerChild(index, 0.1)}
      whileHover={{ y: -3 }}
    >
      <div className={`w-4 h-4 ${cause.dot} rounded-full mx-auto mb-2`} />
      <div className="text-sm font-semibold mb-1 text-white">{cause.legendLabel}</div>
      <div className="text-xs text-slate-400">{cause.legendDescription}</div>
    </motion.div>
  ));
}
```

- [ ] **Step 4: ProblemSolution pills (lines 94-98) — leave as-is.**

The three pills ('🔴 Hooks', '🔵 Props', '🟢 Parent') use different short labels, a different subset (no class state), and per-pill tint classes that exist nowhere else. Data-driving three one-off pills from RENDER_CAUSES would need three more fields for one usage — not worth it. No change to this file in this task.

- [ ] **Step 5: Run gates. Orchestrator: compare Hero tiles and Demo legend pixel-by-pixel** (labels, emoji, colors, copy).

- [ ] **Step 6: Commit**

```bash
git add apps/website/src/content/render-causes.ts apps/website/src/components/sections/Hero.tsx apps/website/src/components/sections/Demo.tsx
git commit -m "refactor(website): single source of truth for render-cause legend"
```

---

### Task 8: Extract remaining content modules + HookNamesSnippet

**Files:**

- Create: `apps/website/src/components/sections/HookNamesSnippet.tsx`
- Create: `apps/website/src/content/features.ts`
- Create: `apps/website/src/content/use-cases.ts`
- Create: `apps/website/src/content/how-it-works.ts`
- Create: `apps/website/src/content/comparison.ts`
- Create: `apps/website/src/content/demos.ts`
- Modify: `apps/website/src/components/sections/Features.tsx:5-73`
- Modify: `apps/website/src/components/sections/UseCases.tsx:5-52`
- Modify: `apps/website/src/components/sections/HowItWorks.tsx:6-31`
- Modify: `apps/website/src/components/sections/Comparison.tsx:5-22,123,132-147`
- Modify: `apps/website/src/components/sections/DemosList.tsx:5-33`
- Modify: `apps/website/src/components/sections/ProblemSolution.tsx:124-127`

**Interfaces:**

- Produces (exact export names later tasks and imports rely on):
  - `content/features.ts`: `interface Feature { icon: LucideIcon; title: string; description: string; color: string; demo?: string }`, `export const FEATURES: readonly Feature[]`
  - `content/use-cases.ts`: `interface UseCase { icon: LucideIcon; color: string; title: string; problem: string; solution: string; before: string; after: string; gradient: string; border: string }`, `export const USE_CASES: readonly UseCase[]`
  - `content/how-it-works.ts`: `interface HowItWorksStep { number: string; title: string; description: string; code: string }`, `export const HOW_IT_WORKS_STEPS: readonly HowItWorksStep[]`
  - `content/comparison.ts`: `interface ComparisonRow { name: string; ours: boolean; devtools: boolean; why: boolean; important: boolean }`, `export const COMPARISON_ROWS: readonly ComparisonRow[]`; `interface SellingPoint { title: string; description: string; color: string }`, `export const SELLING_POINTS: readonly SellingPoint[]`
  - `content/demos.ts`: `interface DemoEntry { title: string; description: string; icon: LucideIcon; color: string; path: '/examples/counter' | '/examples/todo' | '/examples/complex'; issues: readonly string[] }`, `export const DEMOS: readonly DemoEntry[]`

- [ ] **Step 1: Create `content/features.ts`** — declare the `Feature` interface and `FEATURES` constant; move the array literal from `Features.tsx` lines 16-73 **verbatim** (all 8 entries, strings unchanged). Move the lucide icon imports (`Eye, Tag, GitCompare, MousePointerClick, Zap, Palette, Activity, ShieldCheck`) here, plus `import type { LucideIcon } from 'lucide-react';`. File skeleton:

```ts
import type { LucideIcon } from 'lucide-react';
import {
  Eye,
  Tag,
  GitCompare,
  MousePointerClick,
  Zap,
  Palette,
  Activity,
  ShieldCheck,
} from 'lucide-react';

export interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
  color: string;
  demo?: string;
}

export const FEATURES: readonly Feature[] = [
  {
    icon: Eye,
    title: 'Visual Render Highlights',
    description:
      'Components flash with color-coded borders when they render. See exactly when and why components update in real-time.',
    color: 'from-indigo-500 to-blue-500',
    demo: '🔴 🔵 🟡 🟢',
  },
  // …the remaining 7 entries copied verbatim from Features.tsx lines 24-72…
] as const;
```

In `Features.tsx`: delete the moved array and icon imports, add `import { FEATURES } from '../../content/features';`, change `features.map` → `FEATURES.map`.

- [ ] **Step 2: Create `content/use-cases.ts`** — same pattern: `UseCase` interface as specified above, `USE_CASES` constant with the four entries from `UseCases.tsx` lines 7-52 verbatim, icon imports (`Turtle, RefreshCw, HelpCircle, Zap`) move here. `UseCases.tsx` keeps its `Clock` import (used in JSX), imports `USE_CASES`, renames `useCases.map` → `USE_CASES.map`.

- [ ] **Step 3: Create `content/how-it-works.ts`** — `HowItWorksStep` interface plus this exact array. Steps 01 is verbatim from `HowItWorks.tsx`; steps 02–04 carry the **approved copy-accuracy fixes** (real babel-plugin path; `init()` instead of the nonexistent `<RenderInsights>` component; the floating toolbar instead of the nonexistent Ctrl+Shift+D shortcut):

```ts
export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
  code: string;
}

export const HOW_IT_WORKS_STEPS: readonly HowItWorksStep[] = [
  {
    number: '01',
    title: 'Install the Package',
    description:
      'Add React Render Insights to your project with a single command. Works with any React setup.',
    code: 'npm install react-render-insights',
  },
  {
    number: '02',
    title: 'Configure Babel Plugin',
    description:
      'Our Babel plugin instruments your code at build time, preserving hook names and source locations.',
    code: 'plugins: ["react-render-insights/babel-plugin"]',
  },
  {
    number: '03',
    title: 'Initialize Once',
    description:
      'Call init() in your app entry — or render the <Insights /> component. Styles are injected automatically.',
    code: 'init(); // auto-disables in production',
  },
  {
    number: '04',
    title: 'Debug with Confidence',
    description:
      'Open the insights panel and see exactly why every component renders. Click to navigate to source.',
    code: 'Toggle Highlights & Inspector from the toolbar',
  },
];
```

`HowItWorks.tsx` imports `HOW_IT_WORKS_STEPS`, maps over it.

- [ ] **Step 4: Create `content/comparison.ts`** — `COMPARISON_ROWS` from `Comparison.tsx` lines 7-22 verbatim (fixes the `features` naming collision with Features.tsx), and `SELLING_POINTS` from the inline USP array at lines 132-147 verbatim. In `Comparison.tsx`: import both; `features.map` → `COMPARISON_ROWS.map` (rename the loop variable `feature` → `row` for honesty: `row.name`, `row.ours`, `row.devtools`, `row.why`, `row.important`); the USP `.map((usp) =>` now iterates `SELLING_POINTS`. Also delete the leftover comment on line 123: `{/* TODO: Restore stats badges when we have verified data */}`.

- [ ] **Step 5: Create `content/demos.ts`** — `DemoEntry` interface, `DEMOS` constant moved verbatim from `DemosList.tsx` lines 8-33 (drop the per-entry `as const` on paths — the union type on `path` covers it). `DemosList.tsx` imports `DEMOS` and drops its own `demos` export. Run `grep -rn "from './DemosList'" apps/website/src` and `grep -rn "demos" apps/website/src/components/sections/DemoShowcase.tsx` to confirm nothing else imported the old `demos` export (expected: only `DemosList` component imports remain).

- [ ] **Step 6: Hoist ProblemSolution's inline stats array** — in `ProblemSolution.tsx`, the array at lines 124-127 (`{ stat: 'Hours', … }` etc.) is created inside JSX. Move it verbatim to module scope above the component as:

```ts
const IMPACT_STATS = [
  { stat: 'Hours', label: 'Typically wasted debugging renders', color: 'text-red-400' },
  { stat: 'Hidden', label: 'Performance issues from re-renders', color: 'text-orange-400' },
  { stat: '2 minutes', label: 'Setup time with React Render Insights', color: 'text-green-400' },
];
```

and map over `IMPACT_STATS` in the JSX. (Stays local: single-use, not shared content.)

- [ ] **Step 7: Create `apps/website/src/components/sections/HookNamesSnippet.tsx`** — the "Hook 0/1/2" mono block is duplicated in `Features.tsx:113-117` and `ProblemSolution.tsx:34-38` (identical content, different wrapper classes, so the class comes in as a prop):

```tsx
/**
 * The "Hook 0 / Hook 1 / Hook 2" placeholder block used when mocking
 * React DevTools output. Wrapper styling differs per call site.
 */
export function HookNamesSnippet({ className }: { className?: string }) {
  return (
    <div className={className}>
      Hook 0: &#123;...&#125;
      <br />
      Hook 1: &#123;...&#125;
      <br />
      Hook 2: &#123;...&#125;
    </div>
  );
}
```

In `Features.tsx`, replace the inner mono div (lines 113-117) with:

```tsx
<HookNamesSnippet className="font-mono text-sm text-slate-400" />
```

(the outer `p-4 bg-slate-950/50 border border-red-900/30 rounded-lg` box div and its "❌ React DevTools" label stay).

In `ProblemSolution.tsx`, replace the single combined div (lines 34-38) with:

```tsx
<HookNamesSnippet className="bg-slate-950 border border-red-900/30 rounded p-3 font-mono text-sm text-slate-400" />
```

Add the import to both files. The green "real names" mono blocks are NOT extracted — their content differs between the two files.

- [ ] **Step 8: Run gates. Orchestrator: screenshot `/` — Features grid, UseCases, HowItWorks, Comparison table must be identical (except HowItWorks steps 02–04 text, which carry the approved copy-accuracy fixes).**

- [ ] **Step 9: Commit**

```bash
git add apps/website/src/content apps/website/src/components/sections
git commit -m "refactor(website): extract section data to typed content modules"
```

---

### Task 9: Installation — dedupe commands, render steps once, fix babel path

**Files:**

- Create: `apps/website/src/content/installation.ts`
- Modify: `apps/website/src/components/sections/Installation.tsx` (full rewrite)

**Interfaces:**

- Produces: `content/installation.ts` exporting:

  ```ts
  export type PackageManager = 'npm' | 'yarn' | 'pnpm';
  export const PACKAGE_MANAGERS: readonly PackageManager[];
  export const INSTALL_COMMANDS: Record<PackageManager, string>;
  export const BABEL_CONFIG_SNIPPET: string;
  export const INIT_SNIPPET: string;
  ```

- [ ] **Step 1: Create `apps/website/src/content/installation.ts`:**

```ts
/** Install commands and snippets shown (and copied) in the Installation section. */

export type PackageManager = 'npm' | 'yarn' | 'pnpm';

export const PACKAGE_MANAGERS: readonly PackageManager[] = ['npm', 'yarn', 'pnpm'];

export const INSTALL_COMMANDS: Record<PackageManager, string> = {
  npm: 'npm install react-render-insights',
  yarn: 'yarn add react-render-insights',
  pnpm: 'pnpm add react-render-insights',
};

export const BABEL_CONFIG_SNIPPET = `{
  "plugins": ["react-render-insights/babel-plugin"]
}`;

export const INIT_SNIPPET = `import { init } from 'react-render-insights';

init(); // styles injected automatically; auto-disables in production`;
```

(Both snippets carry approved copy-accuracy fixes — displayed and copied text change: `babel-plugin` is the real plugin path, and `init()` replaces the nonexistent `<RenderInsights>` wrapper shown today.)

- [ ] **Step 2: Replace the entire content of `Installation.tsx` with:**

```tsx
import { motion } from 'motion/react';
import { Card } from '../ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Button } from '../ui/button';
import { SectionHeader } from '../ui/section-header';
import { fadeUpLarge } from '@/lib/motion-presets';
import { Copy, Check } from 'lucide-react';
import { useState } from 'react';
import {
  BABEL_CONFIG_SNIPPET,
  INIT_SNIPPET,
  INSTALL_COMMANDS,
  PACKAGE_MANAGERS,
} from '../../content/installation';

interface CopyableStepProps {
  label: string;
  code: string;
  copied: boolean;
  onCopy: () => void;
}

function CopyableStep({ label, code, copied, onCopy }: CopyableStepProps) {
  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <span className="text-slate-400">{label}</span>
        <Button size="sm" variant="ghost" onClick={onCopy}>
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        </Button>
      </div>
      <pre className="bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto">
        <code className="text-indigo-300">{code}</code>
      </pre>
    </div>
  );
}

export function Installation() {
  const [copiedStep, setCopiedStep] = useState<number | null>(null);

  const copyToClipboard = (text: string, step: number) => {
    navigator.clipboard.writeText(text);
    setCopiedStep(step);
    setTimeout(() => setCopiedStep(null), 2000);
  };

  return (
    <section id="installation" className="py-24 px-4 bg-slate-900/30">
      <div className="container mx-auto max-w-5xl">
        <SectionHeader
          title="Quick Installation"
          description="Get started in less than 5 minutes. Works with Create React App, Next.js, Vite, and more."
        />

        <motion.div {...fadeUpLarge()}>
          <Tabs defaultValue="npm" className="w-full">
            <TabsList className="grid w-full max-w-md mx-auto grid-cols-3 mb-8 bg-slate-900/50">
              {PACKAGE_MANAGERS.map((manager) => (
                <TabsTrigger
                  key={manager}
                  value={manager}
                  className="data-[state=inactive]:text-slate-400"
                >
                  {manager}
                </TabsTrigger>
              ))}
            </TabsList>

            <Card variant="glass" className="p-8">
              <div className="space-y-6">
                {PACKAGE_MANAGERS.map((manager) => (
                  <TabsContent key={manager} value={manager}>
                    <CopyableStep
                      label="1. Install the package"
                      code={INSTALL_COMMANDS[manager]}
                      copied={copiedStep === 1}
                      onCopy={() => copyToClipboard(INSTALL_COMMANDS[manager], 1)}
                    />
                  </TabsContent>
                ))}

                <CopyableStep
                  label="2. Configure Babel"
                  code={BABEL_CONFIG_SNIPPET}
                  copied={copiedStep === 2}
                  onCopy={() => copyToClipboard(BABEL_CONFIG_SNIPPET, 2)}
                />

                <CopyableStep
                  label="3. Initialize in your app entry"
                  code={INIT_SNIPPET}
                  copied={copiedStep === 3}
                  onCopy={() => copyToClipboard(INIT_SNIPPET, 3)}
                />

                <div className="pt-4 border-t border-slate-800">
                  <p className="text-slate-400 mb-2">4. Open the insights panel</p>
                  <p className="text-sm text-slate-500">
                    Use the floating toolbar to toggle render highlights and open the inspector
                    panel
                  </p>
                </div>
              </div>
            </Card>
          </Tabs>
        </motion.div>
      </div>
    </section>
  );
}
```

Structural notes for the reviewer: the Card no longer remounts per tab — only the step-1 `TabsContent` swaps. Radix keeps inactive `TabsContent` unmounted, so exactly one step-1 block renders at a time, inside the same `space-y-6` flow as before. `CopyableStep` renders the same div/pre/button markup as the old inline blocks. Approved copy changes in this section: step 2's snippet says `babel-plugin`; step 3 is retitled "Initialize in your app entry" and shows the `init()` snippet; step 4's text drops the fabricated Ctrl+Shift+D `<kbd>` and describes the floating toolbar. Everything else is pixel-identical.

- [ ] **Step 3: Run gates. Orchestrator: screenshot the Installation section on all three tabs; click each copy button and verify the check-icon feedback still works.**

- [ ] **Step 4: Commit**

```bash
git add apps/website/src/content/installation.ts apps/website/src/components/sections/Installation.tsx
git commit -m "refactor(website): dedupe installation steps, fix babel-plugin path"
```

---

### Task 10: Motion presets adoption (FinalCTA, FeatureCard, Demo)

**Files:**

- Modify: `apps/website/src/lib/motion-presets.ts` (add two mount-based presets)
- Modify: `apps/website/src/components/sections/FeatureCard.tsx:16-20`
- Modify: `apps/website/src/components/sections/FinalCTA.tsx`
- Modify: `apps/website/src/components/sections/Demo.tsx`

**Interfaces:**

- Produces in `lib/motion-presets.ts`:

  ```ts
  export const scaleUpMount: (delay?: number) => MountPreset; // initial/animate (no viewport) scale 0.95→1, duration 0.5
  export const fadeUpMount: (delay?: number) => MountPreset; // initial/animate y 20→0, duration 0.5
  ```

  where `MountPreset = { initial: …; animate: …; transition: { duration: number; delay?: number } }`. These animate on mount, unlike the existing `whileInView` presets — do NOT substitute one for the other; it changes when animations fire.

- [ ] **Step 1: Add mount presets to `lib/motion-presets.ts`** (append at the end):

```ts
type MountPreset = {
  initial: { opacity: number; y?: number; scale?: number };
  animate: { opacity: number; y?: number; scale?: number };
  transition: { duration: number; delay?: number };
};

/**
 * Mount-triggered fade up (y: 20). Unlike fadeUp this fires on mount,
 * not on scroll into view — used for route-level page entrances.
 */
export const fadeUpMount = (delay = 0): MountPreset => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay },
});

/**
 * Mount-triggered scale up. Used for tab-content reveals that must
 * replay every time the content remounts (e.g. Demo screenshots).
 */
export const scaleUpMount = (delay = 0): MountPreset => ({
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  transition: { duration: 0.5, delay },
});
```

- [ ] **Step 2: FeatureCard.tsx — replace the inline motion config (lines 17-20)**

Current:

```tsx
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.1 }}
    >
```

becomes (`staggerChild(index, 0.1)` produces exactly these values: y 20, once, duration 0.5, delay index*0.1):

```tsx
    <motion.div {...staggerChild(index, 0.1)}>
```

Add `import { staggerChild } from '@/lib/motion-presets';`. The inner icon `motion.div` (whileHover spring) keeps its inline `whileHover`/`transition` — hover springs are gesture configs, fine inline, but hoist the transition object to module scope:

```ts
const ICON_HOVER_TRANSITION = { type: 'spring', stiffness: 400, damping: 10 } as const;
```

and use `transition={ICON_HOVER_TRANSITION}`.

- [ ] **Step 3: FinalCTA.tsx — adopt presets where values match exactly, hoist the rest**

Add import: `import { fadeUpLarge, fadeIn, fadeUp } from '@/lib/motion-presets';` and module-scope constants above the component:

```ts
const ORB_ANIMATION = { scale: [1, 1.3, 1], opacity: [0.3, 0.5, 0.3] };
const ORB_TRANSITION = { duration: 8, repeat: Infinity, ease: 'easeInOut' } as const;
const TERMINAL_LINE_REVEAL = {
  initial: { opacity: 0 },
  whileInView: { opacity: 1 },
  viewport: { once: true },
  transition: { duration: 0.3, delay: 0.6 },
} as const;
```

Replacements (each matches the existing values exactly — verify against lines 10-21, 24-29, 59-64, 83-88, 104-108):

- background orb `motion.div`: `animate={ORB_ANIMATION} transition={ORB_TRANSITION}` (keeps className).
- main wrapper (lines 26-29: y 40, duration 0.8, once): `{...fadeUpLarge()}`.
- quick-links `motion.div` (opacity only, duration 0.6, delay 0.3): `{...fadeIn(0.3)}`.
- terminal wrapper (y 20, duration 0.6, delay 0.4): `{...fadeUp(0.4)}`.
- terminal "✓ Installed successfully" `motion.span` (duration **0.3**, delay 0.6 — no preset matches this duration): `{...TERMINAL_LINE_REVEAL}`.

- [ ] **Step 4: Demo.tsx — adopt scaleUpMount for the three screenshot wrappers, hoist the pulse config**

Add `scaleUpMount` to the existing motion-presets import. Module-scope constants:

```ts
const PULSE_ANIMATION = { scale: [1, 1.5, 1], opacity: [1, 0.5, 1] };
const PULSE_TRANSITION = { duration: 2, repeat: Infinity, ease: 'easeInOut' } as const;
```

Each of the three screenshot `motion.div`s (Overview lines 30-33, Details lines 66-69, Timeline lines 88-92) currently has `initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}` → replace with `{...scaleUpMount()}` (keep each `className`). The pulse indicator `motion.div` (lines 41-52) → `animate={PULSE_ANIMATION} transition={PULSE_TRANSITION}`.

- [ ] **Step 5: Comparison.tsx — hoist the check-icon spring factory**

In `Comparison.tsx`, the "ours" cell (lines 85-90) creates `transition={{ type: 'spring', stiffness: 500, delay: index * 0.03 + 0.2 }}` inline per row. Add at module scope:

```ts
const checkSpring = (index: number) =>
  ({ type: 'spring', stiffness: 500, delay: index * 0.03 + 0.2 }) as const;
```

and use `transition={checkSpring(index)}`.

- [ ] **Step 6: Run gates. Orchestrator: reload `/`, scroll the full page — every section must animate in as before; switch Demo tabs (scale-in replays); confirm FinalCTA orb pulses.**

- [ ] **Step 7: Commit**

```bash
git add apps/website/src/lib/motion-presets.ts apps/website/src/components/sections
git commit -m "refactor(website): adopt motion presets, hoist animation configs"
```

---

### Task 11: Extract LazySection to its own component

**Files:**

- Create: `apps/website/src/components/LazySection.tsx`
- Modify: `apps/website/src/routes/index.lazy.tsx:22-74`

**Interfaces:**

- Produces: `LazySection({ children, className }: { children: React.ReactNode; className?: string })` — identical behavior to today's inline version (IntersectionObserver, rootMargin 100px, threshold 0.01, disconnect after first intersection, Suspense with spinner).

- [ ] **Step 1: Create `apps/website/src/components/LazySection.tsx`** by moving `SectionLoader` (index.lazy.tsx lines 22-29) and `LazySection` (lines 31-74) verbatim:

```tsx
import { Suspense, useEffect, useRef, useState } from 'react';

// Loading placeholder for lazy sections - minimal and fast
function SectionLoader() {
  return (
    <div className="py-12 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

// Viewport-aware lazy section wrapper
export function LazySection({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: '100px', // Start loading 100px before entering viewport
        threshold: 0.01,
      }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={className}>
      {isVisible ? <Suspense fallback={<SectionLoader />}>{children}</Suspense> : <SectionLoader />}
    </div>
  );
}
```

- [ ] **Step 2: Slim `routes/index.lazy.tsx`** — delete the moved `SectionLoader` and `LazySection` definitions, add `import { LazySection } from '../components/LazySection';`, trim the react import to `import { lazy } from 'react';` (Suspense/useEffect/useState/useRef were only used by the moved code). The `Index` component body is unchanged.

- [ ] **Step 3: Run gates. Orchestrator: reload `/`, scroll to the bottom — all six lazy sections must load in with the same spinner behavior.**

- [ ] **Step 4: Commit**

```bash
git add apps/website/src/components/LazySection.tsx apps/website/src/routes/index.lazy.tsx
git commit -m "refactor(website): extract LazySection from the index route"
```

---

### Task 12: Header — data-driven nav, stable callbacks, memoized links

**Files:**

- Modify: `apps/website/src/components/layout/Header.tsx` (full rewrite)

**Interfaces:**

- Internal to the file: `NAV_ITEMS: readonly NavItem[]` where `NavItem = { label: string; to: '/'; hash: string } | { label: string; to: '/examples' }`, and a memoized `NavLinks({ variant, onNavigate })` child.

- [ ] **Step 1: Replace the entire content of `Header.tsx` with:**

```tsx
import { Button } from '../ui/button';
import { Github, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { memo, useCallback, useState } from 'react';
import { Link, useLocation } from '@tanstack/react-router';

type NavItem =
  { label: string; to: '/'; hash: string } | { label: string; to: '/examples'; hash?: undefined };

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Features', to: '/', hash: 'features' },
  { label: 'Live Demos', to: '/examples' },
  { label: 'Installation', to: '/', hash: 'installation' },
  { label: 'Docs', to: '/', hash: 'docs' },
];

const DESKTOP_LINK_CLASS = 'text-slate-300 hover:text-white transition-colors relative group';
const MOBILE_LINK_CLASS = 'text-slate-300 hover:text-white transition-colors py-2';

interface NavLinksProps {
  variant: 'desktop' | 'mobile';
  onNavigate: (e: React.MouseEvent<HTMLAnchorElement>, hash?: string) => void;
}

const NavLinks = memo(function NavLinks({ variant, onNavigate }: NavLinksProps) {
  const isDesktop = variant === 'desktop';
  return (
    <>
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.label}
          to={item.to}
          hash={item.hash}
          onClick={(e: React.MouseEvent<HTMLAnchorElement>) =>
            onNavigate(e, item.hash ? `#${item.hash}` : undefined)
          }
          className={isDesktop ? DESKTOP_LINK_CLASS : MOBILE_LINK_CLASS}
        >
          {item.label}
          {isDesktop && (
            <span
              className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 group-hover:w-full transition-all duration-300"
              aria-hidden="true"
            />
          )}
        </Link>
      ))}
    </>
  );
});

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const isHomepage = location.pathname === '/';

  const handleNavigate = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, hash?: string) => {
      if (!hash) {
        // Route navigation (e.g. /examples) - just close the mobile menu
        setMobileMenuOpen(false);
        return;
      }
      if (isHomepage) {
        e.preventDefault();
        const element = document.querySelector(hash);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setMobileMenuOpen(false);
        }
      }
      // If not on homepage, let the Link navigate to /#hash
    },
    [isHomepage]
  );

  return (
    <motion.header
      className="fixed top-0 left-0 right-0 z-50 border-b border-slate-800/50 bg-slate-950/80 backdrop-blur-xl"
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      role="banner"
    >
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link
          to="/"
          className="flex items-center gap-2 hover:scale-[1.02] transition-transform"
          aria-label="React Render Insights - Home"
        >
          <div
            className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center"
            aria-hidden="true"
          >
            <span className="text-white text-lg">🎯</span>
          </div>
          <span className="font-semibold bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
            React Render Insights
          </span>
        </Link>

        <nav
          className="hidden md:flex items-center gap-8"
          role="navigation"
          aria-label="Main navigation"
        >
          <NavLinks variant="desktop" onNavigate={handleNavigate} />
        </nav>

        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 hidden sm:flex hover:bg-slate-800"
            aria-label="View on GitHub"
            asChild
          >
            <a href="https://github.com" target="_blank" rel="noopener noreferrer">
              <Github className="w-4 h-4" />
              <span>GitHub</span>
            </a>
          </Button>
          <Button
            size="sm"
            className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 hidden sm:inline-flex"
            asChild
          >
            <Link
              to="/"
              hash="installation"
              onClick={(e: React.MouseEvent<HTMLAnchorElement>) =>
                handleNavigate(e, '#installation')
              }
            >
              Get Started
            </Link>
          </Button>

          {/* Mobile menu button */}
          <Button
            variant="ghost"
            size="sm"
            className="md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-menu"
            className="md:hidden border-t border-slate-800 bg-slate-950/95 backdrop-blur-xl"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <nav
              className="container mx-auto px-4 py-6 flex flex-col gap-4"
              role="navigation"
              aria-label="Mobile navigation"
            >
              <NavLinks variant="mobile" onNavigate={handleNavigate} />
              <div className="flex flex-col gap-3 pt-4 border-t border-slate-800">
                <Button variant="ghost" size="sm" className="gap-2 justify-start" asChild>
                  <a href="https://github.com" target="_blank" rel="noopener noreferrer">
                    <Github className="w-4 h-4" />
                    GitHub
                  </a>
                </Button>
                <Button
                  size="sm"
                  className="bg-gradient-to-r from-indigo-500 to-purple-600"
                  asChild
                >
                  <Link
                    to="/"
                    hash="installation"
                    onClick={(e: React.MouseEvent<HTMLAnchorElement>) =>
                      handleNavigate(e, '#installation')
                    }
                  >
                    Get Started
                  </Link>
                </Button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
```

Behavior notes vs today (all intentional, none visual): the mobile "Live Demos" link closed the menu on click and the desktop one didn't — `handleNavigate` with no hash now closes the menu for both (closing an already-closed desktop menu is a no-op). Hash links keep the exact same smooth-scroll semantics. `NavLinks` is memoized; it re-renders only when `handleNavigate` changes identity (i.e. when `isHomepage` flips), not on every mobile-menu toggle.

The gradient class strings on the two Get Started buttons are deliberately left inline here; Task 14 replaces them with the shared constants.

- [ ] **Step 2: Run gates. Orchestrator: verify desktop nav (hover underline animation, smooth scroll to Features/Installation from `/`, navigation to `/#features` from `/examples`), and mobile menu (open, tap Features → scrolls and closes; tap Live Demos → navigates and closes).**

- [ ] **Step 3: Commit**

```bash
git add apps/website/src/components/layout/Header.tsx
git commit -m "refactor(website): data-driven header nav with stable callbacks"
```

---

### Task 13: DemosOverview — dedupe DemoShowcase and the examples page

**Files:**

- Create: `apps/website/src/components/sections/DemosOverview.tsx`
- Modify: `apps/website/src/components/sections/DemoShowcase.tsx` (full rewrite)
- Modify: `apps/website/src/routes/examples.lazy.tsx` (full rewrite)

**Interfaces:**

- Produces: `DemosOverview({ title }: { title: string })` — SectionHeader (shared description) + DemosList + the shared trailing note with `fadeUp(0.3)`.

- [ ] **Step 1: Create `apps/website/src/components/sections/DemosOverview.tsx`:**

```tsx
import { motion } from 'motion/react';
import { SectionHeader } from '../ui/section-header';
import { fadeUp } from '@/lib/motion-presets';
import { DemosList } from './DemosList';

const DESCRIPTION =
  'Experience common React performance issues firsthand. Each demo intentionally includes rendering problems that React Render Insights would help you identify.';

/**
 * Demos header + grid + console-log note, shared between the homepage
 * DemoShowcase section and the /examples page (previously duplicated).
 */
export function DemosOverview({ title }: { title: string }) {
  return (
    <>
      <SectionHeader title={title} description={DESCRIPTION} />

      <DemosList />

      <motion.div className="text-center mt-12" {...fadeUp(0.3)}>
        <p className="text-sm text-slate-500">
          All demos include console logs showing re-render patterns. Open DevTools to see what's
          happening!
        </p>
      </motion.div>
    </>
  );
}
```

- [ ] **Step 2: Replace `DemoShowcase.tsx` content with:**

```tsx
import { DemosOverview } from './DemosOverview';

export function DemoShowcase() {
  return (
    <section id="interactive-demos" className="py-24 px-4 bg-slate-900/30">
      <div className="container mx-auto max-w-7xl">
        <DemosOverview title="Try Interactive Demos" />
      </div>
    </section>
  );
}
```

- [ ] **Step 3: Replace `routes/examples.lazy.tsx` content with:**

```tsx
import { createLazyFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { DemosOverview } from '../components/sections/DemosOverview';

export const Route = createLazyFileRoute('/examples')({
  component: ExamplesPage,
});

function ExamplesPage() {
  return (
    <div className="min-h-screen bg-slate-950 pt-24 pb-16">
      <div className="container mx-auto px-4 max-w-7xl">
        {/* Back link */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>

        <DemosOverview title="Interactive Demos" />
      </div>
    </div>
  );
}
```

(The two pages keep their different titles — 'Try Interactive Demos' vs 'Interactive Demos' — and their different wrappers; only the genuinely identical middle is shared.)

- [ ] **Step 4: Run gates. Orchestrator: screenshot the homepage demos section AND `/examples` — identical to baseline.**

- [ ] **Step 5: Commit**

```bash
git add apps/website/src/components/sections/DemosOverview.tsx apps/website/src/components/sections/DemoShowcase.tsx apps/website/src/routes/examples.lazy.tsx
git commit -m "refactor(website): share DemosOverview between homepage and examples page"
```

---

### Task 14: Shared gradient class constants

**Files:**

- Create: `apps/website/src/lib/styles.ts`
- Modify (adopt the constants): `apps/website/src/components/sections/Hero.tsx`, `FinalCTA.tsx`, `Demo.tsx`, `components/layout/Header.tsx`, `components/ErrorScreen.tsx`, `routes/__root.tsx`

**Interfaces:**

- Produces:

  ```ts
  export const GRADIENT_BRAND = 'bg-gradient-to-r from-indigo-500 to-purple-600';
  export const GRADIENT_BRAND_HOVER = `${GRADIENT_BRAND} hover:from-indigo-600 hover:to-purple-700`;
  ```

  (A wrapper component was rejected — see Spec deviations #3. The demo files keep their inline gradient strings: importing shared style constants into intentionally-messy demo code adds coupling for no reader benefit, and demos are excluded from cleanup beyond Task 16.)

- [ ] **Step 1: Create `apps/website/src/lib/styles.ts`:**

```ts
/**
 * Shared class-string fragments for the brand gradient used on primary
 * CTAs. Composed with cn()/template strings — deliberately not a component,
 * so adopting it never changes the rendered component tree.
 *
 * NOTE: only classes already present in the pre-compiled src/index.css work;
 * never build class names dynamically.
 */

export const GRADIENT_BRAND = 'bg-gradient-to-r from-indigo-500 to-purple-600';

export const GRADIENT_BRAND_HOVER = `${GRADIENT_BRAND} hover:from-indigo-600 hover:to-purple-700`;
```

- [ ] **Step 2: Adopt in each file** — mechanical replacement of the exact substrings; the surrounding classes stay. Examples of the edit shape (apply the same pattern at every occurrence in the six files listed):

Hero.tsx line 136:

```tsx
<Button size="lg" className={`gap-2 ${GRADIENT_BRAND_HOVER} text-lg px-8`}>
```

Header.tsx Get Started buttons: `className={`${GRADIENT_BRAND_HOVER} hidden sm:inline-flex`}` (desktop) and `className={GRADIENT_BRAND}` (mobile — it has no hover classes today; do not add them).
Demo.tsx CTA anchor (line 152): `className={`inline-flex items-center gap-2 px-6 py-3 ${GRADIENT_BRAND_HOVER} rounded-lg transition-all`}`.
FinalCTA.tsx Install Now button (line 50): `className={`gap-2 ${GRADIENT_BRAND_HOVER} text-lg px-8 py-6`}`.
ErrorScreen.tsx reload button: `className={`gap-2 ${GRADIENT_BRAND_HOVER}`}`.
`routes/__root.tsx` NotFound link (line 21): `className={`inline-block px-6 py-3 ${GRADIENT_BRAND} rounded-lg hover:from-indigo-600 hover:to-purple-700 transition-all`}` — note this one keeps its hover classes positioned after `rounded-lg` exactly as today, so use `GRADIENT_BRAND` + the existing literal remainder.

Add `import { GRADIENT_BRAND, GRADIENT_BRAND_HOVER } from '@/lib/styles';` (or relative path where `@` is not already used in the file — match the file's existing import style).

Deliberately NOT changed: gradient strings inside `CounterDemo/TodoDemo/ComplexDemo` (excluded), the logo `bg-gradient-to-br` marks (different direction, different pattern), and vendored ui files.

- [ ] **Step 3: Verify no rendered-class drift**

```bash
npm --workspace apps/website run build
grep -rn "from-indigo-500 to-purple-600" apps/website/src --include='*.tsx' | grep -v examples/ | grep -v "to-br"
```

Expected: remaining matches only in vendored `components/ui/` files (untouched) — every non-demo `bg-gradient-to-r` usage goes through the constants.

- [ ] **Step 4: Run remaining gates. Orchestrator: hover every primary CTA (Hero, Header, Demo, FinalCTA) — gradient + hover shift identical.**

- [ ] **Step 5: Commit**

```bash
git add apps/website/src/lib/styles.ts apps/website/src/components apps/website/src/routes/__root.tsx
git commit -m "refactor(website): share brand-gradient class constants"
```

---

### Task 15: Demo page shells — DemoPageLayout and PerformanceIssuesCard

**Files:**

- Create: `apps/website/src/components/examples/DemoPageLayout.tsx`
- Create: `apps/website/src/components/examples/PerformanceIssuesCard.tsx`

**Interfaces:**

- Produces:
  ```tsx
  DemoPageLayout({ maxWidthClass, children }: { maxWidthClass: 'max-w-4xl' | 'max-w-7xl'; children: ReactNode })
  interface DemoIssue { strong?: string; text: string }   // exported from PerformanceIssuesCard.tsx
  PerformanceIssuesCard({ issues, footer }: { issues: readonly DemoIssue[]; footer: string })  // memoized
  ```
  (`DemoIssue` is a data shape rather than `ReactNode[]` so the route files hold plain data — no JSX elements in arrays, which `react/jsx-key` would flag.)
- Consumed by: Task 16's route recomposition. **These components are used ONLY above/beside the demo components (in route files), never inside them** — see Global Constraints.

- [ ] **Step 1: Create `apps/website/src/components/examples/DemoPageLayout.tsx`:**

```tsx
import { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Link } from '@tanstack/react-router';
import { fadeUpMount } from '@/lib/motion-presets';

interface DemoPageLayoutProps {
  /** Pre-baked class (Tailwind is precompiled): counter/todo use max-w-4xl, complex uses max-w-7xl */
  maxWidthClass: 'max-w-4xl' | 'max-w-7xl';
  children: ReactNode;
}

/**
 * Page chrome shared by the three demo pages: container, back-link, and
 * mount animation. Lives in the ROUTE component (above the demo component),
 * so it renders once and never appears in the render cycles the library
 * highlights while visitors interact with a demo.
 */
export function DemoPageLayout({ maxWidthClass, children }: DemoPageLayoutProps) {
  return (
    <div className="min-h-screen bg-slate-950 py-16 px-4">
      <div className={`container mx-auto ${maxWidthClass}`}>
        <Link
          to="/"
          className="inline-block mb-8 text-indigo-400 hover:text-indigo-300 transition-colors"
        >
          ← Back to Home
        </Link>

        <motion.div {...fadeUpMount()}>{children}</motion.div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `apps/website/src/components/examples/PerformanceIssuesCard.tsx`:**

```tsx
import { memo } from 'react';
import { Card } from '../ui/card';

export interface DemoIssue {
  /** Bolded lead-in (component or concept name); omitted for plain items */
  strong?: string;
  /** Rest of the line, INCLUDING its leading space or ' - ' separator */
  text: string;
}

interface PerformanceIssuesCardProps {
  issues: readonly DemoIssue[];
  footer: string;
}

/**
 * The red "Performance Issues in This Demo" card shown under each demo.
 * Memoized with module-static props so it never re-renders during demo
 * interaction (and thus never shows up in the library's highlights).
 */
export const PerformanceIssuesCard = memo(function PerformanceIssuesCard({
  issues,
  footer,
}: PerformanceIssuesCardProps) {
  return (
    <Card className="p-6 bg-red-500/10 border-red-500/20">
      <h3 className="text-lg mb-2 text-red-400">Performance Issues in This Demo</h3>
      <ul className="space-y-2 text-sm text-slate-300">
        {issues.map((issue) => (
          <li key={issue.text}>
            • {issue.strong && <strong>{issue.strong}</strong>}
            {issue.text}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-slate-400">{footer}</p>
    </Card>
  );
});
```

(Rendered text nodes are `'• '` + `<strong>` + the text (which carries its own leading space) — byte-identical to today's `• <strong>X</strong> rest` markup. `issue.text` is a valid key: texts are unique even where the strong repeats, e.g. ComplexDemo's two TrendChart items.)

- [ ] **Step 3: Run gates (components not yet consumed — build/lint/tsc only; eslint may flag them as unused, which resolves in Task 16; if it blocks, combine this commit with Task 16's).**

- [ ] **Step 4: Commit**

```bash
git add apps/website/src/components/examples/DemoPageLayout.tsx apps/website/src/components/examples/PerformanceIssuesCard.tsx
git commit -m "refactor(website): add demo page shell components"
```

---

### Task 16: Recompose demo routes; slim the demo files

**Files:**

- Modify: `apps/website/src/routes/examples/counter.lazy.tsx` (full rewrite)
- Modify: `apps/website/src/routes/examples/todo.lazy.tsx` (full rewrite)
- Modify: `apps/website/src/routes/examples/complex.lazy.tsx` (full rewrite)
- Modify: `apps/website/src/components/examples/CounterDemo.tsx` (remove shell, keep everything else byte-identical)
- Modify: `apps/website/src/components/examples/TodoDemo.tsx` (same)
- Modify: `apps/website/src/components/examples/ComplexDemo.tsx` (same + two type fixes)

**Interfaces:**

- Consumes: `DemoPageLayout`, `PerformanceIssuesCard` (Task 15).
- The demo components now render ONLY their demo content (header through render-stat cards). The page container, back link, mount animation, and issues card move to the route files.

**CRITICAL: inside each demo component, every intentional anti-pattern, `❌ ISSUE` comment, `debug.render` call, hook, and handler stays byte-identical. The ONLY changes are at the outermost JSX shell and the issues-card block, exactly as specified below.**

- [ ] **Step 1: Rewrite `routes/examples/counter.lazy.tsx`:**

```tsx
import { createLazyFileRoute } from '@tanstack/react-router';
import { CounterDemo } from '../../components/examples/CounterDemo';
import { DemoPageLayout } from '../../components/examples/DemoPageLayout';
import {
  PerformanceIssuesCard,
  type DemoIssue,
} from '../../components/examples/PerformanceIssuesCard';

export const Route = createLazyFileRoute('/examples/counter')({
  component: CounterPage,
});

const COUNTER_ISSUES: readonly DemoIssue[] = [
  { strong: 'StaticHeader', text: ' re-renders on every count change (should be memoized)' },
  { strong: 'CountDisplay', text: ' creates new style object on every render' },
  { strong: 'ExpensiveStats', text: ' recalculates on every render (should use useMemo)' },
  { strong: 'ActionButtons', text: ' re-renders because of new function references' },
  { text: 'All callbacks created inline without useCallback' },
];

const COUNTER_ISSUES_FOOTER =
  "With React Render Insights, you'd see these components flash with color-coded highlights, instantly identifying the performance bottlenecks.";

function CounterPage() {
  return (
    <DemoPageLayout maxWidthClass="max-w-4xl">
      <CounterDemo />
      <PerformanceIssuesCard issues={COUNTER_ISSUES} footer={COUNTER_ISSUES_FOOTER} />
    </DemoPageLayout>
  );
}
```

- [ ] **Step 2: Slim `CounterDemo.tsx`** — inside the `CounterDemo` function, the state, refs, `debug.render`, and handlers (lines 129-143) are untouched. Replace ONLY the returned JSX shell: today it returns the page `div > container > Link + motion.div > [StaticHeader … issues Card]`. It now returns a fragment of exactly the demo content that was inside the motion.div, minus the issues card (moved to the route):

```tsx
return (
  <>
    <StaticHeader />

    <Card className="p-8 mb-6 bg-slate-900/50 border-slate-800">
      <CountDisplay count={count} />
      <ActionButtons
        onIncrement={handleIncrement}
        onDecrement={handleDecrement}
        onReset={handleReset}
      />
    </Card>

    <div className="grid md:grid-cols-2 gap-6 mb-6">
      <ExpensiveStats />

      <Card className="p-6 bg-slate-900/50 border-slate-800">
        <h3 className="text-lg mb-2">Render Statistics</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">Total Renders:</span>
            <span className="text-white">{renderCountRef.current}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Current Count:</span>
            <span className="text-white">{count}</span>
          </div>
        </div>
      </Card>
    </div>
  </>
);
```

Remove the now-unused imports from CounterDemo.tsx: `motion` from 'motion/react' and `Link` from '@tanstack/react-router'. Everything above the return (all four `❌ ISSUE` child components and the CounterDemo hook/handler block) is byte-identical.

DOM note: the demo content previously ended with `mb-6` on the stats grid followed by the issues Card as a sibling inside the same motion.div; the route now renders `<CounterDemo />` and `<PerformanceIssuesCard />` as adjacent children of the same motion.div — identical flow layout.

- [ ] **Step 3: Rewrite `routes/examples/todo.lazy.tsx`** (same pattern):

```tsx
import { createLazyFileRoute } from '@tanstack/react-router';
import { TodoDemo } from '../../components/examples/TodoDemo';
import { DemoPageLayout } from '../../components/examples/DemoPageLayout';
import {
  PerformanceIssuesCard,
  type DemoIssue,
} from '../../components/examples/PerformanceIssuesCard';

export const Route = createLazyFileRoute('/examples/todo')({
  component: TodoPage,
});

const TODO_ISSUES: readonly DemoIssue[] = [
  { strong: 'TodoItem', text: ' components re-render when sibling todos change' },
  { strong: 'Input changes', text: ' cause entire todo list to re-render' },
  { strong: 'Filter operation', text: ' runs on every render (not memoized)' },
  { strong: 'TodoStats', text: ' recalculates stats on every keystroke' },
  {
    strong: 'Inline functions',
    text: ' (handleToggle, handleDelete) cause all items to re-render',
  },
  { strong: 'TodoHeader', text: ' re-renders when todos change' },
];

const TODO_ISSUES_FOOTER =
  "React Render Insights would highlight each TodoItem with different colors based on why they're rendering, making it obvious which optimizations to apply.";

function TodoPage() {
  return (
    <DemoPageLayout maxWidthClass="max-w-4xl">
      <TodoDemo />
      <PerformanceIssuesCard issues={TODO_ISSUES} footer={TODO_ISSUES_FOOTER} />
    </DemoPageLayout>
  );
}
```

- [ ] **Step 4: Slim `TodoDemo.tsx`** — hooks/handlers/filter (lines 147-190) untouched. The return drops the outer `div > container > Link + motion.div` shell and the trailing issues Card; it returns a fragment starting at `<TodoHeader …/>` and ending after the `TodoStats`/Render-Count grid `</div>`. Remove the now-unused `Link` import; **keep** `motion` and `AnimatePresence` imports (`TodoItem` uses both).

- [ ] **Step 5: Rewrite `routes/examples/complex.lazy.tsx`:**

```tsx
import { createLazyFileRoute } from '@tanstack/react-router';
import { ComplexDemo } from '../../components/examples/ComplexDemo';
import { DemoPageLayout } from '../../components/examples/DemoPageLayout';
import {
  PerformanceIssuesCard,
  type DemoIssue,
} from '../../components/examples/PerformanceIssuesCard';

export const Route = createLazyFileRoute('/examples/complex')({
  component: ComplexPage,
});

const COMPLEX_ISSUES: readonly DemoIssue[] = [
  {
    strong: 'React Context overuse',
    text: ' - Single context with multiple values causes all consumers to re-render',
  },
  { strong: 'Context value not memoized', text: ' - New object created on every provider render' },
  {
    strong: 'DashboardHeader',
    text: ' re-renders when settings change even though it only needs userName and lastUpdated',
  },
  {
    strong: 'TrendChart',
    text: ' re-renders from Context even though it only checks showTrends flag',
  },
  { strong: 'Deep component tree', text: ' causes cascading re-renders down the hierarchy' },
  { strong: 'MetricCard', text: ' components all re-render when any single metric changes' },
  { strong: 'TrendChart', text: ' performs expensive SVG calculations on every render' },
  { strong: 'UserList', text: ' sorts users on every render (not memoized)' },
  { strong: 'UserListItem', text: ' components re-render when sibling users change' },
  { strong: 'useEffect auto-refresh', text: ' triggers multiple state updates' },
  { strong: 'Inline functions', text: ' passed to child components cause unnecessary re-renders' },
];

const COMPLEX_ISSUES_FOOTER =
  "React Render Insights would show you exactly which components are re-rendering and why, with color-coded highlights for hook changes (red), prop changes (teal), and parent re-renders (green). You'd immediately see that Context changes are triggering re-renders in components that don't need those values. This would make it obvious to split the context or use context selectors.";

function ComplexPage() {
  return (
    <DemoPageLayout maxWidthClass="max-w-7xl">
      <ComplexDemo />
      <PerformanceIssuesCard issues={COMPLEX_ISSUES} footer={COMPLEX_ISSUES_FOOTER} />
    </DemoPageLayout>
  );
}
```

- [ ] **Step 6: Slim `ComplexDemo.tsx`** — in `DashboardContent`, hooks/effect/handlers (lines 321-373) untouched; the return drops the `div > container > Link + motion.div` shell and the trailing issues Card, returning a fragment from the `flex justify-between` header div through the UserList/Render-Count grid. Remove the now-unused `Link` import (**keep** `motion` — check first with `grep -n "motion\." apps/website/src/components/examples/ComplexDemo.tsx`; after the shell removal nothing else uses it, so remove it too if that grep only matched the deleted wrapper). Two approved type fixes in this file:
  1. `MetricCard`'s prop `icon: any` (line 94) → `icon: LucideIcon` with `import type { LucideIcon } from 'lucide-react';`
  2. Remove the dead `avatar` field: delete `avatar: string;` from the `User` interface (line 48) and the `avatar: 'A'`…`avatar: 'E'` entries from the users array (lines 331-335). It is set but never rendered (the UI shows `user.name.charAt(0)`).

**Footer whitespace caveat for Steps 1/3/5:** the original footer paragraphs contain JSX-source line breaks that collapse to single spaces when rendered. The `COUNTER/TODO/COMPLEX_ISSUES_FOOTER` strings above are those paragraphs with the breaks already collapsed — the rendered text is identical.

- [ ] **Step 7: Run gates.**

- [ ] **Step 8: Orchestrator demo-behavior check (the critical one):**
  1. Screenshot all three demo pages vs baseline.
  2. On `/examples/counter` with the library toolbar: enable Highlights, click Increment 3× — the same components flash as baseline (StaticHeader, CountDisplay, ExpensiveStats, ActionButtons, CounterDemo), the on-page render counter increments identically, and **neither DemoPageLayout nor PerformanceIssuesCard appears in the inspector's render cycles during clicks**.
  3. On `/examples/todo`: type in the input, toggle a todo — same flash set as baseline.
  4. On `/examples/complex`: toggle a setting — context-consumer flashes identical to baseline.

- [ ] **Step 9: Commit**

```bash
git add apps/website/src/routes/examples apps/website/src/components/examples
git commit -m "refactor(website): move demo page chrome to routes, keep demo internals intact"
```

---

### Task 17: Notes for the future — globals.css comment, TODO entry

**Files:**

- Modify: `apps/website/src/styles/globals.css:1` (prepend comment)
- Modify: `TODO` (repo root, gitignored — appended, not committed)

- [ ] **Step 1: Prepend to `apps/website/src/styles/globals.css`:**

```css
/*
 * NOT IMPORTED ANYWHERE (yet). This is the Tailwind v4 source (design
 * tokens) that Figma Make exported alongside the pre-compiled
 * src/index.css actually used by the app. Kept as the source of truth
 * for the planned "wire Tailwind properly" follow-up — see TODO.
 */
```

- [ ] **Step 2: Append to the gitignored `TODO` file at the repo root** (create if missing):

```bash
printf '%s\n' '- website: wire Tailwind v4 properly (vite plugin + src/styles/globals.css as source, drop pre-compiled src/index.css) with pixel-parity verification. See docs/superpowers/specs/2026-07-04-website-refactor-design.md.' >> TODO
```

- [ ] **Step 3: Run gates (comment-only change). Commit the CSS comment only** (`TODO` is gitignored):

```bash
git add apps/website/src/styles/globals.css
git commit -m "docs(website): mark globals.css as unwired Tailwind source"
```

---

### Task 18: Final sweep and full verification

**Files:** none new — verification, plus fixes for anything the sweep finds.

- [ ] **Step 1: Dead-reference sweep**

```bash
grep -rn "figma:asset\|preloadCriticalAssets\|createSectionObserver\|onFID\|process\.env\.NODE_ENV" apps/website/src
```

Expected: no matches. Fix any stragglers.

```bash
grep -rn "react-render-insights/babel\"" apps/website/src
grep -rn "react-render-insights/babel'" apps/website/src
grep -rn "RenderInsights>" apps/website/src
grep -rn "Ctrl+Shift" apps/website/src
```

Expected: no matches for any of the four (only `/babel-plugin` remains — check `vite.config.ts` still has it: `grep -n babel-plugin apps/website/vite.config.ts`; `RenderInsights>` catches the removed fake `<RenderInsights>` wrapper without matching the brand name "React Render Insights").

- [ ] **Step 2: Full gates one more time** (build, eslint vs baseline, tsc vs baseline).

- [ ] **Step 3: Orchestrator full visual pass** — all 5 routes × 2 widths vs Task 1 baselines; the only allowed diffs are the approved copy-accuracy fixes (HowItWorks steps 02–04; Installation step 2 snippet, step 3 title+snippet, step 4 text). Full demo interaction pass per Task 16 Step 8.

- [ ] **Step 4: Delete baseline scratch files**

```bash
rm -f docs/superpowers/plans/.baseline-eslint.txt docs/superpowers/plans/.baseline-tsc.txt
```

- [ ] **Step 5: Review the branch diff as a whole**

```bash
git log --oneline main..HEAD
git diff main..HEAD --stat
```

Confirm: no `packages/core` changes except none (the pre-existing `event-handlers.ts` WIP stays uncommitted), no vendored `ui/` primitive changes, no `routeTree.gen.ts` changes.

---

## Copy-accuracy fixes (approved 2026-07-10)

The Installation/HowItWorks copy told users to wrap their app in `<RenderInsights>` (a component that does not exist — the real API is `init()` or `<Insights />` from `react-render-insights/react`) and to "Press Ctrl+Shift+D" (a shortcut the library does not implement — nothing in `packages/core` handles it). Simone approved fixing both; the corrections are baked into Task 8 Step 3 (HowItWorks steps 03–04) and Task 9 (Installation step 3 snippet + step 4 text), and swept in Task 18 Step 1.
