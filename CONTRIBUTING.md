# Contributing to React Render Insights

Thank you for your interest in contributing to React Render Insights! This document provides guidelines and setup instructions for developers.

## Quick Setup

### First Time Setup

```bash
# Clone the repository
git clone https://github.com/apperside/react-render-insights.git
cd react-render-insights

# Install dependencies (automatically builds packages)
npm install

# Start development server
npm run dev
```

The `npm install` command automatically runs `npm run build` via the `prepare` script, ensuring all packages are built and ready to use.

---

## Project Structure

This is a **monorepo** using npm workspaces:

```
react-render-insights/
├── packages/
│   └── core/                  # The react-render-insights package
│       ├── src/               # Runtime source
│       │   ├── babel-plugin/  # Babel plugin (ships as the /babel-plugin subpath)
│       │   ├── react.tsx      # <Insights /> component (/react subpath)
│       │   └── ui/            # Toolbar, overlay, inspector, picker
│       ├── dist/              # Built output (generated)
│       └── package.json
├── examples/
│   └── basic/                 # Demo application
├── apps/
│   └── website/               # Marketing/demo site
└── package.json               # Root workspace config
```

---

## Development Commands

### Building

```bash
# Build the package
npm run build

# Watch mode (auto-rebuild on changes)
cd packages/core && npm run dev
```

### Testing

```bash
# Run all tests
npm test

# Run tests for specific package
npm run test -w packages/core

# Watch mode
cd packages/core && npm run test:watch

# Coverage report
cd packages/core && npm run test:coverage
```

### Development Server

```bash
# Start the demo app (from root)
npm run dev

# Or from examples/basic directory
cd examples/basic && npm run dev
```

Opens at: http://localhost:5173

### Cleaning

```bash
# Clean all build artifacts and dependencies
npm run clean

# After cleaning, re-setup
npm install
```

---

## Common Issues & Solutions

### Issue: "Failed to resolve entry for package react-render-insights"

**Cause:** The packages haven't been built yet.

**Solution:**
```bash
npm run build
```

The `prepare` script should handle this automatically, but if you manually deleted `dist/` folders or ran `npm clean`, you'll need to rebuild.

---

### Issue: "Hook 0, Hook 1, Hook 2" instead of real hook names

**Cause:** The Babel plugin isn't running during development.

**Current Status:** This is a known limitation with Vite + Fast Refresh. We configure Babel via `@vitejs/plugin-react`'s `babel.plugins` option.

**Verification:**
1. Check `examples/basic/vite.config.ts` passes the plugin via `@vitejs/plugin-react`'s `babel.plugins`
2. Rebuild the core package: `npm run build -w packages/core`
3. Restart dev server

---

### Issue: Changes not appearing in dev server

**Solution:**
1. Rebuild the core package: `npm run build -w packages/core`
2. Vite HMR may not pick up changes in workspace packages
3. Hard refresh the browser (Cmd+Shift+R or Ctrl+Shift+R)

---

## Making Changes

### Workflow

1. **Make changes** to source files in `packages/core/src/`
2. **Build** the package: `npm run build`
3. **Test** in the demo app: `npm run dev`
4. **Commit** your changes with a clear message

### Code Quality

- Professional logger system (no raw `console.log` — enforced by eslint)
- LRU cache for memory leak prevention
- Comprehensive error handling
- Type guards and runtime validation

Please maintain these standards in new code.

### Testing

Before submitting a PR:

```bash
# Run tests
npm test

# Build all packages
npm run build

# Verify demo app works
npm run dev
```

---

## Architecture Overview

### Runtime (`react-render-insights`)

**Purpose:** Runtime library that tracks React component renders and provides UI.

**Key Files:**
- `src/index.ts` - Main entry point, initialization
- `src/render-tracker.ts` - Tracks renders, detects changes (LRU cache)
- `src/fiber-utils.ts` - React Fiber utilities
- `src/hook-tracker.ts` - Hook extraction and comparison
- `src/ui/` - Toolbar and inspector UI components
- `src/utils/` - Logger, LRU cache, comparison, type guards
- `src/constants/` - React Fiber constants (26 FiberTag types)
- `src/errors/` - Custom error classes

### Babel Plugin (`react-render-insights/babel-plugin`)

**Purpose:** Transforms code at build time to inject hook name mappings.

**How It Works:**
1. Detects React components (functions returning JSX)
2. Finds hook calls (useState, useEffect, etc.)
3. Extracts variable names from destructuring: `[count, setCount] = useState(0)`
4. Injects tracking calls: `globalThis[Symbol.for('react-render-insights')]?.registerHook?.("count", "useState", 0, ...)`

**Key File:**
- `src/babel-plugin/index.ts` - Babel visitor that transforms the AST

---

## Visual Highlight System

The library uses color-coded highlights to show why components rendered:

| Color | Meaning | Hex Code |
|-------|---------|----------|
| Red | Hook changed | `#FF6B6B` |
| Teal | Props changed | `#4ECDC4` |
| Yellow | State changed | `#FFE66D` |
| Green | Parent update | `#95E1D3` |

See `packages/core/src/ui/overlay.ts` for implementation details.

---

## Useful Resources

- **Main Documentation:** `README.md`

---

## Reporting Issues

When reporting issues, please include:

1. **Environment:**
   - OS (Windows/Mac/Linux)
   - Node version: `node --version`
   - npm version: `npm --version`

2. **Steps to reproduce:**
   - Exact commands you ran
   - Expected vs actual behavior
   - Screenshots if relevant

3. **Relevant code:**
   - Component code (if hook names issue)
   - Error messages (full stack trace)

---

## Tips for Contributors

1. **Use the logger:** Don't add `console.log` - use the `logger` from `utils/logger.ts`
2. **Add JSDoc comments:** Document public APIs with JSDoc
3. **Handle errors gracefully:** Never crash the user's app
4. **Memory safety:** Use LRU cache for unbounded data structures
5. **Test thoroughly:** Run tests and verify in the demo app

---

## License

MIT License - see LICENSE file for details.

---

## Thank You

Your contributions help make React debugging better for everyone! If you have questions, feel free to open an issue or start a discussion.
