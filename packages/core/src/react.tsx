/**
 * React component wrapper for environments where an imperative init()
 * call has no natural home — most notably the Next.js App Router.
 */

import { useEffect, useRef } from 'react';
import { init } from './index';
import type { ReactDebugOptions } from './types';

/**
 * Mounts React Render Insights for the lifetime of the component and
 * tears it down on unmount (HMR-safe). Renders nothing.
 *
 * Options are read once, on mount — changing props later has no effect.
 *
 * @example
 * ```tsx
 * 'use client';
 * import { Insights } from 'react-render-insights/react';
 *
 * export default function Providers({ children }: { children: React.ReactNode }) {
 *   return (
 *     <>
 *       {process.env.NODE_ENV === 'development' && <Insights />}
 *       {children}
 *     </>
 *   );
 * }
 * ```
 */
export function Insights(options: ReactDebugOptions = {}): null {
  // Consumers pass inline option objects; capture the first render's value
  // so a new object identity per render can't re-initialize the tool.
  const optionsRef = useRef(options);

  useEffect(() => {
    const instance = init(optionsRef.current);
    return () => instance.destroy();
  }, []);

  return null;
}
