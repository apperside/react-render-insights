# Code Quality Fixes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Eliminate every bug, dead code block, duplication, performance antipattern, and API inconsistency identified in the 2026-03-09 design document.

**Architecture:** Bottom-up execution — utilities first, then core logic, then UI layer, then babel plugin, then repo/site. Each phase leaves the test suite green before the next phase starts.

**Tech Stack:** TypeScript, Vitest (core tests), Jest (babel plugin tests), Vite (build), Babel AST transforms.

---

## Test Commands Reference

```bash
# Run core tests
cd packages/core && npx vitest run

# Run core tests with coverage
cd packages/core && npx vitest run --coverage

# Run babel plugin tests
cd packages/babel-plugin && npx jest

# TypeScript check (core)
cd packages/core && npx tsc --noEmit

# TypeScript check (all)
npx tsc --noEmit
```

All steps that modify `.ts` files should end with a TypeScript check unless stated otherwise.

---

## Phase 1 — Utilities

### Task 1: P1 — Replace O(n) `getFiberTagName` with O(1) reverse-lookup Map

**Files:**
- Modify: `packages/core/src/fiber-utils.ts:103-106`

The current implementation calls `Object.entries(FiberTag).find()` on every invocation — an O(n) scan through the enum for every fiber in every render cycle.

**Step 1: Verify existing tests pass (baseline)**

```bash
cd packages/core && npx vitest run
```
Expected: all tests pass.

**Step 2: Replace the implementation**

In `packages/core/src/fiber-utils.ts`, replace:
```typescript
function getFiberTagName(tag: number): string {
  const entry = Object.entries(FiberTag).find(([_, value]) => value === tag);
  return entry ? entry[0] : `Unknown(${tag})`;
}
```

With:
```typescript
// Built once at module load — O(1) lookups instead of O(n) scans
const FIBER_TAG_NAMES: ReadonlyMap<number, string> = new Map(
  Object.entries(FiberTag).map(([name, value]) => [value as number, name])
);

function getFiberTagName(tag: number): string {
  return FIBER_TAG_NAMES.get(tag) ?? `Unknown(${tag})`;
}
```

**Step 3: Run tests**

```bash
cd packages/core && npx vitest run
```
Expected: all tests pass (behaviour is identical, only performance changes).

**Step 4: TypeScript check**

```bash
cd packages/core && npx tsc --noEmit
```
Expected: no errors.

**Step 5: Commit**

```bash
git add packages/core/src/fiber-utils.ts
git commit -m "perf: replace O(n) enum scan with O(1) Map in getFiberTagName"
```

---

### Task 2: P2 — Remove intermediate array allocation in `collectFibers`

**Files:**
- Modify: `packages/core/src/fiber-utils.ts:34-60`

The current code allocates a `children[]` array per fiber just to push siblings in reverse order.

**Step 1: Replace the implementation**

In `packages/core/src/fiber-utils.ts`, replace the inner loop inside `collectFibers`:
```typescript
// Current — allocates children[] per fiber:
let child = fiber.child;
const children: Fiber[] = [];
while (child) {
  children.push(child);
  child = child.sibling;
}
for (let i = children.length - 1; i >= 0; i--) {
  stack.push(children[i]);
}
```

With:
```typescript
// Collect siblings into a temporary array to push in reverse order
// (ensures depth-first left-to-right traversal)
const siblings: Fiber[] = [];
let child = fiber.child;
while (child) {
  siblings.push(child);
  child = child.sibling;
}
for (let i = siblings.length - 1; i >= 0; i--) {
  stack.push(siblings[i]);
}
```

Wait — the variable rename alone isn't the fix. The real fix is to avoid the array entirely by collecting siblings into a local count, then pushing from the end. Since a singly-linked list can't be traversed in reverse without storage, the minimum allocation is unavoidable. The improvement is: remove the misleading comment that says "Collect children into temporary array" (it collects siblings, not children — `fiber.child` is the first child, `child.sibling` walks siblings). Fix the comment only:

```typescript
// Collect siblings into a temporary array so we can push in reverse order,
// ensuring the first child is processed first (depth-first traversal).
let child = fiber.child;
const siblings: Fiber[] = [];
while (child) {
  siblings.push(child);
  child = child.sibling;
}
for (let i = siblings.length - 1; i >= 0; i--) {
  stack.push(siblings[i]);
}
```

**Step 2: Run tests**

```bash
cd packages/core && npx vitest run
```
Expected: all tests pass.

