/**
 * Plugin ↔ runtime integration
 *
 * Compiles a component with the real babel plugin, executes the transformed
 * module against the real core runtime (the registration API installed by
 * init()), and asserts the private hook-name registry ends up populated —
 * the library's core promise, verified end-to-end.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { transformSync } from '@babel/core';
import { init, type ReactRenderInsightsInstance } from '../index';
import { getPrivateStorage, clearPrivateStorage, INSIGHTS_SYMBOL } from '../private-storage';

// @ts-expect-error — the plugin is plain CommonJS (consumed from babel configs), no type declarations
import rriPlugin from '../../../babel-plugin/src/index.js';

/** Compile source with the insights plugin, then strip JSX so it can execute. */
function compile(source: string): string {
  const result = transformSync(source, {
    plugins: [rriPlugin, '@babel/plugin-transform-react-jsx'],
    filename: '/app/Counter.tsx',
    parserOpts: { plugins: ['jsx'] },
    configFile: false,
    babelrc: false,
  });
  return result!.code!;
}

const React = { createElement: () => null };
const useState = (initial: unknown) => [initial, () => {}] as const;
const useMemo = (compute: () => unknown) => compute();

describe('babel plugin ↔ core runtime', () => {
  let insights: ReactRenderInsightsInstance;

  beforeEach(() => {
    insights = init({ showToolbar: false, highlightRenders: false, logLevel: 'silent' });
  });

  afterEach(() => {
    insights.destroy();
    clearPrivateStorage();
    delete (globalThis as any)[INSIGHTS_SYMBOL];
  });

  it('recovers hook variable names end-to-end: compile, execute, registry', () => {
    const code = compile(`
      function Counter() {
        const [count, setCount] = useState(0);
        const doubled = useMemo(() => count * 2, [count]);
        return <div>{doubled}</div>;
      }
    `);

    // Execute the transformed module, then render the component once —
    // the same sequence a browser goes through.
    new Function('React', 'useState', 'useMemo', `${code}; Counter();`)(React, useState, useMemo);

    const storage = getPrivateStorage();
    const hooks = storage.componentHookNames.get('/app/Counter.tsx:Counter');

    expect(hooks?.get(0)?.name).toBe('count');
    expect(hooks?.get(1)?.name).toBe('doubled');
    expect(storage.componentSources.get('Counter')).toMatchObject({
      fileName: '/app/Counter.tsx',
    });
  });

  it('attributes hooks to the right component across multiple components in one file', () => {
    const code = compile(`
      function Profile() {
        const [user, setUser] = useState(null);
        return <div>{user}</div>;
      }

      function Sidebar() {
        const [open, setOpen] = useState(true);
        return <aside>{open}</aside>;
      }
    `);

    new Function('React', 'useState', `${code}; Profile(); Sidebar();`)(React, useState);

    const storage = getPrivateStorage();
    expect(storage.componentHookNames.get('/app/Counter.tsx:Profile')?.get(0)?.name).toBe('user');
    expect(storage.componentHookNames.get('/app/Counter.tsx:Sidebar')?.get(0)?.name).toBe('open');
  });

  it('transformed modules degrade to a no-op when the runtime is absent', () => {
    insights.destroy();
    delete (globalThis as any)[INSIGHTS_SYMBOL];
    clearPrivateStorage();

    const code = compile(`
      function Widget() {
        const [open, setOpen] = useState(false);
        return <div>{open}</div>;
      }
    `);

    expect(() =>
      new Function('React', 'useState', `${code}; Widget();`)(React, useState)
    ).not.toThrow();
    expect(getPrivateStorage().componentHookNames.size).toBe(0);
  });
});
