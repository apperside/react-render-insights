/**
 * Tree Builder - Converts flat render cycle into hierarchical tree structure
 * for visualization of component render hierarchy
 */

import type { ComponentRenderInfo, ComponentTypeLike, Fiber } from '../types';

export interface TreeNode {
  info: ComponentRenderInfo;
  children: TreeNode[];
  depth: number;
  isExpanded: boolean;
  /** True if this component triggered the render cascade */
  isRenderRoot: boolean;
  /** True if this component actually rendered in the current cycle (for full tree mode) */
  didRender?: boolean;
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

/**
 * React fiber tags for function and class components.
 * These are the only fiber types we want to show in the full tree.
 * See: https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactWorkTags.js
 */
const FUNCTION_COMPONENT = 0;
const CLASS_COMPONENT = 1;
const FORWARD_REF = 11;
const SIMPLE_MEMO_COMPONENT = 15;
const MEMO_COMPONENT = 14;

const COMPONENT_FIBER_TAGS = new Set([
  FUNCTION_COMPONENT,
  CLASS_COMPONENT,
  FORWARD_REF,
  SIMPLE_MEMO_COMPONENT,
  MEMO_COMPONENT,
]);

/**
 * Check if a fiber represents a user-visible component (function/class/memo/forwardRef)
 */
function isComponentFiber(fiber: Fiber): boolean {
  return COMPONENT_FIBER_TAGS.has(fiber.tag);
}

/**
 * Get a display name for a fiber
 */
function getFiberDisplayName(fiber: Fiber): string {
  const type = fiber.type;
  if (!type) return 'Unknown';

  if (typeof type === 'string') return type;
  const named = type as ComponentTypeLike;
  if (typeof type === 'function') return named.displayName || named.name || 'Anonymous';
  // ForwardRef / Memo wrappers
  if (named.displayName) return named.displayName;
  if (named.render && (named.render.displayName || named.render.name)) {
    return named.render.displayName || named.render.name || 'Anonymous';
  }
  if (named.type && (named.type.displayName || named.type.name)) {
    return named.type.displayName || named.type.name || 'Anonymous';
  }
  return 'Anonymous';
}

/**
 * Walk up the fiber tree from any fiber to find the fiber root
 */
export function findFiberRoot(fiber: Fiber): Fiber {
  let current = fiber;
  while (current.return) {
    current = current.return;
  }
  return current;
}

/**
 * Create a placeholder ComponentRenderInfo for fibers that didn't render
 */
function createPlaceholderInfo(fiber: Fiber): ComponentRenderInfo {
  return {
    fiber,
    componentName: getFiberDisplayName(fiber),
    changes: [],
    renderCount: 0,
    timestamp: 0,
  };
}

/**
 * Build the full fiber tree starting from root, showing all components.
 * Components that rendered in the current cycle are marked with didRender: true.
 * Non-rendered components get placeholder info and didRender: false.
 */
export function buildFullFiberTree(components: ComponentRenderInfo[]): TreeNode[] {
  if (components.length === 0) return [];

  // Build lookup set of rendered fibers
  const renderedFiberMap = new Map<Fiber, ComponentRenderInfo>();
  for (const comp of components) {
    renderedFiberMap.set(comp.fiber, comp);
  }

  // Find the fiber root by walking up from the first rendered component
  const rootFiber = findFiberRoot(components[0].fiber);

  // Walk the fiber tree using child/sibling, collecting only component fibers
  const roots: TreeNode[] = [];

  function walkFiber(fiber: Fiber | null, parentNode: TreeNode | null): void {
    if (!fiber) return;

    if (isComponentFiber(fiber)) {
      const renderedInfo = renderedFiberMap.get(fiber);
      const info = renderedInfo || createPlaceholderInfo(fiber);
      const didRender = renderedFiberMap.has(fiber);

      const node: TreeNode = {
        info,
        children: [],
        depth: 0,
        isExpanded: true,
        isRenderRoot: didRender && info.changes.length > 0 && info.reRenderReason === 'self',
        didRender,
      };

      if (parentNode) {
        parentNode.children.push(node);
      } else {
        roots.push(node);
      }

      // Walk children with this node as parent
      walkFiber(fiber.child, node);
    } else {
      // Not a component fiber — walk children but keep same parent
      walkFiber(fiber.child, parentNode);
    }

    // Always walk siblings at the same parent level
    walkFiber(fiber.sibling, parentNode);
  }

  walkFiber(rootFiber.child || rootFiber, null);

  // Calculate depths
  calculateDepths(roots, 0);

  return roots;
}
