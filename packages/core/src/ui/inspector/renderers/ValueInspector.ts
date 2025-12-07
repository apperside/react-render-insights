/**
 * ValueInspector - Utility functions for inspecting and formatting values
 *
 * Pure utility functions for:
 * - Type detection
 * - Object schema generation
 * - Safe stringification (handles circular refs)
 * - Building expandable tree views for complex objects
 */

import { escapeHtml } from '../../shared-utils';

/**
 * Get a safe type description for a value
 */
export function getValueType(value: any): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    const firstType = getValueType(value[0]);
    return `${firstType}[]`;
  }
  if (value instanceof Date) return 'Date';
  if (typeof value === 'function') return `Function`;
  if (typeof value === 'object') {
    const constructor = value.constructor?.name;
    if (constructor && constructor !== 'Object') return constructor;
    return 'Object';
  }
  return typeof value;
}

/**
 * Get a schema representation of an object (keys + types)
 */
export function getObjectSchema(obj: any, depth = 0, maxDepth = 2): string {
  if (obj === null) return 'null';
  if (obj === undefined) return 'undefined';
  if (typeof obj !== 'object') return getValueType(obj);
  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]';
    return `${getValueType(obj[0])}[${obj.length}]`;
  }
  if (obj instanceof Date) return 'Date';

  if (depth >= maxDepth) return '{...}';

  const keys = Object.keys(obj);
  if (keys.length === 0) return '{}';

  const entries = keys.slice(0, 6).map((key) => {
    const valueType =
      typeof obj[key] === 'object' && obj[key] !== null
        ? getObjectSchema(obj[key], depth + 1, maxDepth)
        : getValueType(obj[key]);
    return `${key}: ${valueType}`;
  });

  if (keys.length > 6) {
    entries.push(`... +${keys.length - 6} more`);
  }

  return `{ ${entries.join(', ')} }`;
}

/**
 * Safely stringify a value, handling circular refs and non-serializable values
 */
export function safeStringify(value: any, seen = new WeakSet()): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'function') return `[Function: ${value.name || 'anonymous'}]`;
  if (typeof value === 'symbol') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value !== 'object') return JSON.stringify(value);

  // Handle circular references
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  if (Array.isArray(value)) {
    const items = value.slice(0, 10).map((item) => safeStringify(item, seen));
    if (value.length > 10) items.push(`... +${value.length - 10} more`);
    return `[${items.join(', ')}]`;
  }

  // Handle objects
  const entries = Object.entries(value)
    .slice(0, 10)
    .map(([k, v]) => {
      return `${JSON.stringify(k)}: ${safeStringify(v, seen)}`;
    });
  if (Object.keys(value).length > 10) {
    entries.push(`... +${Object.keys(value).length - 10} more`);
  }
  return `{${entries.join(', ')}}`;
}

/**
 * Build an expandable tree view for inspecting complex objects
 */
export function buildInspectionTree(value: any, depth = 0, seen = new WeakSet()): string {
  const indent = '  '.repeat(depth);

  if (value === null) return `<span class="rri-tree-null">null</span>`;
  if (value === undefined) return `<span class="rri-tree-undefined">undefined</span>`;
  if (typeof value === 'function') {
    return `<span class="rri-tree-function">[Function: ${escapeHtml(value.name || 'anonymous')}]</span>`;
  }
  if (typeof value === 'symbol') {
    return `<span class="rri-tree-symbol">${escapeHtml(value.toString())}</span>`;
  }
  if (value instanceof Date) {
    return `<span class="rri-tree-date">${escapeHtml(value.toISOString())}</span>`;
  }
  if (typeof value === 'string') {
    return `<span class="rri-tree-string">"${escapeHtml(value)}"</span>`;
  }
  if (typeof value === 'number') {
    return `<span class="rri-tree-number">${value}</span>`;
  }
  if (typeof value === 'boolean') {
    return `<span class="rri-tree-boolean">${value}</span>`;
  }

  if (typeof value !== 'object') {
    return `<span class="rri-tree-primitive">${escapeHtml(String(value))}</span>`;
  }

  // Handle circular references
  if (seen.has(value)) {
    return `<span class="rri-tree-circular">[Circular]</span>`;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    if (value.length === 0) return `<span class="rri-tree-empty">[]</span>`;
    if (depth >= 3) return `<span class="rri-tree-collapsed">[Array(${value.length})]</span>`;

    const items = value
      .slice(0, 20)
      .map(
        (item, i) =>
          `<div class="rri-tree-item">${indent}  <span class="rri-tree-key">${i}:</span> ${buildInspectionTree(item, depth + 1, seen)}</div>`
      )
      .join('');
    const more =
      value.length > 20
        ? `<div class="rri-tree-more">${indent}  ... +${value.length - 20} more items</div>`
        : '';
    return `<span class="rri-tree-bracket">[</span>\n${items}${more}${indent}<span class="rri-tree-bracket">]</span>`;
  }

  // Object
  const keys = Object.keys(value);
  if (keys.length === 0) return `<span class="rri-tree-empty">{}</span>`;
  if (depth >= 3) return `<span class="rri-tree-collapsed">{...${keys.length} keys}</span>`;

  const entries = keys
    .slice(0, 20)
    .map((key) => {
      const escapedKey = escapeHtml(key);
      return `<div class="rri-tree-item">${indent}  <span class="rri-tree-key">${escapedKey}:</span> ${buildInspectionTree(value[key], depth + 1, seen)}</div>`;
    })
    .join('');
  const more =
    keys.length > 20
      ? `<div class="rri-tree-more">${indent}  ... +${keys.length - 20} more keys</div>`
      : '';
  return `<span class="rri-tree-bracket">{</span>\n${entries}${more}${indent}<span class="rri-tree-bracket">}</span>`;
}
