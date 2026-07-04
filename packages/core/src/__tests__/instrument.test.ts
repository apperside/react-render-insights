/**
 * Tests for instrument.ts
 *
 * Covers the DevTools-hook lifecycle: installing, guarding against
 * double-installation (HMR re-init), restoring on cleanup, and the
 * checkDCE production-build safety net.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { instrument } from '../instrument';

describe('instrument', () => {
  let cleanups: Array<() => void> = [];

  function install(handlers: Parameters<typeof instrument>[0]): () => void {
    const cleanup = instrument(handlers);
    cleanups.push(cleanup);
    return cleanup;
  }

  function getHook() {
    return (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;
  }

  beforeEach(() => {
    delete (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;
  });

  afterEach(() => {
    cleanups.forEach((cleanup) => cleanup());
    cleanups = [];
    delete (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;
    vi.restoreAllMocks();
  });

  it('invokes the commit handler on fiber commits', () => {
    const onCommit = vi.fn();
    install({ onCommitFiberRoot: onCommit });

    getHook().onCommitFiberRoot(1, { current: {} });

    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('returns a cleanup function that restores the previous commit handlers', () => {
    const onCommit = vi.fn();
    const cleanup = install({ onCommitFiberRoot: onCommit });

    getHook().onCommitFiberRoot(1, { current: {} });
    cleanup();
    getHook().onCommitFiberRoot?.(1, { current: {} });

    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('does not chain handlers when instrumented twice without cleanup', () => {
    const first = vi.fn();
    const second = vi.fn();
    install({ onCommitFiberRoot: first });
    install({ onCommitFiberRoot: second });

    getHook().onCommitFiberRoot(1, { current: {} });

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });

  it('can re-instrument after cleanup', () => {
    const first = vi.fn();
    const second = vi.fn();
    const cleanup = install({ onCommitFiberRoot: first });
    cleanup();
    install({ onCommitFiberRoot: second });

    getHook().onCommitFiberRoot(1, { current: {} });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  describe('checkDCE', () => {
    it('reports when dev-only code was not eliminated from a production build', () => {
      vi.useFakeTimers();
      install({});

      // React's production bundle calls checkDCE with a function whose
      // dev-only body (marked '^_^') should have been stripped by DCE.
      // The marker lives in a string so the test transform can't drop it.
      const notEliminated = () => {
        const marker = '^_^';
        return marker;
      };
      getHook().checkDCE(notEliminated);

      expect(() => vi.runAllTimers()).toThrow(/dead code elimination/i);
      vi.useRealTimers();
    });

    it('stays silent for properly eliminated functions', () => {
      vi.useFakeTimers();
      install({});

      getHook().checkDCE(() => {});

      expect(() => vi.runAllTimers()).not.toThrow();
      vi.useRealTimers();
    });
  });
});
