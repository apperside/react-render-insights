/**
 * Tests for tree-builder.ts
 *
 * Tests the tree building logic for visualizing component render hierarchies.
 * This is pure logic with no DOM dependencies.
 */

import { describe, it, expect } from 'vitest';
import {
  buildRenderTree,
  flattenTree,
  countTreeNodes,
  findNodeByFiber,
  toggleNodeExpansion,
  expandAll,
  collapseAll,
  getMaxDepth,
  type TreeNode,
} from '../tree-builder';
import type { ComponentRenderInfo, Fiber } from '../../types';
import { createMockFiber, createNamedFiber, createMockComponentInfo } from './test-utils';

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Create a ComponentRenderInfo with fiber parent relationships
 */
function createComponentWithParent(
  name: string,
  parentFiber: Fiber | null,
  options: { isSelfTriggered?: boolean; timestamp?: number } = {}
): ComponentRenderInfo {
  const fiber = createNamedFiber(name);
  fiber.return = parentFiber;

  return createMockComponentInfo({
    fiber,
    componentName: name,
    timestamp: options.timestamp ?? Date.now(),
    changes: options.isSelfTriggered ? [{ type: 'state', hookName: 'count' }] : [],
    reRenderReason: options.isSelfTriggered ? 'self' : 'parent',
  });
}

// =============================================================================
// buildRenderTree
// =============================================================================

describe('buildRenderTree', () => {
  it('returns empty array for empty input', () => {
    const result = buildRenderTree([]);
    expect(result).toEqual([]);
  });

  it('creates single root node for single component', () => {
    const comp = createComponentWithParent('App', null);

    const result = buildRenderTree([comp]);

    expect(result).toHaveLength(1);
    expect(result[0].info.componentName).toBe('App');
    expect(result[0].children).toHaveLength(0);
    expect(result[0].depth).toBe(0);
  });

  it('builds parent-child relationships from fiber tree', () => {
    const parentComp = createComponentWithParent('Parent', null);
    const childComp = createComponentWithParent('Child', parentComp.fiber);

    const result = buildRenderTree([parentComp, childComp]);

    expect(result).toHaveLength(1);
    expect(result[0].info.componentName).toBe('Parent');
    expect(result[0].children).toHaveLength(1);
    expect(result[0].children[0].info.componentName).toBe('Child');
  });

  it('handles multiple children', () => {
    const parentComp = createComponentWithParent('Parent', null, { timestamp: 1000 });
    const child1 = createComponentWithParent('Child1', parentComp.fiber, { timestamp: 1001 });
    const child2 = createComponentWithParent('Child2', parentComp.fiber, { timestamp: 1002 });

    const result = buildRenderTree([parentComp, child1, child2]);

    expect(result).toHaveLength(1);
    expect(result[0].children).toHaveLength(2);
    expect(result[0].children[0].info.componentName).toBe('Child1');
    expect(result[0].children[1].info.componentName).toBe('Child2');
  });

  it('builds three-level deep tree', () => {
    const grandparent = createComponentWithParent('Grandparent', null);
    const parent = createComponentWithParent('Parent', grandparent.fiber);
    const child = createComponentWithParent('Child', parent.fiber);

    const result = buildRenderTree([grandparent, parent, child]);

    expect(result).toHaveLength(1);
    expect(result[0].info.componentName).toBe('Grandparent');
    expect(result[0].children[0].info.componentName).toBe('Parent');
    expect(result[0].children[0].children[0].info.componentName).toBe('Child');
  });

  it('creates multiple roots for orphaned components', () => {
    const comp1 = createComponentWithParent('Root1', null);
    const comp2 = createComponentWithParent('Root2', null);

    const result = buildRenderTree([comp1, comp2]);

    expect(result).toHaveLength(2);
  });

  it('calculates correct depths', () => {
    const grandparent = createComponentWithParent('L0', null);
    const parent = createComponentWithParent('L1', grandparent.fiber);
    const child = createComponentWithParent('L2', parent.fiber);

    const result = buildRenderTree([grandparent, parent, child]);

    expect(result[0].depth).toBe(0);
    expect(result[0].children[0].depth).toBe(1);
    expect(result[0].children[0].children[0].depth).toBe(2);
  });

  it('marks render root for self-triggered components', () => {
    const triggered = createComponentWithParent('Triggered', null, { isSelfTriggered: true });
    const cascaded = createComponentWithParent('Cascaded', triggered.fiber);

    const result = buildRenderTree([triggered, cascaded]);

    expect(result[0].isRenderRoot).toBe(true);
    expect(result[0].children[0].isRenderRoot).toBe(false);
  });

  it('initializes nodes as expanded', () => {
    const comp = createComponentWithParent('App', null);

    const result = buildRenderTree([comp]);

    expect(result[0].isExpanded).toBe(true);
  });

  it('sorts children by timestamp', () => {
    const parent = createComponentWithParent('Parent', null, { timestamp: 1000 });
    const childLate = createComponentWithParent('ChildLate', parent.fiber, { timestamp: 1003 });
    const childEarly = createComponentWithParent('ChildEarly', parent.fiber, { timestamp: 1001 });
    const childMid = createComponentWithParent('ChildMid', parent.fiber, { timestamp: 1002 });

    // Pass in random order
    const result = buildRenderTree([parent, childLate, childEarly, childMid]);

    expect(result[0].children[0].info.componentName).toBe('ChildEarly');
    expect(result[0].children[1].info.componentName).toBe('ChildMid');
    expect(result[0].children[2].info.componentName).toBe('ChildLate');
  });

  it('handles component with non-rendered parent', () => {
    // Create a fiber that points to a parent fiber that is NOT in the rendered components
    const parentFiber = createNamedFiber('NonRenderedParent');
    const child = createComponentWithParent('Child', parentFiber);

    const result = buildRenderTree([child]);

    // Child should become a root since its parent wasn't rendered
    expect(result).toHaveLength(1);
    expect(result[0].info.componentName).toBe('Child');
  });
});

