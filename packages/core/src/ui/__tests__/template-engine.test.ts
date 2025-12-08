/**
 * Tests for template-engine.ts utility functions
 *
 * Tests utility functions for value formatting, large value detection,
 * and library context identification.
 */

import { describe, it, expect, vi } from 'vitest';

// Mock all .eta template imports before importing template-engine
vi.mock('../templates/toolbar.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/empty.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/main.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/component-list.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/component-details.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/changes.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/props.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/hooks.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/hook-item.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/context.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/diff.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/diff-detail.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/tree-view.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/tree-node.eta', () => ({ default: '' }));
vi.mock('../templates/inspector/commit-bar-chart.eta', () => ({ default: '' }));

import {
  isLibraryContext,
  isLargeValue,
  getValueSummary,
  formatValue,
  formatShortValue,
} from '../template-engine';

// =============================================================================
// LIBRARY CONTEXT DETECTION
// =============================================================================

describe('isLibraryContext', () => {
  describe('value-based detection (PRIMARY)', () => {
    it('returns true for values containing __reactFiber', () => {
      expect(isLibraryContext('SomeContext', '{ "__reactFiber$abc": {} }')).toBe(true);
    });

    it('returns true for values containing __react', () => {
      expect(isLibraryContext('SomeContext', '{ "__react123": "value" }')).toBe(true);
    });

    it('returns true for values containing [Circular]', () => {
      expect(isLibraryContext('SomeContext', '{ "ref": "[Circular]" }')).toBe(true);
    });

    it('returns true for values containing stateNode', () => {
      expect(isLibraryContext('SomeContext', '{ "stateNode": null }')).toBe(true);
    });

    it('returns true for values containing _currentValue', () => {
      expect(isLibraryContext('SomeContext', '{ "_currentValue": 42 }')).toBe(true);
    });

    it('returns true for values containing $$typeof', () => {
      expect(isLibraryContext('SomeContext', '{ "$$typeof": "Symbol(react.element)" }')).toBe(true);
    });
  });

  describe('name-based detection (SECONDARY)', () => {
    it('returns true for MotionContext (Framer Motion)', () => {
      expect(isLibraryContext('MotionContext', '{ "value": 1 }')).toBe(true);
    });

    it('returns true for PresenceContext (Framer Motion)', () => {
      expect(isLibraryContext('PresenceContext', '{ "isPresent": true }')).toBe(true);
    });

    it('returns true for LazyContext (Framer Motion)', () => {
      expect(isLibraryContext('LazyContext', '{}')).toBe(true);
    });

    it('returns true for MotionConfigContext (Framer Motion)', () => {
      expect(isLibraryContext('MotionConfigContext', '{}')).toBe(true);
    });

    it('returns true for __RouterContext (React Router)', () => {
      expect(isLibraryContext('__RouterContext', '{ "history": {} }')).toBe(true);
    });

    it('returns true for LocationContext (React Router)', () => {
      expect(isLibraryContext('LocationContext', '{ "pathname": "/" }')).toBe(true);
    });

    it('returns true for NavigationContext (React Router)', () => {
      expect(isLibraryContext('NavigationContext', '{}')).toBe(true);
    });

    it('returns true for ReactReduxContext (Redux)', () => {
      expect(isLibraryContext('ReactReduxContext', '{ "store": {} }')).toBe(true);
    });

    it('returns true for StoreContext (Redux)', () => {
      expect(isLibraryContext('StoreContext', '{ "dispatch": "[Function]" }')).toBe(true);
    });
  });

  describe('user context detection (should return false)', () => {
    it('returns false for user ThemeContext with simple value', () => {
      expect(isLibraryContext('ThemeContext', '{ "mode": "dark" }')).toBe(false);
    });

    it('returns false for user AppProvider', () => {
      expect(isLibraryContext('AppProvider', '{ "user": null }')).toBe(false);
    });

    it('returns false for user AuthContext', () => {
      expect(isLibraryContext('AuthContext', '{ "isLoggedIn": false }')).toBe(false);
    });

    it('returns false for simple primitive values', () => {
      expect(isLibraryContext('CounterContext', '42')).toBe(false);
    });

    it('returns false for simple string values', () => {
      expect(isLibraryContext('LanguageContext', '"en"')).toBe(false);
    });

    it('returns false for user-named context with clean object', () => {
      expect(isLibraryContext('UserSettingsContext', '{ "theme": "light", "fontSize": 14 }')).toBe(false);
    });
  });
});

