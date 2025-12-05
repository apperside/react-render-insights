/**
 * Tree Builder - Converts flat render cycle into hierarchical tree structure
 * for visualization of component render hierarchy
 */

import type { ComponentRenderInfo, Fiber } from '../types';

export interface TreeNode {
  info: ComponentRenderInfo;
  children: TreeNode[];
  depth: number;
  isExpanded: boolean;
  /** True if this component triggered the render cascade */
  isRenderRoot: boolean;
}

/**
 * Build a tree structure from a flat list of rendered components
 * Uses fiber parent relationships to establish hierarchy
 */
export function buildRenderTree(components: ComponentRenderInfo[]): TreeNode[] {
  if (components.length === 0) return [];

  // Create a map of fiber to component info for quick lookup
  const fiberToInfo = new Map<Fiber, ComponentRenderInfo>();
  for (const comp of components) {
    fiberToInfo.set(comp.fiber, comp);
  }

  // Create tree nodes for each component
  const nodeMap = new Map<Fiber, TreeNode>();
  for (const comp of components) {
    nodeMap.set(comp.fiber, {
      info: comp,
      children: [],
      depth: 0,
      isExpanded: true,
      isRenderRoot: comp.changes.length > 0 && comp.reRenderReason === 'self',
    });
  }

  // Build parent-child relationships
  const roots: TreeNode[] = [];

  for (const comp of components) {
    const node = nodeMap.get(comp.fiber)!;
    const parentFiber = findRenderedParent(comp.fiber, fiberToInfo);

    if (parentFiber) {
      const parentNode = nodeMap.get(parentFiber);
      if (parentNode) {
        parentNode.children.push(node);
      } else {
        roots.push(node);
      }
    } else {
      roots.push(node);
    }
  }

  // Calculate depths
  calculateDepths(roots, 0);

  // Sort children by render order (timestamp)
  sortChildrenByTimestamp(roots);

  return roots;
}

/**
 * Find the closest parent fiber that is in our rendered components set
 */
function findRenderedParent(
  fiber: Fiber,
  renderedComponents: Map<Fiber, ComponentRenderInfo>
): Fiber | null {
  let current = fiber.return;
  while (current) {
    if (renderedComponents.has(current)) {
      return current;
    }
    current = current.return;
  }
  return null;
}

/**
 * Calculate depth for each node in the tree
 */
function calculateDepths(nodes: TreeNode[], depth: number): void {
  for (const node of nodes) {
    node.depth = depth;
    calculateDepths(node.children, depth + 1);
  }
}

/**
 * Sort children by timestamp to maintain render order
 */
function sortChildrenByTimestamp(nodes: TreeNode[]): void {
  for (const node of nodes) {
    node.children.sort((a, b) => a.info.timestamp - b.info.timestamp);
    sortChildrenByTimestamp(node.children);
  }
}

/**
 * Flatten tree into array for rendering, respecting expansion state
 */
export function flattenTree(roots: TreeNode[]): TreeNode[] {
  const result: TreeNode[] = [];

  function traverse(nodes: TreeNode[]): void {
    for (const node of nodes) {
      result.push(node);
      if (node.isExpanded && node.children.length > 0) {
        traverse(node.children);
      }
    }
  }

  traverse(roots);
  return result;
}

/**
 * Count total nodes in tree (including collapsed)
 */
export function countTreeNodes(roots: TreeNode[]): number {
  let count = 0;
  function traverse(nodes: TreeNode[]): void {
    for (const node of nodes) {
      count++;
      traverse(node.children);
    }
  }
  traverse(roots);
  return count;
}

/**
 * Find a node by its fiber in the tree
 */
export function findNodeByFiber(roots: TreeNode[], fiber: Fiber): TreeNode | null {
  for (const root of roots) {
    if (root.info.fiber === fiber) return root;
    const found = findNodeByFiber(root.children, fiber);
    if (found) return found;
  }
  return null;
}

/**
 * Toggle expansion state of a node
 */
export function toggleNodeExpansion(roots: TreeNode[], fiber: Fiber): boolean {
  const node = findNodeByFiber(roots, fiber);
  if (node && node.children.length > 0) {
    node.isExpanded = !node.isExpanded;
    return true;
  }
  return false;
}

/**
 * Expand all nodes in tree
 */
export function expandAll(roots: TreeNode[]): void {
  for (const root of roots) {
    root.isExpanded = true;
    expandAll(root.children);
  }
}

/**
 * Collapse all nodes in tree
 */
export function collapseAll(roots: TreeNode[]): void {
  for (const root of roots) {
    root.isExpanded = false;
    collapseAll(root.children);
  }
}

/**
 * Get max depth in tree
 */
export function getMaxDepth(roots: TreeNode[]): number {
  let maxDepth = 0;
  function traverse(nodes: TreeNode[]): void {
    for (const node of nodes) {
      maxDepth = Math.max(maxDepth, node.depth);
      traverse(node.children);
    }
  }
  traverse(roots);
  return maxDepth;
}
