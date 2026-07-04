# Architecture Deep Dive

This document explains how React Render Insights works under the hood. It's intended for developers curious about the internals of React debugging tools.

## Table of Contents

1. [Overview](#overview)
2. [React Fiber Internals](#react-fiber-internals)
3. [The Babel Plugin](#the-babel-plugin)
4. [Why Babel?](#why-babel)
5. [Runtime Flow](#runtime-flow)
6. [Context Detection](#context-detection)
7. [Known Limitations & Future Work](#known-limitations--future-work)

---

## Overview

React Render Insights is a visual debugging tool that shows you **why** React components re-render. It consists of two packages:

```
┌─────────────────────────────────────────────────────────────────┐
│                        Your React App                           │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│              react-render-insights/babel-plugin                │
│                                                                 │
│  Build Time: Analyzes AST, extracts hook variable names,        │
│              injects registration calls                         │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                react-render-insights (runtime)                      │
│                                                                 │
│  Runtime: Hooks into React DevTools, tracks renders,            │
│           detects changes, renders UI overlay                   │
└─────────────────────────────────────────────────────────────────┘
```

**Key insight**: The library works by intercepting React's internal commit phase through the same hook that React DevTools uses.

---

## React Fiber Internals

To understand how this library works, you need to understand a bit about React's internal architecture.

### The Fiber Tree

React represents your component tree internally as a tree of "Fiber" nodes. Each Fiber contains:

```typescript
interface Fiber {
  tag: number;           // Type of fiber (FunctionComponent, ClassComponent, etc.)
  type: any;             // The component function/class itself
  memoizedState: any;    // For function components: linked list of hooks
  memoizedProps: any;    // Current props
  alternate: Fiber;      // The "other" fiber (for double-buffering)
  child: Fiber;          // First child
  sibling: Fiber;        // Next sibling
  return: Fiber;         // Parent
  dependencies?: {       // Context consumers
    firstContext: ContextDependency;
  };
}
```

### Double-Buffering (Current vs Work-in-Progress)

React maintains **two fiber trees** at all times:

```
┌──────────────────┐     alternate     ┌──────────────────┐
│  Current Tree    │◄────────────────►│  Work-in-Progress │
│  (on screen)     │                   │  (being built)    │
└──────────────────┘                   └──────────────────┘
```

When React renders:
1. It builds a new "work-in-progress" tree
2. The `fiber.alternate` points to the corresponding node in the other tree
3. After commit, the trees swap roles

This is crucial for change detection - we compare `fiber` with `fiber.alternate` to see what changed.

### The DevTools Global Hook

React exposes a global hook for debugging tools:

```typescript
window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
  onCommitFiberRoot: (rendererID, root) => {
    // Called after React commits changes to the DOM
  },
  onCommitFiberUnmount: (rendererID, fiber) => {
    // Called when a component unmounts
  }
}
```

Our library intercepts `onCommitFiberRoot` to track every render. See `packages/core/src/instrument.ts:31-98`.

### How Hooks Are Stored

For function components, hooks are stored as a **linked list** in `fiber.memoizedState`:

```
fiber.memoizedState
       │
       ▼
┌──────────────┐    next    ┌──────────────┐    next    ┌──────────────┐
│  Hook 0      │──────────►│  Hook 1      │──────────►│  Hook 2      │
│  useState    │           │  useEffect   │           │  useMemo     │
│  value: 42   │           │  effect: fn  │           │  value: ...  │
└──────────────┘           └──────────────┘           └──────────────┘
```

Each hook object has:
- `memoizedState`: The hook's value (varies by hook type)
- `queue`: For `useState`/`useReducer`, contains dispatch function
- `next`: Pointer to next hook

See `packages/core/src/hook-tracker.ts:28-95` for extraction logic.

---

## The Babel Plugin

### The Core Problem

JavaScript has no runtime access to variable names. When you write:

```javascript
const [count, setCount] = useState(0);
```

At runtime, JavaScript only sees:

```javascript
useState(0)  // Returns [0, dispatch]
// The names "count" and "setCount" are GONE
```

This is why without build-time analysis, the library can only show "Hook 0", "Hook 1", etc.

### The Solution: Build-Time AST Analysis

The Babel plugin analyzes your source code at build time and extracts:

1. **Hook variable names** from destructuring patterns
2. **Component definitions** with source locations
3. **JSX prop usage** with source locations

### How It Works

#### Step 1: Detect React Components

A function is considered a React component if:
- It returns JSX
- Its name starts with a capital letter

```javascript
// packages/core/src/babel-plugin/index.ts
function isReactComponent(path) {
  // Must return JSX
  let returnsJSX = false;
  path.traverse({
    ReturnStatement(returnPath) {
      const argument = returnPath.node.argument;
      if (t.isJSXElement(argument) || t.isJSXFragment(argument)) {
        returnsJSX = true;
      }
    }
  });

  if (!returnsJSX) return false;

  // Name must start with capital letter
  const name = node.id?.name;
  return name && /^[A-Z]/.test(name);
}
```

#### Step 2: Track Hook Calls

When a hook call is detected, the plugin extracts the variable name:

```javascript
// packages/core/src/babel-plugin/index.ts
function extractVariableName(path) {
  const parent = path.parentPath;

  if (parent.isVariableDeclarator()) {
    const id = parent.node.id;

    // Array destructuring: const [count, setCount] = useState(0)
    if (t.isArrayPattern(id) && id.elements.length > 0) {
      return id.elements[0].name;  // Returns "count"
    }

    // Simple assignment: const ref = useRef(null)
    if (t.isIdentifier(id)) {
      return id.name;  // Returns "ref"
    }

    // Object destructuring: const { value } = useContext(...)
    if (t.isObjectPattern(id)) {
      return id.properties[0].value.name;  // Returns "value"
    }
  }

  return null;  // useEffect() with no assignment
}
```

#### Step 3: Inject Registration Calls

After extracting the name, the plugin injects a registration call:

**Input:**
```javascript
function Counter() {
  const [count, setCount] = useState(0);
  return <div>{count}</div>;
}
```

**Output (after Babel):**
```javascript
window.__REACT_RENDER_INSIGHTS__?.registerComponent?.("Counter", "src/Counter.tsx", 1);

function Counter() {
  const [count, setCount] = useState(0);
  window.__REACT_RENDER_INSIGHTS__?.registerHook?.("count", "useState", 0, "Counter", "src/Counter.tsx", 2);
  return <div>{count}</div>;
}
```

#### Hook Index Tracking

The plugin maintains a stack of component frames, each with its own hook counter:

```typescript
// packages/core/src/babel-plugin/index.ts
interface ComponentFrame {
  name: string;
  hookIndex: number;
}

// Entering a component pushes { name, hookIndex: 0 };
// each hook call registers against the innermost frame and increments it;
// leaving the component pops the frame.
```

A stack (rather than a single "current component" variable) is what keeps attribution correct for nested components and stops module-level custom hooks from inheriting the previous component's name. This is critical — React identifies hooks by their call order, so our indices must match exactly.

### Data Structures

The registration calls populate these Maps at runtime:

```typescript
window.__REACT_RENDER_INSIGHTS__ = {
  // Hook names: Map<"fileName:ComponentName", Map<hookIndex, hookData>>
  componentHookNames: Map<string, Map<number, {
    name: string | null;  // null for useEffect()
    fileName: string;
    lineNumber: number;
  }>>,

  // Component sources: Map<"ComponentName", {fileName, lineNumber}>
  componentSources: Map<string, { fileName: string; lineNumber: number }>,

  // Prop sources: Map<"ComponentName", Map<"propName", {fileName, lineNumber}>>
  componentPropSources: Map<string, Map<string, { fileName: string; lineNumber: number }>>
}
```

---

## Why Babel?

### The Fundamental Constraint

Variable names are **compile-time constructs**. At runtime, they don't exist. No amount of runtime tricks can recover them.

```javascript
// This is impossible at runtime:
const [count, setCount] = useState(0);
// ^^^^^  ^^^^^^^^ These identifiers exist only in source code
```

### Comparison of Approaches

| Approach | Works? | Why/Why Not |
|----------|--------|-------------|
| **Babel** | Yes | Mature ecosystem, JS plugins, full AST access |
| **SWC** | Future | Requires Rust, experimental plugin API |
| **TypeScript Transformer** | Partial | No tsconfig.json support, complex setup |
| **esbuild** | No | Intentionally no AST access (performance) |
| **Proxy/Monkey-patch** | No | Variable names don't exist at runtime |

### Why Not SWC?

SWC is 20-70x faster than Babel, but:

1. **Plugins must be written in Rust** - significant barrier for JS developers
2. **Plugin API is experimental** - no semver guarantees, breaking changes expected
3. **Smaller ecosystem** - fewer examples and community support

When SWC's plugin API stabilizes (likely 2025+), migrating would provide significant build-time improvements.

### Why Not Runtime Approaches?

Some have suggested:
- **Proxy-based interception**: Proxies can't see variable names
- **Monkey-patching React hooks**: Still can't access variable names
- **React's `useDebugValue`**: Only works inside custom hooks, not built-in hooks

The fundamental issue is that JavaScript doesn't preserve variable names at runtime. Period.

---

## Runtime Flow

Here's how everything connects at runtime:

```
┌─────────────────────────────────────────────────────────────────┐
│  1. Module Load                                                 │
│     Babel-injected registration calls execute:                  │
│     registerComponent("Counter", "Counter.tsx", 1)              │
│     registerHook("count", "useState", 0, "Counter", ...)        │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  2. Library Initialization (init())                             │
│     - Set up window.__REACT_DEVTOOLS_GLOBAL_HOOK__              │
│     - Wrap onCommitFiberRoot                                    │
│     - Create RenderTracker instance                             │
│     - Create UI elements (toolbar, overlay)                     │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  3. React Commit                                                │
│     React calls onCommitFiberRoot(rendererID, root)             │
│     Our wrapper intercepts this                                 │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  4. Fiber Tree Traversal                                        │
│     traverseFiberTree(root.current, callback)                   │
│     For each component fiber:                                   │
│       - Check if isComponent(fiber)                             │
│       - Call trackRender(fiber)                                 │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  5. Hook Extraction                                             │
│     extractHooks(fiber):                                        │
│       - Walk fiber.memoizedState linked list                    │
│       - Infer hook type from structure                          │
│       - Look up name from componentHookNames registry           │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  6. Change Detection                                            │
│     Compare fiber with fiber.alternate:                         │
│       - Props: fiber.memoizedProps !== alternate.memoizedProps  │
│       - Hooks: compareHooks(prevHooks, nextHooks)               │
│       - Context: compareValues(prevContext, nextContext)        │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  7. UI Update                                                   │
│     - Highlight component DOM node with colored overlay         │
│     - Update inspector panel with change details                │
│     - Show hook names, values, what changed                     │
└─────────────────────────────────────────────────────────────────┘
```

### Key Files

- `packages/core/src/instrument.ts` - DevTools hook setup
- `packages/core/src/fiber-utils.ts` - Tree traversal, component detection
- `packages/core/src/hook-tracker.ts` - Hook extraction, type inference
- `packages/core/src/render-tracker.ts` - Change detection, snapshot comparison

---

## Context Detection

### Why Context Is Hard

React 18 introduced "lazy context propagation" (PR #20890). Context values aren't eagerly propagated to all consumers - React only updates components that actually read the context.

This means context dependencies can be stored on **either** the current fiber or its alternate, depending on when the component last read the context.

### The Solution

We check both fibers for dependencies:

```typescript
// Inspired by bippy's traverseContexts approach
// https://github.com/aidenybai/bippy
const deps = fiber.dependencies || fiber.alternate?.dependencies;
```

Additionally, React 18+ stores the memoized context value directly on the dependency:

```typescript
interface ContextDependency {
  context: {
    displayName?: string;
    _currentValue: unknown;  // Fallback
  };
  memoizedValue?: unknown;   // React 18+ stores value here
  next: ContextDependency | null;
}
```

See `packages/core/src/hook-tracker.ts:361-413` for the implementation.

### Industry Challenge

Context tracking is notoriously difficult. The popular library [why-did-you-render](https://github.com/welldone-software/why-did-you-render) has had an open issue about context tracking being "completely untrackable" since 2020 (Issue #107).

---

## Internal/Library Filtering

When debugging React applications, you often encounter internal hooks and contexts from libraries (React Router, Framer Motion, Redux, etc.) that clutter the inspector view. The library provides filtering to focus on your application code.

### Hooks Filtering: Source-Based Detection

The Babel plugin tracks source file locations for each hook call. Library hooks (from `node_modules`) don't get processed by the plugin, so they lack this metadata:

- **User hooks**: Have `fileName` and `lineNumber` from the Babel plugin
- **Library hooks**: No source info (internal)

Detection is straightforward:

```typescript
const isInternal = !hook.fileName;
```

See `packages/core/src/ui/inspector/renderers/ComponentDetailsRenderer.ts:348-353` for implementation.

### Context Filtering: Heuristic-Based Detection

Unlike hooks, contexts don't have source file metadata from the Babel plugin. We use heuristics to detect library contexts.

#### Detection Strategy

**PRIMARY: Value Structure (Most Reliable)**

Library contexts often contain React internals in their values:

```typescript
if (formattedValue.includes('__reactFiber') ||
    formattedValue.includes('__react') ||
    formattedValue.includes('[Circular]') ||
    formattedValue.includes('stateNode') ||
    formattedValue.includes('_currentValue') ||
    formattedValue.includes('$$typeof')) {
  return true;  // Library context
}
```

User code rarely contains these patterns - they're React internal properties that libraries expose accidentally.

**SECONDARY: Exact Library Names**

Known library context names with distinctive patterns:

- **Framer Motion**: `MotionContext`, `PresenceContext`, `LazyContext`
- **React Router**: `__RouterContext`, `LocationContext`, `NavigationContext`
- **Redux**: `ReactReduxContext`, `StoreContext`

#### Why We Avoid Generic Patterns

We intentionally don't match patterns like `/Theme/i` or `/Provider/i` because they would match user code:

- User's `ThemeContext` ≠ styled-components' internal theme
- User's `AppProvider` ≠ library provider
- User's `AppStore` ≠ Redux store

**False positives (hiding user contexts) are worse than false negatives.**

#### Trade-offs

Some library contexts with clean values and generic names may pass through. This is acceptable - users can:
1. Manually collapse large values with the `<details>` toggle
2. Enable "Show library contexts" to see everything

See `packages/core/src/ui/template-engine.ts:288-313` for the `isLibraryContext()` implementation.

### UI Behavior

- **Default**: Hide internal hooks and library contexts
- **Toggle**: "Show library hooks" / "Show library contexts" checkboxes
- **Visual indicators**:
  - "Library" badge on internal items
  - Muted opacity (0.75) for visual de-emphasis
  - Gray left border instead of accent color

---

## Known Limitations & Future Work

### Current Limitations

#### 1. Vite + Fast Refresh Workaround

Vite's Fast Refresh (via esbuild) skips Babel by default. You need to add `vite-plugin-babel` to force Babel processing:

```javascript
// vite.config.js
import babel from 'vite-plugin-babel';

export default {
  plugins: [
    babel({
      babelConfig: {
        plugins: ['react-render-insights/babel-plugin']
      }
    })
  ]
}
```

#### 2. Custom Hooks

Any `use*` call inside a component is tracked by name at its position — built-in or custom. What can't be recovered statically are the hooks *inside* a custom hook's body: at compile time there is no way to know which component will call it, and at runtime its inner hooks occupy that caller's index space.

```javascript
function useCustomHook() {
  const [count, setCount] = useState(0);  // Not individually attributable
  const [name, setName] = useState('');   // (caller unknown at compile time)
  return { count, name };
}

function MyComponent() {
  const totals = useCustomHook();  // Tracked: "totals" (useCustomHook)
  // Its two internal useState slots show without recovered names
}
```

#### 3. Production Builds

In production:
- React strips `_debugSource` information
- Component names may be minified
- The library should be disabled in production anyway

#### 4. Server Components

React Server Components don't have fibers on the client - they're serialized and hydrated differently. The library can only track client components.

#### 5. Strict Mode

React's Strict Mode intentionally double-renders components in development. This may show duplicate entries in the inspector.

### Future Improvements

1. **unplugin support** - Universal plugin system for Vite, Webpack, Rollup, Rspack from a single codebase

2. **SWC plugin** - When the API stabilizes, a Rust-based SWC plugin would provide 20-70x faster build times

3. **Performance metrics** - Track actual render duration using React's Profiler API

4. **Time-travel debugging** - Store render history and allow stepping through past renders

5. **Custom hook introspection** - Deeper analysis of custom hook internals (requires more complex AST analysis)

---

## References

- [React Fiber Architecture](https://github.com/acdlite/react-fiber-architecture)
- [React DevTools Internals](https://github.com/facebook/react/tree/main/packages/react-devtools-shared)
- [bippy](https://github.com/aidenybai/bippy) - Context traversal patterns
- [react-scan](https://github.com/aidenybai/react-scan) - Render tracking inspiration
- [why-did-you-render](https://github.com/welldone-software/why-did-you-render) - Prior art