// =============================================================================
// LARGE VALUE DETECTION
// =============================================================================

describe('isLargeValue', () => {
  it('returns true for strings longer than 200 characters', () => {
    const longString = 'a'.repeat(201);
    expect(isLargeValue(longString)).toBe(true);
  });

  it('returns false for strings with exactly 200 characters', () => {
    const exactString = 'a'.repeat(200);
    expect(isLargeValue(exactString)).toBe(false);
  });

  it('returns false for strings shorter than 200 characters', () => {
    const shortString = 'a'.repeat(100);
    expect(isLargeValue(shortString)).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(isLargeValue('')).toBe(false);
  });

  it('returns true for large JSON object string', () => {
    const largeJson = JSON.stringify({ data: 'x'.repeat(200) });
    expect(isLargeValue(largeJson)).toBe(true);
  });
});

// =============================================================================
// VALUE SUMMARY GENERATION
// =============================================================================

describe('getValueSummary', () => {
  describe('React internals detection', () => {
    it('returns special message for values with __reactFiber', () => {
      const value = { __reactFiber$abc: {} };
      const formatted = '{ "__reactFiber$abc": {} }';
      expect(getValueSummary(value, formatted)).toBe('{ React internals - click to expand }');
    });

    it('returns special message for values with [Circular]', () => {
      const value = { ref: 'circular' };
      const formatted = '{ "ref": "[Circular]" }';
      expect(getValueSummary(value, formatted)).toBe('{ React internals - click to expand }');
    });
  });

  describe('primitive values', () => {
    it('returns "undefined" for undefined', () => {
      expect(getValueSummary(undefined, 'undefined')).toBe('undefined');
    });

    it('returns "null" for null', () => {
      expect(getValueSummary(null, 'null')).toBe('null');
    });

    it('returns "[Function]" for functions', () => {
      expect(getValueSummary(() => {}, '[Function]')).toBe('[Function]');
    });
  });

  describe('array values', () => {
    it('returns item count for arrays', () => {
      const arr = [1, 2, 3, 4, 5];
      expect(getValueSummary(arr, JSON.stringify(arr))).toBe('[ Array with 5 items ]');
    });

    it('returns singular "item" for single-element arrays', () => {
      const arr = [1];
      expect(getValueSummary(arr, JSON.stringify(arr))).toBe('[ Array with 1 item ]');
    });

    it('returns "0 items" for empty arrays', () => {
      const arr: unknown[] = [];
      expect(getValueSummary(arr, JSON.stringify(arr))).toBe('[ Array with 0 items ]');
    });
  });

  describe('object values', () => {
    it('returns key names for small objects (<=3 keys)', () => {
      const obj = { a: 1, b: 2, c: 3 };
      expect(getValueSummary(obj, JSON.stringify(obj))).toBe('{ a, b, c }');
    });

    it('returns key count for large objects (>3 keys)', () => {
      const obj = { a: 1, b: 2, c: 3, d: 4, e: 5 };
      expect(getValueSummary(obj, JSON.stringify(obj))).toBe('{ Object with 5 keys }');
    });

    it('handles single-key objects', () => {
      const obj = { only: 'one' };
      expect(getValueSummary(obj, JSON.stringify(obj))).toBe('{ only }');
    });
  });

  describe('long strings', () => {
    it('truncates strings longer than 50 characters', () => {
      const longStr = 'a'.repeat(100);
      const formatted = `"${longStr}"`;
      const result = getValueSummary(longStr, formatted);
      expect(result).toContain('...');
      expect(result).toContain('100 chars');
    });

    it('does not truncate strings 50 characters or less', () => {
      const shortStr = 'hello world';
      const result = getValueSummary(shortStr, `"${shortStr}"`);
      expect(result).toBe('"hello world"');
    });
  });
});

// =============================================================================
// VALUE FORMATTING
// =============================================================================

