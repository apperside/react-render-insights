/**
 * Tests for ValueInspector.ts
 *
 * Tests the pure utility functions for value inspection and formatting.
 */

import { describe, it, expect } from 'vitest';
import {
  getValueType,
  getObjectSchema,
  safeStringify,
  buildInspectionTree,
} from '../renderers/ValueInspector';

// =============================================================================
// getValueType
// =============================================================================

describe('getValueType', () => {
  it('returns "null" for null', () => {
    expect(getValueType(null)).toBe('null');
  });

  it('returns "undefined" for undefined', () => {
    expect(getValueType(undefined)).toBe('undefined');
  });

  it('returns "[]" for empty array', () => {
    expect(getValueType([])).toBe('[]');
  });

  it('returns element type with [] suffix for arrays', () => {
    expect(getValueType([1, 2, 3])).toBe('number[]');
    expect(getValueType(['a', 'b'])).toBe('string[]');
    expect(getValueType([true])).toBe('boolean[]');
  });

  it('returns "Date" for Date objects', () => {
    expect(getValueType(new Date())).toBe('Date');
  });

  it('returns "Function" for functions', () => {
    expect(getValueType(() => {})).toBe('Function');
    expect(getValueType(function named() {})).toBe('Function');
  });

  it('returns constructor name for custom objects', () => {
    class MyClass {}
    expect(getValueType(new MyClass())).toBe('MyClass');
  });

  it('returns "Object" for plain objects', () => {
    expect(getValueType({})).toBe('Object');
    expect(getValueType({ a: 1 })).toBe('Object');
  });

  it('returns primitive type names', () => {
    expect(getValueType(42)).toBe('number');
    expect(getValueType('hello')).toBe('string');
    expect(getValueType(true)).toBe('boolean');
    expect(getValueType(Symbol('test'))).toBe('symbol');
  });

  it('handles nested arrays', () => {
    expect(getValueType([[1, 2], [3, 4]])).toBe('number[][]');
  });

  it('handles array of objects', () => {
    expect(getValueType([{ a: 1 }])).toBe('Object[]');
  });
});

// =============================================================================
// getObjectSchema
// =============================================================================

describe('getObjectSchema', () => {
  it('returns "null" for null', () => {
    expect(getObjectSchema(null)).toBe('null');
  });

  it('returns "undefined" for undefined', () => {
    expect(getObjectSchema(undefined)).toBe('undefined');
  });

  it('returns type for primitives', () => {
    expect(getObjectSchema(42)).toBe('number');
    expect(getObjectSchema('hello')).toBe('string');
    expect(getObjectSchema(true)).toBe('boolean');
  });

  it('returns "[]" for empty array', () => {
    expect(getObjectSchema([])).toBe('[]');
  });

  it('returns type with length for arrays', () => {
    expect(getObjectSchema([1, 2, 3])).toBe('number[3]');
    expect(getObjectSchema(['a', 'b'])).toBe('string[2]');
  });

  it('returns "Date" for Date objects', () => {
    expect(getObjectSchema(new Date())).toBe('Date');
  });

  it('returns "{}" for empty objects', () => {
    expect(getObjectSchema({})).toBe('{}');
  });

  it('returns schema with key-type pairs', () => {
    const schema = getObjectSchema({ name: 'Alice', age: 30 });
    expect(schema).toBe('{ name: string, age: number }');
  });

  it('limits to 6 keys and shows "+ more"', () => {
    const obj = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8 };
    const schema = getObjectSchema(obj);
    expect(schema).toContain('... +2 more');
  });

  it('handles nested objects', () => {
    const schema = getObjectSchema({ user: { name: 'Bob' } });
    expect(schema).toBe('{ user: { name: string } }');
  });

  it('respects maxDepth parameter', () => {
    const deep = { a: { b: { c: { d: 1 } } } };
    const schema = getObjectSchema(deep, 0, 2);
    expect(schema).toContain('{...}');
  });

  it('handles mixed object with nested values', () => {
    const obj = {
      name: 'test',
      count: 5,
      active: true,
      data: { nested: 'value' },
    };
    const schema = getObjectSchema(obj);
    expect(schema).toContain('name: string');
    expect(schema).toContain('count: number');
    expect(schema).toContain('active: boolean');
    expect(schema).toContain('data:');
  });
});

// =============================================================================
// safeStringify
// =============================================================================

describe('safeStringify', () => {
  it('returns "null" for null', () => {
    expect(safeStringify(null)).toBe('null');
  });

  it('returns "undefined" for undefined', () => {
    expect(safeStringify(undefined)).toBe('undefined');
  });

  it('handles functions', () => {
    expect(safeStringify(() => {})).toBe('[Function: anonymous]');
    expect(safeStringify(function myFunc() {})).toBe('[Function: myFunc]');
  });

  it('handles symbols', () => {
    expect(safeStringify(Symbol('test'))).toBe('Symbol(test)');
  });

  it('handles dates', () => {
    const date = new Date('2024-01-15T12:00:00.000Z');
    expect(safeStringify(date)).toBe('2024-01-15T12:00:00.000Z');
  });

  it('handles primitives with JSON.stringify', () => {
    expect(safeStringify(42)).toBe('42');
    expect(safeStringify('hello')).toBe('"hello"');
    expect(safeStringify(true)).toBe('true');
  });

  it('handles arrays', () => {
    expect(safeStringify([1, 2, 3])).toBe('[1, 2, 3]');
  });

  it('limits arrays to 10 items', () => {
    const arr = Array.from({ length: 15 }, (_, i) => i);
    const result = safeStringify(arr);
    expect(result).toContain('... +5 more');
  });

  it('handles objects', () => {
    expect(safeStringify({ a: 1, b: 2 })).toBe('{"a": 1, "b": 2}');
  });

  it('limits objects to 10 keys', () => {
    const obj: Record<string, number> = {};
    for (let i = 0; i < 15; i++) {
      obj[`key${i}`] = i;
    }
    const result = safeStringify(obj);
    expect(result).toContain('... +5 more');
  });

  it('handles circular references', () => {
    const obj: any = { a: 1 };
    obj.self = obj;
    const result = safeStringify(obj);
    expect(result).toContain('[Circular]');
  });

  it('handles nested circular references', () => {
    const parent: any = { name: 'parent' };
    const child: any = { name: 'child', parent };
    parent.child = child;
    const result = safeStringify(parent);
    expect(result).toContain('[Circular]');
  });
});