// =============================================================================
// flattenTree
// =============================================================================

describe('flattenTree', () => {
  it('returns empty array for empty input', () => {
    expect(flattenTree([])).toEqual([]);
  });

  it('returns single node for single root', () => {
    const comp = createComponentWithParent('App', null);
    const tree = buildRenderTree([comp]);

    const result = flattenTree(tree);

    expect(result).toHaveLength(1);
    expect(result[0].info.componentName).toBe('App');
  });

  it('flattens tree in depth-first order', () => {
    const grandparent = createComponentWithParent('A', null, { timestamp: 1 });
    const parent1 = createComponentWithParent('B', grandparent.fiber, { timestamp: 2 });
    const parent2 = createComponentWithParent('C', grandparent.fiber, { timestamp: 4 });
    const child1 = createComponentWithParent('D', parent1.fiber, { timestamp: 3 });

    const tree = buildRenderTree([grandparent, parent1, parent2, child1]);
    const result = flattenTree(tree);

    expect(result.map((n) => n.info.componentName)).toEqual(['A', 'B', 'D', 'C']);
  });

  it('respects expansion state - collapsed nodes hide children', () => {
    const parent = createComponentWithParent('Parent', null);
    const child = createComponentWithParent('Child', parent.fiber);

    const tree = buildRenderTree([parent, child]);
    tree[0].isExpanded = false; // Collapse parent

    const result = flattenTree(tree);

    expect(result).toHaveLength(1);
    expect(result[0].info.componentName).toBe('Parent');
  });

  it('respects expansion state - expanded nodes show children', () => {
    const parent = createComponentWithParent('Parent', null);
    const child = createComponentWithParent('Child', parent.fiber);

    const tree = buildRenderTree([parent, child]);
    tree[0].isExpanded = true; // Expanded by default

    const result = flattenTree(tree);

    expect(result).toHaveLength(2);
  });
});

// =============================================================================
// countTreeNodes
// =============================================================================

describe('countTreeNodes', () => {
  it('returns 0 for empty tree', () => {
    expect(countTreeNodes([])).toBe(0);
  });

  it('counts single node', () => {
    const comp = createComponentWithParent('App', null);
    const tree = buildRenderTree([comp]);

    expect(countTreeNodes(tree)).toBe(1);
  });

  it('counts all nodes including collapsed', () => {
    const parent = createComponentWithParent('Parent', null);
    const child = createComponentWithParent('Child', parent.fiber);

    const tree = buildRenderTree([parent, child]);
    tree[0].isExpanded = false; // Collapse parent

    // Should still count child even though collapsed
    expect(countTreeNodes(tree)).toBe(2);
  });

  it('counts deep tree correctly', () => {
    const L0 = createComponentWithParent('L0', null);
    const L1a = createComponentWithParent('L1a', L0.fiber);
    const L1b = createComponentWithParent('L1b', L0.fiber);
    const L2 = createComponentWithParent('L2', L1a.fiber);

    const tree = buildRenderTree([L0, L1a, L1b, L2]);

    expect(countTreeNodes(tree)).toBe(4);
  });
});

// =============================================================================
// findNodeByFiber
// =============================================================================

describe('findNodeByFiber', () => {
  it('returns null for empty tree', () => {
    const fiber = createMockFiber();
    expect(findNodeByFiber([], fiber)).toBeNull();
  });

  it('finds root node by fiber', () => {
    const comp = createComponentWithParent('App', null);
    const tree = buildRenderTree([comp]);

    const result = findNodeByFiber(tree, comp.fiber);

    expect(result).not.toBeNull();
    expect(result!.info.componentName).toBe('App');
  });

  it('finds nested node by fiber', () => {
    const parent = createComponentWithParent('Parent', null);
    const child = createComponentWithParent('Child', parent.fiber);

    const tree = buildRenderTree([parent, child]);
    const result = findNodeByFiber(tree, child.fiber);

    expect(result).not.toBeNull();
    expect(result!.info.componentName).toBe('Child');
  });

  it('finds deeply nested node', () => {
    const L0 = createComponentWithParent('L0', null);
    const L1 = createComponentWithParent('L1', L0.fiber);
    const L2 = createComponentWithParent('L2', L1.fiber);
    const L3 = createComponentWithParent('L3', L2.fiber);

    const tree = buildRenderTree([L0, L1, L2, L3]);
    const result = findNodeByFiber(tree, L3.fiber);

    expect(result).not.toBeNull();
    expect(result!.info.componentName).toBe('L3');
  });

  it('returns null for non-existent fiber', () => {
    const comp = createComponentWithParent('App', null);
    const tree = buildRenderTree([comp]);
    const otherFiber = createMockFiber();

    expect(findNodeByFiber(tree, otherFiber)).toBeNull();
  });
});

