# React Render Insights 🔍

A powerful React debugging library that shows **exact hook names** and provides visual insights into component renders.

## ✨ Features

- 🎯 **Hook Name Preservation** - See actual variable names, not just "Hook 0", "Hook 1"
- 👁️ **Visual Render Highlights** - Components flash when they render, color-coded by reason
- 🔬 **Hook Inspector** - Detailed view of all hooks with their current values
- 📍 **Source Location** - Jump directly to component source in your IDE
- ⚡ **Minimal Performance Impact** - Automatic production mode detection
- 🎨 **Clean UX** - Draggable toolbar, intuitive inspector panel

## 🚀 Quick Start

### Installation

```bash
npm install @react-render-insights/core @react-render-insights/babel-plugin
```

### Setup

1. **Configure Babel** (in `.babelrc` or `babel.config.js`):
```javascript
{
  "plugins": ["@react-render-insights/babel-plugin"]
}
```

2. **Initialize in your app**:
```javascript
import { init } from '@react-render-insights/core';
import '@react-render-insights/core/dist/styles.css';

// Basic initialization
init();

// With options
init({
  enabled: process.env.NODE_ENV === 'development',
  logLevel: 'warn',           // 'error' | 'warn' | 'info' | 'debug' | 'silent'
  maxCacheSize: 1000,         // Prevent memory leaks
  showToolbar: true,
  highlightRenders: true,
  logToConsole: false
});
```

## 🔧 Build Tool Integration

### Vite

```js
// vite.config.js
import react from '@vitejs/plugin-react'

export default {
  plugins: [
    react({
      babel: {
        plugins: ['@react-render-insights/babel-plugin']
      }
    })
  ]
}
```

### Create React App

**With CRACO** (no eject):
```bash
npm install @craco/craco -D
```

```js
// craco.config.js
module.exports = {
  babel: {
    plugins: ['@react-render-insights/babel-plugin']
  }
}
```

Update `package.json` scripts to use `craco` instead of `react-scripts`.

### Webpack

```js
// webpack.config.js
module.exports = {
  module: {
    rules: [{
      test: /\.(js|jsx|ts|tsx)$/,
      use: {
        loader: 'babel-loader',
        options: {
          plugins: ['@react-render-insights/babel-plugin']
        }
      }
    }]
  }
}
```

### Next.js

> ⚠️ **Warning**: Adding `.babelrc` disables Next.js SWC compiler, resulting in slower builds (~17x slower). Only use in development.

```json
// .babelrc (development only)
{
  "presets": ["next/babel"],
  "plugins": ["@react-render-insights/babel-plugin"]
}
```

For production, consider removing `.babelrc` or using conditional configuration.

### Plain Babel

```json
// .babelrc or babel.config.json
{
  "plugins": ["@react-render-insights/babel-plugin"]
}
```

### Development

#### Quick Start (One Command)

```bash
npm install && npm run dev
```

> **Note:** `npm install` automatically builds the packages via the `postinstall` script, so you can start developing immediately!

#### Manual Build (If Needed)

```bash
# Install dependencies
npm install

# Build packages (runs automatically after install)
npm run build

# Start demo app
npm run dev
```

Open http://localhost:5173 and interact with the demo app!

#### Fresh Clone Setup

If you've just cloned the repo:

```bash
git clone <your-repo-url>
cd react-render-insights
npm install    # Automatically builds packages
npm run dev    # Start development server
```

> ⚠️ **Important:** The packages must be built before running the dev server. If you see errors about missing `@react-render-insights/core`, run `npm run build` manually.

## ⚙️ Configuration

```typescript
interface ReactDebugOptions {
  enabled?: boolean;          // Enable/disable (default: true)
  showToolbar?: boolean;      // Show toolbar UI (default: true)
  highlightRenders?: boolean; // Flash on render (default: true)
  logToConsole?: boolean;     // Log renders (default: false)
  logLevel?: 'error' | 'warn' | 'info' | 'debug' | 'silent'; // (default: 'warn')
  maxCacheSize?: number;      // Cache limit (default: 1000)
}
```

## 📖 Documentation

- **[Architecture Deep Dive](./ARCHITECTURE.md)** - How the library works under the hood (Babel plugin, Fiber internals, design decisions)
- See the example app in `examples/basic` for usage examples
- Read [IMPROVEMENTS.md](./IMPROVEMENTS.md) for code quality improvements

## 🛠️ Development

- `npm run build` - Build all packages
- `npm run test` - Run all tests (80 tests)
- `npm run dev` - Start demo app
- `npm run clean` - Clean all dependencies

## 📄 License

MIT
