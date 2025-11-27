import { describe, it, expect } from 'vitest';
import { LRUCache } from '../../utils/lru-cache';

describe('LRUCache', () => {
  describe('constructor', () => {
    it('creates cache with specified max size', () => {
      const cache = new LRUCache<string, number>(5);
      expect(cache.capacity).toBe(5);
      expect(cache.size).toBe(0);
    });

    it('throws error for non-positive max size', () => {
      expect(() => new LRUCache(0)).toThrow('maxSize must be positive');
      expect(() => new LRUCache(-1)).toThrow('maxSize must be positive');
    });

    it('uses default max size of 1000', () => {
      const cache = new LRUCache<string, number>();
      expect(cache.capacity).toBe(1000);
    });
  });

  describe('set and get', () => {
    it('stores and retrieves values', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      cache.set('b', 2);
      expect(cache.get('a')).toBe(1);
      expect(cache.get('b')).toBe(2);
    });

    it('returns undefined for missing keys', () => {
      const cache = new LRUCache<string, number>(3);
      expect(cache.get('nonexistent')).toBeUndefined();
    });

    it('updates existing values', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      cache.set('a', 10);
      expect(cache.get('a')).toBe(10);
      expect(cache.size).toBe(1);
    });
  });

  describe('eviction', () => {
    it('evicts oldest entry when cache is full', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      cache.set('b', 2);
      cache.set('c', 3);
      expect(cache.size).toBe(3);

      // Adding a 4th entry should evict 'a' (oldest)
      cache.set('d', 4);
      expect(cache.size).toBe(3);
      expect(cache.get('a')).toBeUndefined();
      expect(cache.get('b')).toBe(2);
      expect(cache.get('c')).toBe(3);
      expect(cache.get('d')).toBe(4);
    });

    it('accessing an entry makes it recently used', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      cache.set('b', 2);
      cache.set('c', 3);

      // Access 'a' to make it recently used
      cache.get('a');

      // Now 'b' should be oldest and get evicted
      cache.set('d', 4);
      expect(cache.get('a')).toBe(1);
      expect(cache.get('b')).toBeUndefined();
      expect(cache.get('c')).toBe(3);
      expect(cache.get('d')).toBe(4);
    });

    it('updating an entry makes it recently used', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      cache.set('b', 2);
      cache.set('c', 3);

      // Update 'a' to make it recently used
      cache.set('a', 10);

      // Now 'b' should be oldest and get evicted
      cache.set('d', 4);
      expect(cache.get('a')).toBe(10);
      expect(cache.get('b')).toBeUndefined();
    });
  });

  describe('has', () => {
    it('returns true for existing keys', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      expect(cache.has('a')).toBe(true);
    });

    it('returns false for missing keys', () => {
      const cache = new LRUCache<string, number>(3);
      expect(cache.has('a')).toBe(false);
    });
  });

  describe('delete', () => {
    it('removes entry from cache', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      cache.set('b', 2);

      expect(cache.delete('a')).toBe(true);
      expect(cache.has('a')).toBe(false);
      expect(cache.size).toBe(1);
    });

    it('returns false when key does not exist', () => {
      const cache = new LRUCache<string, number>(3);
      expect(cache.delete('nonexistent')).toBe(false);
    });
  });

  describe('clear', () => {
    it('removes all entries', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      cache.set('b', 2);
      cache.set('c', 3);

      cache.clear();
      expect(cache.size).toBe(0);
      expect(cache.get('a')).toBeUndefined();
      expect(cache.get('b')).toBeUndefined();
      expect(cache.get('c')).toBeUndefined();
    });
  });

  describe('iterators', () => {
    it('keys() returns all keys', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      cache.set('b', 2);
      const keys = [...cache.keys()];
      expect(keys).toEqual(['a', 'b']);
    });

    it('values() returns all values', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      cache.set('b', 2);
      const values = [...cache.values()];
      expect(values).toEqual([1, 2]);
    });

    it('entries() returns all entries', () => {
      const cache = new LRUCache<string, number>(3);
      cache.set('a', 1);
      cache.set('b', 2);
      const entries = [...cache.entries()];
      expect(entries).toEqual([
        ['a', 1],
        ['b', 2],
      ]);
    });
  });

  describe('edge cases', () => {
    it('handles cache size of 1', () => {
      const cache = new LRUCache<string, number>(1);
      cache.set('a', 1);
      expect(cache.get('a')).toBe(1);

      cache.set('b', 2);
      expect(cache.get('a')).toBeUndefined();
      expect(cache.get('b')).toBe(2);
      expect(cache.size).toBe(1);
    });

    it('handles various key types', () => {
      const cache = new LRUCache<number, string>(3);
      cache.set(1, 'one');
      cache.set(2, 'two');
      expect(cache.get(1)).toBe('one');
      expect(cache.get(2)).toBe('two');
    });

    it('handles object values', () => {
      const cache = new LRUCache<string, { value: number }>(3);
      const obj = { value: 42 };
      cache.set('key', obj);
      expect(cache.get('key')).toBe(obj);
    });
  });
});