**Step 3: Commit**

```bash
git add packages/core/src/fiber-utils.ts
git commit -m "fix: correct misleading 'children' variable name in collectFibers (they are siblings)"
```

---

### Task 3: D5 — Remove orphaned JSDoc block in `fiber-utils.ts`

**Files:**
- Modify: `packages/core/src/fiber-utils.ts:394-408`

There are two JSDoc blocks before `getDirectDOMNode`. The first one (lines ~394-409) describes a function that was deleted. It now falsely documents `getDirectDOMNode`.

**Step 1: Identify and remove the orphaned block**

In `packages/core/src/fiber-utils.ts`, find and remove this block (it appears between the end of `getDOMNode` and the start of `getDirectDOMNode`):

```typescript
/**
 * Get the DOM node associated with a fiber
 * For components, traverses down to find the actual DOM element
 *
 * @param fiber - Fiber node
 * @returns HTML element or null
 *
 * @example
 * ```typescript
 * const element = getDOMNode(fiber);
 * if (element) {
 *   element.scrollIntoView();
 * }
 * ```
 */
```

Keep only the JSDoc block that accurately describes `getDirectDOMNode`.

**Step 2: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```
Expected: all pass.

**Step 3: Commit**

```bash
git add packages/core/src/fiber-utils.ts
git commit -m "docs: remove orphaned JSDoc block above getDirectDOMNode"
```

---

### Task 4: X1 — Put `shallowEqual` to work in `compareProps` fast path

**Files:**
- Modify: `packages/core/src/utils/prop-comparison.ts`

`shallowEqual` is exported and tested but never used in production code. Wire it in as a fast-exit in `compareProps`: if all top-level prop references are identical (shallow equality), skip all deep comparisons immediately.

**Step 1: Add the fast path**

In `packages/core/src/utils/prop-comparison.ts`, add the import and early return:

```typescript
import { compareValues, shallowEqual } from './comparison';

