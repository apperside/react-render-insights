# Code Quality Review — Design Document

**Date:** 2026-03-09
**Scope:** Full codebase — `packages/core`, `packages/babel-plugin`, `apps/website`, `examples/`
**Goal:** Eliminate every antipattern, dead code block, duplication, and bug that would cause a senior engineer reviewing this project to raise an eyebrow.
**Approach:** Full audit first (complete), then fix in dependency order (bottom-up: utilities → core → UI → plugin → site).

---

## Audit Results

### 🔴 Bugs

| ID | File | Issue |
|----|------|-------|
| B1 | `ui/shared-utils.ts:333` | `removeWithListeners` JSDoc claims it clones the element to strip listeners; implementation only calls `element.remove()`. Lying comment. |
| B2 | `private-storage.ts:77` | `clearPrivateStorage` skips `contextRegistry` (WeakMap). After user clicks "Clear", stale context registrations remain. |

### 🟠 Dead Code

| ID | File | Issue |
|----|------|-------|
| D1 | `fiber-utils.ts:478` | `didFiberUpdate()` — defined, fully documented, never imported or called. |
| D2 | `fiber-utils.ts:77` | `traverseFiberTree()` — recursive (stack overflow risk), only used by `findFiberByDOMNode`. Rewrite caller to use `collectFibers` + loop, then delete. |
| D3 | `hook-tracker.ts:303` | `registerHookName()` — marked `@deprecated`, never called in production code. |
| D4 | `render-tracker.ts:439` | `detectChangesFromSnapshot()` — the only call site is guarded by a condition the code itself calls "unusual" and "shouldn't happen". 80 lines of unreachable duplicated logic. |
| D5 | `fiber-utils.ts:394` | Orphaned JSDoc block describing the old `getDOMNode` export, now misattributed above `getDirectDOMNode`. |

### 🟠 Code Duplication

| ID | File | Issue |
|----|------|-------|
| C1 | `render-tracker.ts:529,542` | `getChangedProps` and `getChangedPropsFromValues` are identical — both return `compareProps(prev, next, 'valueChanged')`. |
| C2 | `render-tracker.ts` | Resolved by D4 — `detectChangesFromSnapshot` deletion eliminates the duplication. |
| C3 | `ui/inspector.ts:43` | `COMPONENT_ITEM_HEIGHT = 52` is a local magic number that duplicates `COMPONENT_LIST_ITEM_HEIGHT_PX` from `constants.ts`. |

### 🟡 Performance

| ID | File | Issue |
|----|------|-------|
| P1 | `fiber-utils.ts:104` | `getFiberTagName` calls `Object.entries(FiberTag).find()` — O(n) scan on every call, called in the hot render path. Replace with a static reverse-lookup Map built once at module load. |
| P2 | `fiber-utils.ts:46` | `collectFibers` allocates a `children[]` array per fiber just to reverse-push siblings. Replace with a reverse loop directly into the stack — zero intermediate allocation. |

### 🟡 API / Type Safety

| ID | File | Issue |
|----|------|-------|
| A1 | `index.ts` | `ReactRenderInsights` class is not exported. `init()` returns an instance but users cannot name the type. Export a public interface or the class itself. |
| A2 | `index.ts:126` | Version `'0.1.0'` hardcoded in log output — will silently drift from `package.json`. Remove from log. |
| X4 | `index.ts` | `renderCount` field tracks the same value as `renderCycleCount` and is only used at init time. Remove it. |

### 🟡 Babel Plugin

| ID | File | Issue |
|----|------|-------|
| B-P1 | `babel-plugin/src/index.js` | Plugin is plain JavaScript while all other packages are TypeScript. Inconsistent. Convert to TypeScript. |
| B-P2 | `babel-plugin/src/index.js` | `HOOK_NAMES` missing React 18/19 hooks: `useId`, `useTransition`, `useDeferredValue`, `useSyncExternalStore`, `useInsertionEffect`, `useOptimistic`, `use`. Gaps cause misaligned hook indices. |
| B-P3 | `babel-plugin/src/index.js` | Custom hooks (`useFoo`, `useMyState`) are silently skipped, causing hook index drift for all subsequent built-in hooks. Fix: match all identifiers starting with `use` + uppercase third char (Rules of Hooks convention). |

### 🟡 Website / Repository

| ID | File | Issue |
|----|------|-------|
| W3 | `apps/website/build/` | Build output committed to the repo. Should be in `.gitignore`. |

### 🟢 Minor

| ID | File | Issue |
|----|------|-------|
| X1 | `utils/comparison.ts` | `shallowEqual` is exported and tested but never imported in production code. Use it in `prop-comparison.ts` as a fast path, or remove it with its tests. |
| X2 | `constants.ts` / `constants/fiber.ts` | Two constants files with no clear ownership in their names. Rename to communicate the boundary. |
| X3 | Multiple | 3–6 `logger.debug` calls per component per render cycle in the hot path. Consolidate to one structured log per component. |
| W1 | `apps/website/src/components/sections/` | `Demo.tsx` and `DemoShowcase.tsx` serve overlapping purposes. Consolidate. |

---

## Fix Execution Order

Fixes are applied bottom-up so each layer is clean before the layer above it is touched.

### Phase 1 — Utilities (no dependents to break)
1. P1: Build static reverse-lookup Map in `fiber-utils.ts`
2. P2: Eliminate intermediate array in `collectFibers`
3. D5: Remove orphaned JSDoc in `fiber-utils.ts`
4. X1: Either wire `shallowEqual` into `prop-comparison.ts` fast path, or delete it + tests
5. X2: Rename constants files

### Phase 2 — Core Logic
6. D1: Delete `didFiberUpdate`
7. D2: Rewrite `findFiberByDOMNode` with `collectFibers`, delete `traverseFiberTree`
8. D3: Delete `registerHookName`
9. D4: Delete `detectChangesFromSnapshot` and its call site
10. C1: Delete `getChangedPropsFromValues`, consolidate to `getChangedProps`
11. B2: Fix `contextRegistry` — convert to regular `Map` for clearability
12. X4: Remove `renderCount` field
13. A1: Export `ReactRenderInsights` interface/class
14. A2: Remove hardcoded version string

### Phase 3 — UI Layer
15. C3: Replace local `COMPONENT_ITEM_HEIGHT` with imported constant
16. B1: Fix `removeWithListeners` — correct implementation or rename/redocument
17. X3: Reduce debug logging verbosity in hot path

### Phase 4 — Babel Plugin
18. B-P2: Add missing React 18/19 hooks to `HOOK_NAMES`
19. B-P3: Extend hook detection to all `use*` identifiers
20. B-P1: Convert plugin to TypeScript

### Phase 5 — Repository / Website
21. W3: Add `apps/website/build/` to `.gitignore`
22. W1: Consolidate `Demo.tsx` / `DemoShowcase.tsx`
