# React Render Insights

[![CI](https://github.com/apperside/react-render-insights/actions/workflows/ci.yml/badge.svg)](https://github.com/apperside/react-render-insights/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**React Render Insights tells you the *name* of the hook variable that triggered a re-render.**

Not `Hook 0`. Not `useState`. The actual variable: **`count` changed from `0` to `1`**, **`onClick` got a new reference (try `useCallback`)**, **`theme` context updated**. Components flash when they render, color-coded by *why* — and every finding links straight to the line of source in your IDE.

![The inspector showing real hook variable names — isExpanded (useState) with its current value and source line, handleToggleExpand (useCallback) — plus the props that changed and the re-render reason](docs/assets/inspector.png)

React's internals store hooks as an anonymous ordered list, which is why every debugging tool shows `Hook 0, Hook 1, Hook 2`. This library recovers the names at build time — a small Babel plugin registers each hook's variable name while it still exists — and a runtime matches them back to React's fiber tree while you interact with your app. If the build step is missing, everything still works; you just lose the names. [How it works →](./ARCHITECTURE.md)

## Quick start

```bash
npm install react-render-insights
```

**1. Add the Babel plugin** (this is what recovers your variable names):

```js
// vite.config.js
import react from '@vitejs/plugin-react';

export default {
  plugins: [
    react({
      babel: {
        plugins: ['react-render-insights/babel-plugin'],
      },
    }),
  ],
};
```

**2. Initialize once in your app entry:**

```ts
import { init } from 'react-render-insights';

init(); // styles are injected automatically; auto-disables in production
```

Or, as a component (ideal for the Next.js App Router):

```tsx
'use client';
import { Insights } from 'react-render-insights/react';

<Insights />  // mounts on effect, cleans up on unmount
```

That's it. Interact with your app: components flash as they render, the toolbar counts render cycles, and the inspector shows exactly which variable changed — with its old and new value and a link to the source line.

## What you get

- **Hook variable names** — `cartItems`, `isLoading`, `handleSubmit`; never `Hook 0`. Works for every `use*` hook, built-in or custom.
- **Visual render highlights** — components flash color-coded by cause: hook change, prop change, class state, or parent re-render.
- **Re-render reasons** — including *parent-only* re-renders and *unstable references* (a prop that changed identity but not value), each flagged as a `React.memo` / `useCallback` candidate.
- **Inspector panel** — per-component props, hooks, and context values with old → new diffs, plus a render-cycle timeline.
- **Click-to-source** — jump from any component or hook to the exact file and line in VS Code, Cursor, WebStorm, and others.
- **Element picker** — hover any DOM node to find the component that owns it.
- **AI-ready export** — one click copies a structured JSON analysis of wasted renders, prompt-ready for your favorite assistant.
- **Production-safe** — `init()` is a no-op when `NODE_ENV === 'production'`, and the Babel plugin's injected calls are inert without the runtime.

## Options

```ts
init({
  enabled: true,          // master switch
  showToolbar: true,      // draggable toolbar + inspector UI
  highlightRenders: true, // flash components when they render
  logToConsole: false,    // also log tracked renders to the console
  logLevel: 'warn',       // 'error' | 'warn' | 'info' | 'debug' | 'silent'
  maxCacheSize: 1000,     // LRU cap for per-component tracking state
  styles: 'auto',         // 'auto' injects the stylesheet; 'external' → you import it
  onRender: (info) => {}, // programmatic access to every tracked render
});
```

`init()` returns an instance with `getStats()` and `destroy()` — call `destroy()` to remove the UI, listeners, and instrumentation (the `<Insights />` component does this for you on unmount).

With `styles: 'external'`:

```ts
import 'react-render-insights/styles.css';
```

## Framework setup

### Vite

Shown in the quick start above — works out of the box.

### Next.js

**Pages Router:** add a `.babelrc`. Note that any `.babelrc` switches Next.js off SWC and onto Babel, which slows builds noticeably — keep it out of production builds.

```json
{
  "presets": ["next/babel"],
  "plugins": ["react-render-insights/babel-plugin"]
}
```

**App Router:** render `<Insights />` from any client component (see quick start). With Turbopack the Babel plugin can't run, so hook *names* aren't recovered — highlights, re-render reasons, props/context diffs, and the picker all still work. An SWC plugin is on the roadmap.

### Webpack

```js
module.exports = {
  module: {
    rules: [
      {
        test: /\.(js|jsx|ts|tsx)$/,
        use: {
          loader: 'babel-loader',
          options: {
            plugins: ['react-render-insights/babel-plugin'],
          },
        },
      },
    ],
  },
};
```

### Create React App

CRA is deprecated; if you're still on it, [CRACO](https://craco.js.org) can inject the Babel plugin. Consider migrating to Vite.

### Plain Babel

```json
{
  "plugins": ["react-render-insights/babel-plugin"]
}
```

## How it compares

|                                       | React Render Insights | why-did-you-render | React DevTools Profiler |
| ------------------------------------- | :---: | :---: | :---: |
| Hook **variable names**               | ✅ | ❌ (`hook #1`) | ❌ (`State`, `Memo`) |
| Visual flash, color-coded by cause    | ✅ | ❌ | coarse |
| Unstable-reference / memo hints       | ✅ | ✅ | ❌ |
| Click-to-source from the page         | ✅ | ❌ | ⚠️ when source maps cooperate |
| Setup                                 | package + Babel plugin | package + monkey-patch | browser extension |
| Works without touching React itself   | ✅ | ❌ (patches React) | ✅ |

If you've wired up `why-did-you-render` and been told *"your useState value at index 2 changed"* — the missing piece, the variable's name, is this library's whole reason to exist.

## FAQ

**Does it work with React 19?** Yes — peer range is `^18 || ^19`, and hook detection follows the Rules-of-Hooks naming convention (`use` + capital), so new built-ins and custom hooks are tracked without allowlists.

**What about custom hooks?** A component's call to `useCartTotals()` is tracked by name at its position. Hooks *inside* the custom hook belong to whichever component called it — a static compile step can't know that, so their inner slots aren't individually named.

**Is it safe to ship?** `init()` disables itself in production builds, and injected registration calls are optional-chained no-ops without the runtime. As with any dev tool, keeping the Babel plugin out of production configs also keeps your bundle free of registration calls.

**Why Babel and not SWC?** Recovering variable names needs an AST pass wherever your JSX is compiled. Babel covers Vite, webpack, and Next's Babel mode today; an SWC plugin (Turbopack support) is the top roadmap item. [The full reasoning →](./ARCHITECTURE.md#why-babel)

**Something rendered and nothing flashed?** Components that bail out (memo hits) don't flash by design — toggle "bailed out" in the inspector to see them.

## Development

```bash
git clone https://github.com/apperside/react-render-insights.git
cd react-render-insights
npm install        # builds the package via the prepare script
npm run dev        # demo app on http://localhost:5173
npm test           # vitest suite (runtime + babel plugin + integration)
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the development guide and [ARCHITECTURE.md](./ARCHITECTURE.md) for a deep dive into fiber traversal, the Babel plugin, and context detection.

## License

[MIT](./LICENSE) © Simone Gaspari
