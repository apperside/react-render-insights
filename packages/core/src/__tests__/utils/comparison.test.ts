import { describe, it, expect } from 'vitest';
import { compareValues, shallowEqual } from '../../utils/comparison';

describe('compareValues', () => {
  describe('primitive values', () => {
    it('returns false for identical primitives (no change)', () => {
      expect(compareValues(1, 1)).toBe(false);
      expect(compareValues('hello', 'hello')).toBe(false);
      expect(compareValues(true, true)).toBe(false);
      expect(compareValues(null, null)).toBe(false);
      expect(compareValues(undefined, undefined)).toBe(false);
    });

    it('returns true for different primitives (changed)', () => {
      expect(compareValues(1, 2)).toBe(true);
      expect(compareValues('hello', 'world')).toBe(true);
      expect(compareValues(true, false)).toBe(true);
    });

    it('returns true for different types', () => {
      expect(compareValues(1, '1')).toBe(true);
      expect(compareValues(true, 1)).toBe(true);
      expect(compareValues(null, undefined)).toBe(true);
    });
  });

  describe('null and undefined', () => {
    it('returns false for same null/undefined', () => {
      expect(compareValues(null, null)).toBe(false);
      expect(compareValues(undefined, undefined)).toBe(false);
    });

    it('returns true when one is null/undefined and other is not', () => {
      expect(compareValues(null, 1)).toBe(true);
      expect(compareValues(1, null)).toBe(true);
      expect(compareValues(undefined, 1)).toBe(true);
      expect(compareValues(1, undefined)).toBe(true);
    });
  });

  describe('same reference', () => {
    it('returns false for same object reference', () => {
      const obj = { a: 1 };
      expect(compareValues(obj, obj)).toBe(false);
    });

    it('returns false for same array reference', () => {
      const arr = [1, 2, 3];
      expect(compareValues(arr, arr)).toBe(false);
    });
  });

  describe('arrays', () => {
    it('returns false for identical arrays (no change)', () => {
      expect(compareValues([1, 2, 3], [1, 2, 3])).toBe(false);
      expect(compareValues(['a', 'b'], ['a', 'b'])).toBe(false);
      expect(compareValues([], [])).toBe(false);
    });

    it('returns true for different array lengths', () => {
      expect(compareValues([1, 2], [1, 2, 3])).toBe(true);
      expect(compareValues([1, 2, 3], [1, 2])).toBe(true);
    });

    it('returns true for arrays with different elements', () => {
      expect(compareValues([1, 2, 3], [1, 2, 4])).toBe(true);
      expect(compareValues(['a', 'b'], ['a', 'c'])).toBe(true);
    });

    it('handles nested arrays', () => {
      expect(compareValues([[1, 2], [3, 4]], [[1, 2], [3, 4]])).toBe(false);
      expect(compareValues([[1, 2], [3, 4]], [[1, 2], [3, 5]])).toBe(true);
    });
  });

  describe('objects', () => {
    it('returns false for identical objects (no change)', () => {
      expect(compareValues({ a: 1, b: 2 }, { a: 1, b: 2 })).toBe(false);
      expect(compareValues({}, {})).toBe(false);
    });

    it('returns true for objects with different keys', () => {
      expect(compareValues({ a: 1 }, { b: 1 })).toBe(true);
      expect(compareValues({ a: 1, b: 2 }, { a: 1 })).toBe(true);
    });

    it('returns true for objects with different values', () => {
      expect(compareValues({ a: 1 }, { a: 2 })).toBe(true);
    });

    it('handles nested objects', () => {
      expect(compareValues({ a: { b: 1 } }, { a: { b: 1 } })).toBe(false);
      expect(compareValues({ a: { b: 1 } }, { a: { b: 2 } })).toBe(true);
    });
  });

  describe('special object types', () => {
    it('compares Date objects by time', () => {
      const d1 = new Date('2024-01-01');
      const d2 = new Date('2024-01-01');
      const d3 = new Date('2024-01-02');
      expect(compareValues(d1, d2)).toBe(false);
      expect(compareValues(d1, d3)).toBe(true);
    });

    it('compares RegExp objects by string representation', () => {
      expect(compareValues(/abc/, /abc/)).toBe(false);
      expect(compareValues(/abc/, /def/)).toBe(true);
      expect(compareValues(/abc/i, /abc/g)).toBe(true);
    });

    it('assumes Map and Set have changed (reference equality)', () => {
      const map1 = new Map([['a', 1]]);
      const map2 = new Map([['a', 1]]);
      expect(compareValues(map1, map2)).toBe(true);

      const set1 = new Set([1, 2, 3]);
      const set2 = new Set([1, 2, 3]);
      expect(compareValues(set1, set2)).toBe(true);
    });
  });

  describe('functions', () => {
    it('returns false for same function reference', () => {
      const fn = () => {};
      expect(compareValues(fn, fn)).toBe(false);
    });

    it('returns true for different function references', () => {
      const fn1 = () => {};
      const fn2 = () => {};
      expect(compareValues(fn1, fn2)).toBe(true);
    });
  });

  describe('mixed nested structures', () => {
    it('handles complex nested structures', () => {
      const obj1 = {
        name: 'test',
        items: [1, 2, { nested: true }],
        meta: { count: 5 },
      };
      const obj2 = {
        name: 'test',
        items: [1, 2, { nested: true }],
        meta: { count: 5 },
      };
      const obj3 = {
        name: 'test',
        items: [1, 2, { nested: false }],
        meta: { count: 5 },
      };

      expect(compareValues(obj1, obj2)).toBe(false);
      expect(compareValues(obj1, obj3)).toBe(true);
    });
  });

  describe('edge cases', () => {
    it('handles very deep nesting (stops at MAX_DEPTH)', () => {
      // Create deeply nested objects
      let deep1: any = { value: 1 };
      let deep2: any = { value: 1 };
      for (let i = 0; i < 15; i++) {
        deep1 = { nested: deep1 };
        deep2 = { nested: deep2 };
      }
      // At max depth, should return false (assume no change)
      expect(compareValues(deep1, deep2)).toBe(false);
    });
  });

  describe('circular and shared references', () => {
    it('detects a change when a shared reference is compared against different partners', () => {
      // `shared` appears twice on the prev side; the two next-side partners
      // differ. A guard keyed on single objects (rather than pairs) marks
      // `shared` as seen in the first comparison and silently skips the
      // second, missing the change.
      const shared = { v: 1 };
      const prev = { x: shared, y: shared };
      const next = { x: { v: 1 }, y: { v: 999 } };

      expect(compareValues(prev, next)).toBe(true);
    });

    it('treats equal shared references consistently across branches', () => {
      const shared = { v: 1 };
      const prev = { x: shared, y: shared };
      const next = { x: { v: 1 }, y: { v: 1 } };

      expect(compareValues(prev, next)).toBe(false);
    });

    it('handles circular structures without infinite recursion', () => {
      const prev: any = { name: 'a' };
      prev.self = prev;
      const next: any = { name: 'a' };
      next.self = next;

      expect(compareValues(prev, next)).toBe(false);
    });

    it('detects changes in circular structures', () => {
      const prev: any = { name: 'a' };
      prev.self = prev;
      const next: any = { name: 'b' };
      next.self = next;

      expect(compareValues(prev, next)).toBe(true);
    });
  });
});