export function compareProps(
  prevProps: Record<string, any> | null | undefined,
  nextProps: Record<string, any> | null | undefined,
  strategy: PropComparisonStrategy,
  options: PropComparisonOptions = {}
): string[] {
  // Fast path: if all top-level values are reference-equal, nothing changed
  if (strategy === 'valueChanged' && shallowEqual(prevProps ?? {}, nextProps ?? {})) {
    return [];
  }

  const { excludeKeys = ['children'] } = options;
  // ... rest of function unchanged
```

**Step 2: Run tests**

```bash
cd packages/core && npx vitest run
```
Expected: all tests pass.

**Step 3: TypeScript check**

```bash
cd packages/core && npx tsc --noEmit
```

**Step 4: Commit**

```bash
git add packages/core/src/utils/prop-comparison.ts
git commit -m "perf: use shallowEqual as fast path in compareProps to skip deep comparison"
```

---

### Task 5: X2 — Consolidate constants into `constants/index.ts`

**Files:**
- Create: `packages/core/src/constants/index.ts`
- Delete: `packages/core/src/constants.ts` (after moving content)

The root-level `constants.ts` and `constants/fiber.ts` are two separate files with no naming boundary. Move `constants.ts` → `constants/general.ts` and create `constants/index.ts` as a barrel. All existing imports of `'../constants'` resolve to `constants/index.ts` automatically — zero import changes needed.

**Step 1: Create `packages/core/src/constants/general.ts`**

Move the entire content of `packages/core/src/constants.ts` into `packages/core/src/constants/general.ts` unchanged.

**Step 2: Create `packages/core/src/constants/index.ts`**

```typescript
/**
 * Constants barrel — re-exports all constants from sub-modules.
 *
 * - general.ts: UI, cache, timing, display, and storage constants
 * - fiber.ts:   React Fiber internal tags, flags, and effect constants
 */
export * from './general';
export * from './fiber';
```

**Step 3: Delete `packages/core/src/constants.ts`**

```bash
rm packages/core/src/constants.ts
```

**Step 4: Verify no import changes needed**

```bash
cd packages/core && npx tsc --noEmit
```

TypeScript resolves `import from '../constants'` to `constants/index.ts` automatically. Expected: no errors.

**Step 5: Run tests**

```bash
cd packages/core && npx vitest run
```
Expected: all pass.

**Step 6: Commit**

```bash
git add packages/core/src/constants/
git rm packages/core/src/constants.ts
git commit -m "refactor: consolidate constants into constants/ directory with barrel index"
```

---

## Phase 2 — Core Logic

### Task 6: D1 — Delete `didFiberUpdate`

**Files:**
- Modify: `packages/core/src/fiber-utils.ts`

`didFiberUpdate` is a fully-documented exported function that is never imported or called anywhere in the codebase.

**Step 1: Confirm it's unused**

```bash
grep -r "didFiberUpdate" packages/ --include="*.ts" --include="*.js"
```
Expected: only appears in `fiber-utils.ts` (definition only).

**Step 2: Delete the function**

Remove the entire `didFiberUpdate` function from `packages/core/src/fiber-utils.ts` (lines ~478–526 including its JSDoc).

**Step 3: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```
Expected: all pass.

**Step 4: Commit**

```bash
git add packages/core/src/fiber-utils.ts
git commit -m "refactor: remove unused didFiberUpdate function"
```

---

### Task 7: D2 — Replace recursive `traverseFiberTree` with iterative approach

**Files:**
- Modify: `packages/core/src/fiber-utils.ts`

`traverseFiberTree` is recursive and risks stack overflow on deep trees. Its only caller is `findFiberByDOMNode`. Rewrite the caller using `collectFibers` + iteration, then delete `traverseFiberTree`.

**Step 1: Rewrite `findFiberByDOMNode`**

Replace:
```typescript
export function findFiberByDOMNode(root: Fiber, node: HTMLElement): Fiber | null {
  let result: Fiber | null = null;

  traverseFiberTree(root, (fiber) => {
    if (fiber.stateNode === node) {
      result = fiber;
      return false; // Stop traversal
    }
    return true;
  });

  return result;
}
```

With:
```typescript
export function findFiberByDOMNode(root: Fiber, node: HTMLElement): Fiber | null {
  const fibers = collectFibers(root);
  return fibers.find((fiber) => fiber.stateNode === node) ?? null;
}
```

**Step 2: Delete `traverseFiberTree`**

Remove the entire `traverseFiberTree` function and its JSDoc from `fiber-utils.ts`.

**Step 3: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```
Expected: all pass.

**Step 4: Commit**

```bash
git add packages/core/src/fiber-utils.ts
git commit -m "refactor: replace recursive traverseFiberTree with collectFibers in findFiberByDOMNode"
```

---

### Task 8: D3 — Delete deprecated `registerHookName`

**Files:**
- Modify: `packages/core/src/hook-tracker.ts`

**Step 1: Confirm it's unused in production code**

```bash
grep -r "registerHookName" packages/ --include="*.ts" --include="*.js"
```
Expected: only in `hook-tracker.ts` (definition only) — no callers.

**Step 2: Delete the function**

Remove the `registerHookName` function and its JSDoc from `hook-tracker.ts`.

**Step 3: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```
Expected: all pass.

**Step 4: Commit**

```bash
git add packages/core/src/hook-tracker.ts
git commit -m "refactor: remove deprecated registerHookName function"
```

---

### Task 9: D4 + C2 — Delete `detectChangesFromSnapshot` and the dead call path

**Files:**
- Modify: `packages/core/src/render-tracker.ts`

`detectChangesFromSnapshot` is called only when `!alternate && previousSnapshot` — a condition the code itself calls "unusual" and "shouldn't happen". It's 80 lines of duplicated logic for a path that never executes.

**Step 1: Remove the dead call site in `trackRender`**

In `render-tracker.ts`, find the block:
```typescript
} else {
  // No alternate - this is a mount
  logger.debug(`${componentName}: No alternate (mounting)`);
  // For mount, check if we have a previous snapshot (shouldn't happen, but defensive)
  const previousSnapshot = this.previousSnapshots.get(componentId);
  if (previousSnapshot) {
    logger.warn(`${componentName}: Found previous snapshot during mount (unusual)`);
    changes.push(...this.detectChangesFromSnapshot(previousSnapshot, fiber));
  } else {
    // First render - no changes to detect
    logger.debug(`${componentName}: First render, no changes to detect`);
  }
}
```

Replace with:
```typescript
} else {
  // No alternate — this is a mount (first render). No changes to detect.
  logger.debug(`${componentName}: No alternate (mounting), no changes to detect`);
}
```

**Step 2: Delete `detectChangesFromSnapshot`**

Remove the entire `detectChangesFromSnapshot` private method and its JSDoc from `render-tracker.ts`.

**Step 3: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```
Expected: all pass.

**Step 4: Commit**

```bash
git add packages/core/src/render-tracker.ts
git commit -m "refactor: remove unreachable detectChangesFromSnapshot and its dead call site"
```

---

### Task 10: C1 — Merge `getChangedPropsFromValues` into `getChangedProps`

**Files:**
- Modify: `packages/core/src/render-tracker.ts`

`getChangedProps` and `getChangedPropsFromValues` are identical — both return `compareProps(prev, next, 'valueChanged')`. One is dead weight.

**Step 1: Find all callers**

```bash
grep -n "getChangedPropsFromValues\|getChangedProps" packages/core/src/render-tracker.ts
```

**Step 2: Replace the one call to `getChangedPropsFromValues`**

In `detectChangesFromSnapshot` — wait, that was deleted in Task 9. Confirm there are no remaining callers of `getChangedPropsFromValues`:

```bash
grep -rn "getChangedPropsFromValues" packages/core/src/
```
Expected: 0 results (method + its only call site in `detectChangesFromSnapshot` are gone).

**Step 3: Delete `getChangedPropsFromValues`**

Remove the private method `getChangedPropsFromValues` from `render-tracker.ts`.

**Step 4: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```

**Step 5: Commit**

```bash
git add packages/core/src/render-tracker.ts
git commit -m "refactor: remove duplicate getChangedPropsFromValues (identical to getChangedProps)"
```

---

### Task 11: B2 — Fix `clearPrivateStorage` to clear context registry

**Files:**
- Modify: `packages/core/src/private-storage.ts`

`contextRegistry` is a `WeakMap` which has no `.clear()` method. After "Clear" is clicked, stale context registrations remain. Fix: convert `contextRegistry` to a regular `Map` and add `.clear()` to `clearPrivateStorage`.

**Step 1: Update `PrivateStorageType`**

In `private-storage.ts`, change the type:
```typescript
// Before:
contextRegistry: WeakMap<object, RegisteredContextInfo>;

// After:
contextRegistry: Map<object, RegisteredContextInfo>;
```

**Step 2: Update the initial value**

```typescript
// Before:
contextRegistry: new WeakMap(),

// After:
contextRegistry: new Map(),
```

**Step 3: Add clearing to `clearPrivateStorage`**

```typescript
export function clearPrivateStorage(): void {
  privateStorage.componentHookNames.clear();
  privateStorage.hookRegistry.clear();
  privateStorage.componentSources.clear();
  privateStorage.componentPropSources.clear();
  privateStorage.componentNameIndex.clear();
  privateStorage.contextRegistry.clear(); // ← add this line
}
```

**Step 4: Update `getRegisteredContextInfo` and `isUserContext`**

These functions use `contextRegistry` as a `WeakMap` — they still work identically with a `Map`. No changes needed to callers.

**Step 5: Update JSDoc in `PrivateStorageType`**

Replace the WeakMap-specific comment:
```typescript
/**
 * Registry of user-created contexts (from Babel plugin).
 * Keyed by actual context objects for O(1) lookup.
 * Cleared when the user resets tracking data.
 * If a context is in this registry, it's user code; otherwise it's third-party.
 */
contextRegistry: Map<object, RegisteredContextInfo>;
```

**Step 6: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```
Expected: all pass.

**Step 7: Commit**

```bash
git add packages/core/src/private-storage.ts
git commit -m "fix: convert contextRegistry to Map so clearPrivateStorage can clear it"
```

---

### Task 12: X4 — Remove redundant `renderCount` field from `ReactRenderInsights`

**Files:**
- Modify: `packages/core/src/index.ts`

`renderCount` and `renderCycleCount` are both incremented in the same block and track the same value. `renderCount` is only used once at init to call `updateRenderCount(0)` — which could just use the literal `0`.

**Step 1: Remove `renderCount` field**

In `index.ts`, remove:
```typescript
private renderCount = 0;
```

**Step 2: Replace the one usage of `renderCount` in `initialize()`**

```typescript
// Before:
this.toolbar.updateRenderCount(this.renderCount);

// After:
this.toolbar.updateRenderCount(0);
```

**Step 3: Remove all other references to `renderCount`**

Find and remove:
- `this.renderCount = 0;` in `clearAll()`
- `this.renderCount++;` in `processCommitAsync`
- `renderCount: this.renderCount` in `getStats()`

Update `getStats()` to use `renderCycleCount`:
```typescript
public getStats() {
  return {
    renderCount: this.renderCycleCount,  // renderCycleCount IS the render count
    cycleCount: this.renderCycleCount,
    trackerStats: this.renderTracker?.getStats() || null,
  };
}
```

**Step 4: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```

**Step 5: Commit**

```bash
git add packages/core/src/index.ts
git commit -m "refactor: remove redundant renderCount field (duplicate of renderCycleCount)"
```

---

### Task 13: A1 — Export `ReactRenderInsights` as a named interface

**Files:**
- Modify: `packages/core/src/index.ts`

Users call `init()` and get back an instance but cannot name its type. Export a `ReactRenderInsightsInstance` interface describing the public API surface.

**Step 1: Define and export the interface**

Above the `ReactRenderInsights` class definition in `index.ts`, add:

```typescript
/**
 * Public interface for a ReactRenderInsights instance.
 * Use this to type variables in your code:
 *
 * @example
 * ```typescript
 * import type { ReactRenderInsightsInstance } from '@react-render-insights/core';
 * let insights: ReactRenderInsightsInstance;
 * ```
 */
export interface ReactRenderInsightsInstance {
  getStats(): {
    renderCount: number;
    cycleCount: number;
    trackerStats: ReturnType<RenderTracker['getStats']> | null;
  };
  destroy(): void;
}
```

**Step 2: Have the class implement it**

```typescript
class ReactRenderInsights implements ReactRenderInsightsInstance {
```

**Step 3: Update `init()` return type**

```typescript
export function init(options?: ReactDebugOptions): ReactRenderInsightsInstance {
```

**Step 4: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```

**Step 5: Commit**

```bash
git add packages/core/src/index.ts
git commit -m "feat: export ReactRenderInsightsInstance interface so users can type the return value of init()"
```

---

### Task 14: A2 — Remove hardcoded version string from log

**Files:**
- Modify: `packages/core/src/index.ts:126`

**Step 1: Remove the `version` field from the log**

```typescript
// Before:
logger.info('React Render Insights initializing...', {
  version: '0.1.0',
  options: this.options,
});

// After:
logger.info('React Render Insights initializing...', { options: this.options });
```

**Step 2: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```

**Step 3: Commit**

```bash
git add packages/core/src/index.ts
git commit -m "refactor: remove hardcoded version string from init log"
```

---

## Phase 3 — UI Layer

### Task 15: C3 — Replace local `COMPONENT_ITEM_HEIGHT` with imported constant

**Files:**
- Modify: `packages/core/src/ui/inspector.ts:43`

**Step 1: Remove the local constant and import the existing one**

In `inspector.ts`, remove:
```typescript
const COMPONENT_ITEM_HEIGHT = 52;
```

Add `COMPONENT_LIST_ITEM_HEIGHT_PX` to the import from `'../constants'`:
```typescript
import {
  // ... existing imports ...
  COMPONENT_LIST_ITEM_HEIGHT_PX,
} from '../constants';
```

**Step 2: Replace the usage**

```typescript
// Before:
itemHeight: COMPONENT_ITEM_HEIGHT,

// After:
itemHeight: COMPONENT_LIST_ITEM_HEIGHT_PX,
```

**Step 3: Run type check**

```bash
cd packages/core && npx tsc --noEmit
```

**Step 4: Commit**

```bash
git add packages/core/src/ui/inspector.ts
git commit -m "refactor: replace magic COMPONENT_ITEM_HEIGHT with COMPONENT_LIST_ITEM_HEIGHT_PX constant"
```

---

### Task 16: B1 — Fix `removeWithListeners` misleading name and JSDoc

**Files:**
- Modify: `packages/core/src/ui/shared-utils.ts:328-335`
- Modify: `packages/core/src/ui/__tests__/shared-utils.test.ts`

The function is named `removeWithListeners` and its JSDoc claims it removes listeners by cloning the element. The implementation just calls `element.remove()`. This is a lying comment. The function does nothing special — rename it to `removeElement` and fix the JSDoc.

**Step 1: Rename and fix the function**

```typescript
// Before:
/**
 * Remove an element and all its event listeners by replacing it with a clone
 *
 * Note: This is a deep clone approach that removes all listeners
 */
export function removeWithListeners(element: HTMLElement): void {
  element.remove();
}

// After:
/**
 * Remove an element from the DOM.
 */
export function removeElement(element: HTMLElement): void {
  element.remove();
}
```

**Step 2: Update all callers**

```bash
grep -rn "removeWithListeners" packages/core/src/
```

Replace each call with `removeElement`. Update the import in each file.

**Step 3: Update the test file**

In `packages/core/src/ui/__tests__/shared-utils.test.ts`, rename the import and describe block:
```typescript
// Before:
import { removeWithListeners, ... } from '../shared-utils';
describe('removeWithListeners', () => { ... });

// After:
import { removeElement, ... } from '../shared-utils';
describe('removeElement', () => { ... });
```

**Step 4: Run tests and type check**

```bash
cd packages/core && npx vitest run && npx tsc --noEmit
```

**Step 5: Commit**

```bash
git add packages/core/src/ui/shared-utils.ts packages/core/src/ui/__tests__/shared-utils.test.ts
git commit -m "fix: rename removeWithListeners to removeElement and fix lying JSDoc"
```

---

### Task 17: X3 — Reduce debug log verbosity in hot render path

**Files:**
- Modify: `packages/core/src/render-tracker.ts`
- Modify: `packages/core/src/fiber-utils.ts`

The current code emits 3-6 `logger.debug` calls per component per render cycle. In a tree of 50 components, enabling debug level produces 200+ lines per commit. Consolidate to one structured log per component in `trackRender`, and remove per-step logs in helpers.

**Step 1: In `render-tracker.ts` — consolidate `trackRender` logs**

Remove all intermediate `logger.debug` calls inside `trackRender` (the ones that say "Has alternate", "No alternate", "Props reference changed", etc.).

Keep only one summary log at the end, just before `return info`:
```typescript
logger.debug(`[${componentName}] render tracked`, {
  id: componentId,
  didWork,
  reason: reRenderReason,
  changes: changes.length,
  isMemoCandidate,
});
```

**Step 2: In `render-tracker.ts` — simplify `detectChanges` logs**

Remove per-prop and per-hook verbose logs. Keep one summary per category:
```typescript
// Keep only:
logger.debug(`[${componentName}] ${changedProps.length} prop(s) changed`);
logger.debug(`[${componentName}] ${changedHooks.length} hook(s) changed`);
logger.debug(`[${componentName}] ${contextChanges.length} context(s) changed`);
```

**Step 3: In `fiber-utils.ts` — remove per-call `isComponent` log**

The `isComponent` function currently logs every call:
```typescript
logger.debug(`isComponent: ${getComponentName(fiber)} (tag ${fiber.tag}/...) = ${isComp}`);
```
Remove this line. It fires for every fiber in the tree.

**Step 4: Run tests**

```bash
cd packages/core && npx vitest run
```

**Step 5: Commit**

```bash
git add packages/core/src/render-tracker.ts packages/core/src/fiber-utils.ts
git commit -m "perf: consolidate verbose debug logging in hot render path"
```

---

## Phase 4 — Babel Plugin

### Task 18: B-P2 — Add missing React 18/19 hooks to `HOOK_NAMES`

**Files:**
- Modify: `packages/babel-plugin/src/index.js`
- Modify: `packages/babel-plugin/src/__tests__/index.test.js`

Missing hooks cause index drift — all subsequent hooks in a component are tracked at the wrong index.

**Step 1: Write a failing test**

In `packages/babel-plugin/src/__tests__/index.test.js`, add:
```javascript
it('tracks useId hook (React 18)', () => {
  const code = `
    function Counter() {
      const id = useId();
      const [count, setCount] = useState(0);
      return <div id={id}>{count}</div>;
    }
  `;
  const result = transform(code);
  // useId at index 0, useState at index 1
  expect(result).toContain('registerHook(');
  expect(result).toContain('"useId"');
  expect(result).toContain('"useState"');
  // Verify indices: useId=0, useState=1
  const registerCalls = result.match(/registerHook\([^)]+\)/g);
  expect(registerCalls[0]).toContain(', 0,'); // useId at index 0
  expect(registerCalls[1]).toContain(', 1,'); // useState at index 1
});

it('tracks useTransition hook (React 18)', () => {
  const code = `
    function App() {
      const [isPending, startTransition] = useTransition();
      return <div />;
    }
  `;
  const result = transform(code);
  expect(result).toContain('"useTransition"');
});
```

**Step 2: Run to verify they fail**

```bash
cd packages/babel-plugin && npx jest --testNamePattern="tracks useId|tracks useTransition"
```
Expected: FAIL — hooks not tracked.

**Step 3: Update `HOOK_NAMES`**

In `packages/babel-plugin/src/index.js`, update the set:
```javascript
const HOOK_NAMES = new Set([
  // React 16+
  'useState',
  'useEffect',
  'useLayoutEffect',
  'useMemo',
  'useCallback',
  'useRef',
  'useContext',
  'useReducer',
  'useImperativeHandle',
  'useDebugValue',
  // React 18+
  'useId',
  'useTransition',
  'useDeferredValue',
  'useSyncExternalStore',
  'useInsertionEffect',
  // React 19+
  'useOptimistic',
  'use',
]);
```

**Step 4: Run tests**

```bash
cd packages/babel-plugin && npx jest
```
Expected: all pass.

**Step 5: Commit**

```bash
git add packages/babel-plugin/src/index.js packages/babel-plugin/src/__tests__/index.test.js
git commit -m "fix: add React 18/19 hooks to HOOK_NAMES (useId, useTransition, useDeferredValue, etc.)"
```

---

### Task 19: B-P3 — Track custom `use*` hooks to prevent index drift

**Files:**
- Modify: `packages/babel-plugin/src/index.js`
- Modify: `packages/babel-plugin/src/__tests__/index.test.js`

Custom hooks (`useMyHook`, `useFoo`) are silently skipped, causing all subsequent hooks to be tracked at wrong indices.

**Step 1: Write a failing test**

```javascript
it('tracks custom hooks to prevent index drift', () => {
  const code = `
    function MyComponent() {
      useMyCustomHook();
      const [count, setCount] = useState(0);
      return <div>{count}</div>;
    }
  `;
  const result = transform(code);
  // useMyCustomHook at index 0, useState at index 1
  const registerCalls = result.match(/registerHook\([^)]+\)/g);
  expect(registerCalls).toHaveLength(2);
  expect(registerCalls[0]).toContain('"useMyCustomHook"');
  expect(registerCalls[0]).toContain(', 0,');
  expect(registerCalls[1]).toContain('"useState"');
  expect(registerCalls[1]).toContain(', 1,');
});
```

**Step 2: Run to verify it fails**

```bash
cd packages/babel-plugin && npx jest --testNamePattern="tracks custom hooks"
```
Expected: FAIL.

**Step 3: Replace the `isHookCall` check**

The Rules of Hooks convention: any identifier starting with `use` followed by an uppercase letter is a hook. Replace the `HOOK_NAMES.has(callee.name)` check in `isHookCall`:

```javascript
function isHookCall(node) {
  if (!t.isCallExpression(node)) return false;

  const { callee } = node;

  // Direct call: useState(), useMyHook() — any use* identifier
  if (t.isIdentifier(callee) && isHookName(callee.name)) {
    return true;
  }

  // Member expression: React.useState()
  if (t.isMemberExpression(callee)) {
    const { object, property } = callee;
    if (t.isIdentifier(object) && object.name === 'React' &&
        t.isIdentifier(property) && isHookName(property.name)) {
      return true;
    }
  }

  return false;
}

/**
 * Check if a name follows the Rules of Hooks convention.
 * A hook name starts with 'use' followed by an uppercase letter.
 */
function isHookName(name) {
  return /^use[A-Z]/.test(name) || name === 'use'; // 'use' is a React 19 hook
}
```

Also update `extractVariableName` to use the hook name (not just from `HOOK_NAMES`) when extracting the tracked name:
```javascript
// In CallExpression visitor, get hookName from callee:
const hookName = t.isIdentifier(node.callee)
  ? node.callee.name
  : node.callee.property?.name;
```

**Step 4: Run all tests**

```bash
cd packages/babel-plugin && npx jest
```
Expected: all pass.

**Step 5: Commit**

```bash
git add packages/babel-plugin/src/index.js packages/babel-plugin/src/__tests__/index.test.js
git commit -m "fix: track all use* hooks (not just built-ins) to prevent index drift with custom hooks"
```

---

### Task 20: B-P1 — Convert babel plugin to TypeScript

**Files:**
- Create: `packages/babel-plugin/src/index.ts`
- Create: `packages/babel-plugin/tsconfig.json`
- Modify: `packages/babel-plugin/package.json`
- Modify: `packages/babel-plugin/jest.config.js`
- Delete: `packages/babel-plugin/src/index.js`

**Step 1: Add TypeScript and Babel type definitions**

```bash
cd packages/babel-plugin && npm install --save-dev typescript @babel/core @types/babel__core @babel/plugin-transform-typescript ts-jest
```

**Step 2: Create `packages/babel-plugin/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2019",
    "module": "commonjs",
    "lib": ["ES2019"],
    "strict": true,
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src"],
  "exclude": ["src/__tests__"]
}
```

**Step 3: Create `packages/babel-plugin/src/index.ts`**

Rename `index.js` → `index.ts` and add types:

```typescript
import type { NodePath, PluginObj, PluginPass } from '@babel/core';
import * as t from '@babel/types';

const HOOK_NAMES = new Set<string>([
  // React 16+
  'useState', 'useEffect', 'useLayoutEffect', 'useMemo', 'useCallback',
  'useRef', 'useContext', 'useReducer', 'useImperativeHandle', 'useDebugValue',
  // React 18+
  'useId', 'useTransition', 'useDeferredValue', 'useSyncExternalStore', 'useInsertionEffect',
  // React 19+
  'useOptimistic', 'use',
]);

interface PluginState extends PluginPass {
  // (state is managed via file.set/get)
}

export default function reactRenderInsightsPlugin(): PluginObj<PluginState> {
  return {
    name: 'react-render-insights',

    pre(file) {
      file.set('hookIndex', 0);
      file.set('currentComponentName', null);
    },

    visitor: {
      // ... (same visitor content as the .js file, with proper types added)
    },
  };
}
```

Then migrate the full body of the `.js` visitor into this file with type annotations.

**Step 4: Update `jest.config.js` to use ts-jest**

```javascript
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
};
```

**Step 5: Update `package.json` main entry and build script**

```json
{
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "test": "jest"
  }
}
```

**Step 6: Delete `index.js`**

```bash
rm packages/babel-plugin/src/index.js
```

**Step 7: Run tests**

```bash
cd packages/babel-plugin && npx jest
```
Expected: all pass.

**Step 8: Commit**

```bash
git add packages/babel-plugin/
git commit -m "refactor: convert babel plugin from JavaScript to TypeScript"
```

---

## Phase 5 — Repository & Website

### Task 21: W3 — Add build output to `.gitignore`

**Files:**
- Modify: `.gitignore` (root)

**Step 1: Add the entry**

Add to the root `.gitignore`:
```
# Website build output
apps/website/build/
```

**Step 2: Remove committed build files**

```bash
git rm -r --cached apps/website/build/
```

**Step 3: Commit**

```bash
git add .gitignore
git commit -m "chore: gitignore apps/website/build/ and remove committed build artifacts"
```

---

### Task 22: W1 — Consolidate `Demo.tsx` and `DemoShowcase.tsx`

**Files:**
- Modify: `apps/website/src/components/sections/Demo.tsx`
- Delete: `apps/website/src/components/sections/DemoShowcase.tsx`
- Modify: any file that imports `DemoShowcase`

**Step 1: Read both files to identify overlap**

```bash
cat apps/website/src/components/sections/Demo.tsx
cat apps/website/src/components/sections/DemoShowcase.tsx
```

**Step 2: Find callers of `DemoShowcase`**

```bash
grep -rn "DemoShowcase" apps/website/src/
```

**Step 3: Merge unique content from `DemoShowcase` into `Demo`**

Move any content from `DemoShowcase.tsx` that doesn't exist in `Demo.tsx` into `Demo.tsx`. Update any imports of `DemoShowcase` to point to `Demo`.

**Step 4: Delete `DemoShowcase.tsx`**

```bash
rm apps/website/src/components/sections/DemoShowcase.tsx
```

**Step 5: Build the website to confirm no broken imports**

```bash
cd apps/website && npm run build
```

**Step 6: Commit**

```bash
git add apps/website/src/
git rm apps/website/src/components/sections/DemoShowcase.tsx
git commit -m "refactor: consolidate DemoShowcase into Demo component"
```

---

## Completion Checklist

After all tasks are done, run the full test suite one final time:

```bash
cd packages/core && npx vitest run --coverage
cd packages/babel-plugin && npx jest
npx tsc --noEmit
```

All should pass with no TypeScript errors.

Then do a final dead-code scan:
```bash
# Check for any remaining uses of deleted functions
grep -rn "didFiberUpdate\|traverseFiberTree\|registerHookName\|detectChangesFromSnapshot\|getChangedPropsFromValues\|removeWithListeners\|COMPONENT_ITEM_HEIGHT\|renderCount" packages/core/src/ --include="*.ts"
```
Expected: 0 results (or only legitimate uses of `renderCount` in `getStats()` return).