// =============================================================================
// buildInspectionTree
// =============================================================================

describe('buildInspectionTree', () => {
  it('returns null span for null', () => {
    expect(buildInspectionTree(null)).toBe('<span class="rri-tree-null">null</span>');
  });

  it('returns undefined span for undefined', () => {
    expect(buildInspectionTree(undefined)).toBe('<span class="rri-tree-undefined">undefined</span>');
  });

  it('returns function span with name', () => {
    const result = buildInspectionTree(function myFunc() {});
    expect(result).toBe('<span class="rri-tree-function">[Function: myFunc]</span>');
  });

  it('returns function span for anonymous functions', () => {
    const result = buildInspectionTree(() => {});
    expect(result).toContain('anonymous');
  });

  it('returns symbol span', () => {
    const result = buildInspectionTree(Symbol('test'));
    expect(result).toBe('<span class="rri-tree-symbol">Symbol(test)</span>');
  });

  it('returns date span with ISO string', () => {
    const date = new Date('2024-01-15T12:00:00.000Z');
    const result = buildInspectionTree(date);
    expect(result).toBe('<span class="rri-tree-date">2024-01-15T12:00:00.000Z</span>');
  });

  it('returns string span with quotes', () => {
    const result = buildInspectionTree('hello');
    expect(result).toBe('<span class="rri-tree-string">"hello"</span>');
  });

  it('escapes HTML in strings', () => {
    const result = buildInspectionTree('<script>alert("xss")</script>');
    expect(result).not.toContain('<script>');
    expect(result).toContain('&lt;script&gt;');
  });

  it('returns number span', () => {
    expect(buildInspectionTree(42)).toBe('<span class="rri-tree-number">42</span>');
    expect(buildInspectionTree(3.14)).toBe('<span class="rri-tree-number">3.14</span>');
  });

  it('returns boolean span', () => {
    expect(buildInspectionTree(true)).toBe('<span class="rri-tree-boolean">true</span>');
    expect(buildInspectionTree(false)).toBe('<span class="rri-tree-boolean">false</span>');
  });

  it('handles circular references', () => {
    const obj: any = { a: 1 };
    obj.self = obj;
    const result = buildInspectionTree(obj);
    expect(result).toContain('<span class="rri-tree-circular">[Circular]</span>');
  });

  it('returns empty array span for empty arrays', () => {
    expect(buildInspectionTree([])).toBe('<span class="rri-tree-empty">[]</span>');
  });

  it('returns empty object span for empty objects', () => {
    expect(buildInspectionTree({})).toBe('<span class="rri-tree-empty">{}</span>');
  });

  it('builds tree for arrays with indices', () => {
    const result = buildInspectionTree([1, 2]);
    expect(result).toContain('rri-tree-bracket');
    expect(result).toContain('rri-tree-key');
    expect(result).toContain('0:');
    expect(result).toContain('1:');
  });

  it('builds tree for objects with keys', () => {
    const result = buildInspectionTree({ name: 'test', value: 42 });
    expect(result).toContain('name:');
    expect(result).toContain('value:');
    expect(result).toContain('rri-tree-string');
    expect(result).toContain('rri-tree-number');
  });

  it('limits array display to 20 items', () => {
    const arr = Array.from({ length: 25 }, (_, i) => i);
    const result = buildInspectionTree(arr);
    expect(result).toContain('... +5 more items');
  });

  it('limits object display to 20 keys', () => {
    const obj: Record<string, number> = {};
    for (let i = 0; i < 25; i++) {
      obj[`key${i}`] = i;
    }
    const result = buildInspectionTree(obj);
    expect(result).toContain('... +5 more keys');
  });

  it('collapses arrays at depth 3+', () => {
    const deep = { a: { b: { c: [1, 2, 3] } } };
    const result = buildInspectionTree(deep);
    expect(result).toContain('[Array(3)]');
  });

  it('collapses objects at depth 3+', () => {
    const deep = { a: { b: { c: { d: 1, e: 2 } } } };
    const result = buildInspectionTree(deep);
    expect(result).toContain('{...2 keys}');
  });

  it('escapes HTML in object keys', () => {
    const obj = { '<script>': 'value' };
    const result = buildInspectionTree(obj);
    expect(result).not.toContain('<script>:');
    expect(result).toContain('&lt;script&gt;:');
  });

  it('handles bigint values', () => {
    const result = buildInspectionTree(BigInt(9007199254740991));
    expect(result).toContain('rri-tree-primitive');
  });
});
