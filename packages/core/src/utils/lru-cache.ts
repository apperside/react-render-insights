/**
 * Least Recently Used (LRU) Cache implementation
 * Prevents memory leaks by limiting cache size
 */

import { DEFAULT_CACHE_SIZE } from '../constants';

/**
 * LRU Cache with maximum size limit
 * When cache is full, oldest entry is evicted
 *
 * @example
 * ```typescript
 * const cache = new LRUCache<string, number>(3);
 * cache.set('a', 1);
 * cache.set('b', 2);
 * cache.set('c', 3);
 * cache.set('d', 4); // 'a' is evicted
 * cache.get('a'); // undefined
 * ```
 */
export class LRUCache<K, V> {
  private maxSize: number;
  private cache: Map<K, V>;

  constructor(maxSize: number = DEFAULT_CACHE_SIZE) {
    if (maxSize <= 0) {
      throw new Error('LRU Cache maxSize must be positive');
    }
    this.maxSize = maxSize;
    this.cache = new Map();
  }

  /**
   * Get value from cache
   * Marks entry as recently used
   */
  public get(key: K): V | undefined {
    if (!this.cache.has(key)) {
      return undefined;
    }

    // Move to end (most recent)
    const value = this.cache.get(key)!;
    this.cache.delete(key);
    this.cache.set(key, value);

    return value;
  }

  /**
   * Set value in cache
   * Evicts oldest entry if cache is full
   */
  public set(key: K, value: V): void {
    // Delete if exists (will re-add at end)
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    // Evict oldest if at capacity
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, value);
  }

  /**
   * Check if key exists in cache
   */
  public has(key: K): boolean {
    return this.cache.has(key);
  }

  /**
   * Delete entry from cache
   */
  public delete(key: K): boolean {
    return this.cache.delete(key);
  }

  /**
   * Clear all entries
   */
  public clear(): void {
    this.cache.clear();
  }

  /**
   * Get current cache size
   */
  public get size(): number {
    return this.cache.size;
  }

  /**
   * Get maximum cache size
   */
  public get capacity(): number {
    return this.maxSize;
  }

  /**
   * Get all keys
   */
  public keys(): IterableIterator<K> {
    return this.cache.keys();
  }

  /**
   * Get all values
   */
  public values(): IterableIterator<V> {
    return this.cache.values();
  }

  /**
   * Get all entries
   */
  public entries(): IterableIterator<[K, V]> {
    return this.cache.entries();
  }
}