describe('formatValue', () => {
  describe('primitive values', () => {
    it('returns "undefined" for undefined', () => {
      expect(formatValue(undefined)).toBe('undefined');
    });

    it('returns "null" for null', () => {
      expect(formatValue(null)).toBe('null');
    });

    it('returns "[Function]" for functions', () => {
      expect(formatValue(() => {})).toBe('[Function]');
      expect(formatValue(function named() {})).toBe('[Function]');
    });

    it('formats numbers correctly', () => {
      expect(formatValue(42)).toBe('42');
      expect(formatValue(3.14)).toBe('3.14');
    });

    it('formats booleans correctly', () => {
      expect(formatValue(true)).toBe('true');
      expect(formatValue(false)).toBe('false');
    });

    it('formats strings as JSON', () => {
      expect(formatValue('hello')).toBe('"hello"');
    });
  });

  describe('complex values', () => {
    it('formats simple objects as JSON', () => {
      const obj = { a: 1, b: 'test' };
      const result = formatValue(obj);
      expect(JSON.parse(result)).toEqual(obj);
    });

    it('formats arrays as JSON', () => {
      const arr = [1, 2, 3];
      const result = formatValue(arr);
      expect(JSON.parse(result)).toEqual(arr);
    });

    it('handles nested objects', () => {
      const nested = { outer: { inner: { deep: 'value' } } };
      const result = formatValue(nested);
      expect(JSON.parse(result)).toEqual(nested);
    });
  });

  describe('circular reference handling', () => {
    it('replaces circular references with [Circular]', () => {
      const obj: Record<string, unknown> = { a: 1 };
      obj.self = obj;
      const result = formatValue(obj);
      expect(result).toContain('[Circular]');
    });

    it('handles deeply nested circular references', () => {
      const obj: Record<string, unknown> = { level1: { level2: {} } };
      (obj.level1 as Record<string, unknown>).level2 = obj;
      const result = formatValue(obj);
      expect(result).toContain('[Circular]');
    });
  });

  describe('function handling in objects', () => {
    it('omits functions from objects in standard JSON.stringify', () => {
      // JSON.stringify omits functions by default (doesn't throw)
      // [Function] replacement only happens in error recovery path
      const obj = { callback: () => {}, data: 'test' };
      const result = formatValue(obj);
      expect(result).not.toContain('callback'); // function key omitted
      expect(result).toContain('test'); // data preserved
    });

    it('replaces functions with [Function] when circular reference detected', () => {
      // Functions are replaced in the custom replacer used for circular refs
      const obj: Record<string, unknown> = { callback: () => {}, data: 'test' };
      obj.self = obj; // make it circular
      const result = formatValue(obj);
      expect(result).toContain('[Circular]');
      expect(result).toContain('[Function]'); // function replaced in error handler
    });
  });

  describe('fallback handling', () => {
    it('returns array notation for arrays that fail stringify', () => {
      // Create a proxy that throws on JSON.stringify
      const problematicArray = [1, 2, 3];
      Object.defineProperty(problematicArray, 'toJSON', {
        value: () => { throw new Error('Cannot stringify'); }
      });
      const result = formatValue(problematicArray);
      expect(result).toBe('[Array(3)]');
    });
  });
});

// =============================================================================
// SHORT VALUE FORMATTING
// =============================================================================

describe('formatShortValue', () => {
  describe('primitive values', () => {
    it('returns "undefined" for undefined', () => {
      expect(formatShortValue(undefined)).toBe('undefined');
    });

    it('returns "null" for null', () => {
      expect(formatShortValue(null)).toBe('null');
    });

    it('returns boolean as string', () => {
      expect(formatShortValue(true)).toBe('true');
      expect(formatShortValue(false)).toBe('false');
    });

    it('returns number as string', () => {
      expect(formatShortValue(42)).toBe('42');
      expect(formatShortValue(3.14)).toBe('3.14');
    });

    it('returns "[Function]" for functions', () => {
      expect(formatShortValue(() => {})).toBe('[Function]');
    });
  });

  describe('string handling', () => {
    it('wraps short strings in quotes', () => {
      expect(formatShortValue('hello')).toBe('"hello"');
    });

    it('truncates strings longer than 20 characters', () => {
      const longStr = 'this is a very long string that should be truncated';
      const result = formatShortValue(longStr);
      expect(result).toContain('...');
      expect(result.length).toBeLessThan(longStr.length + 5);
    });

    it('does not truncate strings with exactly 20 characters', () => {
      const exactStr = '12345678901234567890';
      expect(formatShortValue(exactStr)).toBe(`"${exactStr}"`);
    });
  });

  describe('complex values', () => {
    it('returns item count for arrays', () => {
      expect(formatShortValue([1, 2, 3])).toBe('[3 items]');
      expect(formatShortValue([])).toBe('[0 items]');
      expect(formatShortValue([1])).toBe('[1 items]');
    });

    it('returns {...} for objects', () => {
      expect(formatShortValue({ a: 1, b: 2 })).toBe('{...}');
      expect(formatShortValue({})).toBe('{...}');
    });
  });
});