describe('shallowEqual', () => {
  describe('same reference', () => {
    it('returns true for same reference', () => {
      const obj = { a: 1 };
      expect(shallowEqual(obj, obj)).toBe(true);
    });
  });

  describe('primitives', () => {
    it('returns false for non-objects', () => {
      expect(shallowEqual(1, 2)).toBe(false);
      expect(shallowEqual('a', 'b')).toBe(false);
    });

    it('returns false when comparing with null', () => {
      expect(shallowEqual(null, { a: 1 })).toBe(false);
      expect(shallowEqual({ a: 1 }, null)).toBe(false);
    });
  });

  describe('flat objects', () => {
    it('returns true for objects with same keys and values', () => {
      expect(shallowEqual({ a: 1, b: 2 }, { a: 1, b: 2 })).toBe(true);
    });

    it('returns false for objects with different keys', () => {
      expect(shallowEqual({ a: 1 }, { b: 1 })).toBe(false);
      expect(shallowEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    });

    it('returns false for objects with different values', () => {
      expect(shallowEqual({ a: 1 }, { a: 2 })).toBe(false);
    });
  });

  describe('nested objects', () => {
    it('returns false for nested objects with same structure but different references', () => {
      expect(shallowEqual({ a: { b: 1 } }, { a: { b: 1 } })).toBe(false);
    });

    it('returns true for nested objects with same reference', () => {
      const nested = { b: 1 };
      expect(shallowEqual({ a: nested }, { a: nested })).toBe(true);
    });
  });

  describe('arrays', () => {
    it('returns false for arrays (treated as objects with index keys)', () => {
      expect(shallowEqual([1, 2, 3], [1, 2, 3])).toBe(true);
      expect(shallowEqual([1, 2], [1, 2, 3])).toBe(false);
    });
  });
});