// =============================================================================
// toggleNodeExpansion
// =============================================================================

describe('toggleNodeExpansion', () => {
  it('returns false for empty tree', () => {
    const fiber = createMockFiber();
    expect(toggleNodeExpansion([], fiber)).toBe(false);
  });

  it('toggles expanded to collapsed', () => {
    const parent = createComponentWithParent('Parent', null);
    const child = createComponentWithParent('Child', parent.fiber);

    const tree = buildRenderTree([parent, child]);
    expect(tree[0].isExpanded).toBe(true);

    const result = toggleNodeExpansion(tree, parent.fiber);

    expect(result).toBe(true);
    expect(tree[0].isExpanded).toBe(false);
  });

  it('toggles collapsed to expanded', () => {
    const parent = createComponentWithParent('Parent', null);
    const child = createComponentWithParent('Child', parent.fiber);

    const tree = buildRenderTree([parent, child]);
    tree[0].isExpanded = false;

    const result = toggleNodeExpansion(tree, parent.fiber);

    expect(result).toBe(true);
    expect(tree[0].isExpanded).toBe(true);
  });

  it('returns false for node without children', () => {
    const comp = createComponentWithParent('App', null);
    const tree = buildRenderTree([comp]);

    const result = toggleNodeExpansion(tree, comp.fiber);

    expect(result).toBe(false);
  });

  it('returns false for non-existent fiber', () => {
    const comp = createComponentWithParent('App', null);
    const tree = buildRenderTree([comp]);
    const otherFiber = createMockFiber();

    expect(toggleNodeExpansion(tree, otherFiber)).toBe(false);
  });
});

// =============================================================================
// expandAll / collapseAll
// =============================================================================

describe('expandAll', () => {
  it('does nothing for empty tree', () => {
    expect(() => expandAll([])).not.toThrow();
  });

  it('expands all nodes', () => {
    const parent = createComponentWithParent('Parent', null);
    const child = createComponentWithParent('Child', parent.fiber);
    const grandchild = createComponentWithParent('Grandchild', child.fiber);

    const tree = buildRenderTree([parent, child, grandchild]);
    tree[0].isExpanded = false;
    tree[0].children[0].isExpanded = false;

    expandAll(tree);

    expect(tree[0].isExpanded).toBe(true);
    expect(tree[0].children[0].isExpanded).toBe(true);
  });
});

describe('collapseAll', () => {
  it('does nothing for empty tree', () => {
    expect(() => collapseAll([])).not.toThrow();
  });

  it('collapses all nodes', () => {
    const parent = createComponentWithParent('Parent', null);
    const child = createComponentWithParent('Child', parent.fiber);
    const grandchild = createComponentWithParent('Grandchild', child.fiber);

    const tree = buildRenderTree([parent, child, grandchild]);

    collapseAll(tree);

    expect(tree[0].isExpanded).toBe(false);
    expect(tree[0].children[0].isExpanded).toBe(false);
  });
});

// =============================================================================
// getMaxDepth
// =============================================================================

describe('getMaxDepth', () => {
  it('returns 0 for empty tree', () => {
    expect(getMaxDepth([])).toBe(0);
  });

  it('returns 0 for single root', () => {
    const comp = createComponentWithParent('App', null);
    const tree = buildRenderTree([comp]);

    expect(getMaxDepth(tree)).toBe(0);
  });

  it('returns correct max depth for deep tree', () => {
    const L0 = createComponentWithParent('L0', null);
    const L1 = createComponentWithParent('L1', L0.fiber);
    const L2 = createComponentWithParent('L2', L1.fiber);
    const L3 = createComponentWithParent('L3', L2.fiber);

    const tree = buildRenderTree([L0, L1, L2, L3]);

    expect(getMaxDepth(tree)).toBe(3);
  });

  it('returns max depth across multiple branches', () => {
    const root = createComponentWithParent('Root', null);
    const shallowBranch = createComponentWithParent('Shallow', root.fiber);
    const deepBranch = createComponentWithParent('Deep', root.fiber);
    const deeperNode = createComponentWithParent('Deeper', deepBranch.fiber);

    const tree = buildRenderTree([root, shallowBranch, deepBranch, deeperNode]);

    expect(getMaxDepth(tree)).toBe(2);
  });
});
