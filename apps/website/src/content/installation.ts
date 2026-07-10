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
