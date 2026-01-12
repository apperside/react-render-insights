import type { ComponentRenderInfo, Fiber } from '../types';
import { extractHooks } from '../hook-tracker';
import { getPrivateStorage } from '../private-storage';
import { DebugToolbar } from './toolbar';
import { ComponentOverlay } from './overlay';
import { VirtualList } from './virtual-list';
import {
  renderInspectorEmpty,
  renderInspectorMain,
  renderTreeView,
  renderTreeNode,
  renderCommitBarChart,
  formatShortValue,
  type InspectorMainData,
  type TreeViewData,
  type TreeNodeData,
  type CommitBarData,
} from './template-engine';
import {
  buildRenderTree,
  flattenTree,
  countTreeNodes,
  toggleNodeExpansion,
  expandAll,
  collapseAll,
  findNodeByFiber,
  type TreeNode,
} from './tree-builder';
// Extracted modules
import {
  buildComponentDetailsHtml,
  getChangeDescription,
} from './inspector/index';
import { escapeHtml } from './shared-utils';
import { handleSimpleAction, isComplexAction, type InspectorActions } from './inspector/event-handlers';
import type { FilterKey } from './inspector/state/types';

/** Height of each component item in pixels (used for virtual scroll calculations) */
const COMPONENT_ITEM_HEIGHT = 52;

export class HookInspector implements InspectorActions {
  private container: HTMLElement | null = null;
  private visible = false;
  private currentInfo: ComponentRenderInfo | null = null;
  private toolbar?: DebugToolbar;
  private overlay?: ComponentOverlay;
  private renderCycle: ComponentRenderInfo[] = [];
  private renderCycleCount = 0;
  private renderCycleHistory: ComponentRenderInfo[][] = [];
  private currentCycleIndex = 0;
  private readonly MAX_HISTORY_SIZE = 10;
  private pickedMode = false; // True when showing a single picked component
  private pickedComponentInfo: ComponentRenderInfo | null = null; // Stored picked component
  private savedRenderCycle: ComponentRenderInfo[] = []; // Saved render cycle before picking
  private savedCurrentInfo: ComponentRenderInfo | null = null; // Saved selection before picking
  private showBailedOut = false; // Toggle for showing bailed-out components
  private showInternalHooks = false; // Toggle for showing library/internal hooks (those without source info)
  private showInternalContexts = false; // Toggle for showing library/internal contexts
  private bailedOutComponents: ComponentRenderInfo[] = []; // Components that bailed out
  private bailedOutHistory: ComponentRenderInfo[][] = []; // History of bailed-out components per cycle

  // Virtual list for component list
  private componentList: VirtualList<ComponentRenderInfo> | null = null;
  private listContainerEl: HTMLElement | null = null;
  private detailsContainerEl: HTMLElement | null = null;
  private lastPickedMode: boolean | null = null;

  // View mode: 'list' or 'tree'
  private viewMode: 'list' | 'tree' = 'tree'; // Default to tree view
  private lastViewMode: 'list' | 'tree' | null = null; // Track view mode changes
  private treeRoots: TreeNode[] = [];
  private fiberIndexMap: Map<number, Fiber> = new Map(); // Map index to fiber for tree node actions

  public setToolbar(toolbar: DebugToolbar): void {
    this.toolbar = toolbar;
  }

  public setOverlay(overlay: ComponentOverlay): void {
    this.overlay = overlay;
  }

  public toggle(): void {
    this.visible = !this.visible;

    if (this.visible) {
      this.show();
    } else {
      this.hide();
    }
  }

  public show(): void {
    this.visible = true;

    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'rri-inspector';
      document.body.appendChild(this.container);
      this.attachEventListeners();
    }

    this.render();
  }

  public hide(): void {
    this.visible = false;
    this.pickedMode = false;
    this.destroyVirtualList();
    this.container?.remove();
    this.container = null;
    this.listContainerEl = null;
    this.detailsContainerEl = null;
    this.lastPickedMode = null;
  }

  private destroyVirtualList(): void {
    if (this.componentList) {
      this.componentList.destroy();
      this.componentList = null;
    }
  }

  /**
   * Show a single picked component in the inspector
   * Used by the DOM picker feature - preserves render history
   */
  public showPickedComponent(info: ComponentRenderInfo): void {
    // Save current state before entering picked mode (only if not already in picked mode)
    if (!this.pickedMode) {
      this.savedRenderCycle = this.renderCycle;
      this.savedCurrentInfo = this.currentInfo;
    }

    this.pickedMode = true;
    this.pickedComponentInfo = info;
    this.currentInfo = info;

    // Show the inspector if not already visible
    if (!this.visible) {
      this.show();
    } else {
      this.render();
    }

    this.scrollToComponentDetails();
  }

  /**
   * Exit picked mode and restore previous render cycle view
   */
  public exitPickedMode(): void {
    if (!this.pickedMode) return;

    this.pickedMode = false;
    this.pickedComponentInfo = null;

    // Restore previous state
    this.renderCycle = this.savedRenderCycle;
    this.currentInfo = this.savedCurrentInfo;

    if (this.visible) {
      this.render();
    }
  }

  public update(info: ComponentRenderInfo | null): void {
    this.currentInfo = info;
    if (this.visible) {
      this.render();
    }
  }

  public updateRenderCycle(
    cycle: ComponentRenderInfo[],
    cycleCount: number,
    bailedOut: ComponentRenderInfo[] = []
  ): void {
    console.log('[RRI] updateRenderCycle called:', {
      cycleLength: cycle.length,
      cycleCount,
      bailedOutLength: bailedOut.length,
      visible: this.visible,
      pickedMode: this.pickedMode,
    });
    // If in picked mode, update the saved state instead of the current view
    if (this.pickedMode) {
      if (cycle.length === 0 && bailedOut.length === 0) {
        // Clear operation - also clear saved state
        this.savedRenderCycle = [];
        this.savedCurrentInfo = null;
        this.renderCycleHistory = [];
        this.bailedOutHistory = [];
      } else {
        // Update history and saved state
        this.renderCycleHistory.push([...cycle]);
        this.bailedOutHistory.push([...bailedOut]);
        if (this.renderCycleHistory.length > this.MAX_HISTORY_SIZE) {
          this.renderCycleHistory.shift();
          this.bailedOutHistory.shift();
        }
        this.savedRenderCycle = cycle;
        this.currentCycleIndex = this.renderCycleHistory.length - 1;
        // Auto-select first component in saved state if none selected
        if (!this.savedCurrentInfo && cycle.length > 0) {
          this.savedCurrentInfo = cycle[0];
        }
      }
      this.renderCycleCount = cycleCount;
      this.bailedOutComponents = bailedOut;
      return; // Don't re-render - stay in picked mode
    }

    // If cycle is empty (clear operation), reset history
    if (cycle.length === 0 && bailedOut.length === 0) {
      this.renderCycleHistory = [];
      this.bailedOutHistory = [];
      this.currentCycleIndex = 0;
      this.renderCycle = [];
      this.bailedOutComponents = [];
      this.renderCycleCount = 0;
      this.currentInfo = null;
      // Reset tree state
      this.treeRoots = [];
      this.fiberIndexMap.clear();
      if (this.visible) {
        this.renderFull(); // Force full render on clear
      }
      return;
    }

    // ALWAYS add each render cycle to history (no deduplication)
    // Users want to see each individual render, even if same components
    this.renderCycleHistory.push([...cycle]);
    this.bailedOutHistory.push([...bailedOut]);
    if (this.renderCycleHistory.length > this.MAX_HISTORY_SIZE) {
      this.renderCycleHistory.shift(); // Remove oldest
      this.bailedOutHistory.shift();
    }
    this.currentCycleIndex = this.renderCycleHistory.length - 1;

    this.renderCycle = cycle;
    this.bailedOutComponents = bailedOut;
    this.renderCycleCount = cycleCount;

    // Auto-select first component if none selected
    if (cycle.length > 0 && !this.currentInfo) {
      this.currentInfo = cycle[0];
    } else if (cycle.length === 0) {
      // Clear selection when no components in cycle
      this.currentInfo = null;
    }

    if (this.visible) {
      this.render();
    }
  }

  public navigateToCycle(index: number): void {
    console.log('[RRI] navigateToCycle called:', {
      requestedIndex: index,
      currentCycleIndex: this.currentCycleIndex,
      historyLength: this.renderCycleHistory.length,
    });
    if (index < 0 || index >= this.renderCycleHistory.length || index === this.currentCycleIndex) {
      console.log('[RRI] navigateToCycle early return - index invalid or same as current');
      return;
    }
    this.currentCycleIndex = index;
    this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
    this.bailedOutComponents = this.bailedOutHistory[this.currentCycleIndex] || [];
    this.currentInfo = this.renderCycle.length > 0 ? this.renderCycle[0] : null;
    if (this.visible) {
      this.renderFull();
    }
  }

  public navigateToPreviousCycle(): void {
    this.navigateToCycle(this.currentCycleIndex - 1);
  }

  public navigateToNextCycle(): void {
    this.navigateToCycle(this.currentCycleIndex + 1);
  }

  public navigateToLatestCycle(): void {
    this.navigateToCycle(this.renderCycleHistory.length - 1);
  }

  /**
   * Smoothly scroll to the component details section
   */
  private scrollToComponentDetails(): void {
    setTimeout(() => {
      document.getElementById('rri-component-details')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 10);
  }

  /**
   * Toggle a filter setting
   * Generic method replacing individual toggle methods
   */
  public toggleFilter(key: FilterKey): void {
    this[key] = !this[key];
    this.render();
  }

  public switchViewMode(mode: 'list' | 'tree'): void {
    if (this.viewMode === mode) return;
    this.viewMode = mode;
    this.render();
  }

  private selectTreeNode(fiberIndex: number): void {
    const fiber = this.fiberIndexMap.get(fiberIndex);
    if (!fiber) return;

    // Save tree scroll position before re-render
    const treeScroll = this.container?.querySelector('.rri-tree-scroll');
    const scrollTop = treeScroll?.scrollTop || 0;

    // Find component info for this fiber
    const displayComponents = this.getDisplayComponents();
    const info = displayComponents.find(c => c.fiber === fiber);
    if (info) {
      this.currentInfo = info;
      this.render();

      // Restore tree scroll position after re-render
      const newTreeScroll = this.container?.querySelector('.rri-tree-scroll');
      if (newTreeScroll) {
        newTreeScroll.scrollTop = scrollTop;
      }

      this.scrollToComponentDetails();
    }
  }

  private toggleTreeNode(fiberIndex: number): void {
    const fiber = this.fiberIndexMap.get(fiberIndex);
    if (!fiber) return;

    toggleNodeExpansion(this.treeRoots, fiber);
    this.renderTreeViewOnly();
  }

  public expandAllTreeNodes(): void {
    expandAll(this.treeRoots);
    this.renderTreeViewOnly();
  }

  public collapseAllTreeNodes(): void {
    collapseAll(this.treeRoots);
    this.renderTreeViewOnly();
  }

  /**
   * Re-render only the tree view content (for expand/collapse without full rebuild)
   */
  private renderTreeViewOnly(): void {
    if (!this.container || this.viewMode !== 'tree') return;

    const treeScroll = this.container.querySelector('.rri-tree-scroll');
    if (!treeScroll) return;

    const displayComponents = this.getDisplayComponents();
    const selectedInfo = this.currentInfo || (displayComponents.length > 0 ? displayComponents[0] : null);

    // Flatten tree respecting expansion state
    const flatNodes = flattenTree(this.treeRoots);
    const treeNodesHtml = this.renderTreeNodes(flatNodes, selectedInfo);

    treeScroll.innerHTML = treeNodesHtml;
  }

  private attachEventListeners(): void {
    if (!this.container) return;

    // Event delegation for all clicks
    this.container.addEventListener('click', this.handleClick);

    // Mouse events for hover highlighting
    this.container.addEventListener('mouseenter', this.handleMouseEnter, true);
    this.container.addEventListener('mouseleave', this.handleMouseLeave, true);
  }

  private handleClick = (e: Event): void => {
    const target = e.target as HTMLElement;
    const actionElement = target.closest('[data-action]');
    if (!actionElement) return;

    const action = actionElement.getAttribute('data-action');
    if (!action) return;

    console.log('[RRI] handleClick action:', action);

    // Try simple action handlers first (no element data needed)
    if (handleSimpleAction(action, this)) {
      return;
    }

    // Handle complex actions that need element data
    if (isComplexAction(action)) {
      switch (action) {
        case 'select-tree-node': {
          const fiberIdx = parseInt(actionElement.getAttribute('data-fiber-index') || '-1', 10);
          this.selectTreeNode(fiberIdx);
          break;
        }
        case 'toggle-tree-node': {
          e.stopPropagation();
          const fiberIdx = parseInt(actionElement.getAttribute('data-fiber-index') || '-1', 10);
          this.toggleTreeNode(fiberIdx);
          break;
        }
        case 'select-component': {
          const index = parseInt(actionElement.getAttribute('data-index') || '0', 10);
          this.currentInfo = this.renderCycle[index] || null;
          this.render();
          this.scrollToComponentDetails();
          break;
        }
        case 'open-source': {
          const file = actionElement.getAttribute('data-file');
          const line = parseInt(actionElement.getAttribute('data-line') || '1', 10);
          if (file) {
            e.stopPropagation();
            this.openInIDE(file, line);
          }
          break;
        }
        case 'select-cycle': {
          const cycleIdx = parseInt(actionElement.getAttribute('data-cycle-index') || '-1', 10);
          if (cycleIdx >= 0) {
            this.navigateToCycle(cycleIdx);
          }
          break;
        }
      }
    }
  };

  private handleMouseEnter = (e: Event): void => {
    const target = e.target as HTMLElement;

    // Handle list view items
    const componentItem = target.closest('.rri-component-item');
    if (componentItem) {
      const index = parseInt(componentItem.getAttribute('data-index') || '-1', 10);
      if (index >= 0 && this.overlay) {
        this.overlay.hoverHighlight(this.renderCycle[index]);
      }
      return;
    }

    // Handle tree view nodes
    const treeNode = target.closest('.rri-tree-node');
    if (treeNode) {
      const fiberIndex = parseInt(treeNode.getAttribute('data-fiber-index') || '-1', 10);
      if (fiberIndex >= 0 && this.overlay) {
        const fiber = this.fiberIndexMap.get(fiberIndex);
        // [RRI Debug] Diagnostic logging for hover highlighting
        console.log('[RRI Debug] handleMouseEnter - fiberIndex:', fiberIndex);
        console.log('[RRI Debug] handleMouseEnter - fiber found:', !!fiber);
        if (fiber) {
          console.log('[RRI Debug] handleMouseEnter - fiber type:', (fiber.type as any)?.name || fiber.type);
          console.log('[RRI Debug] handleMouseEnter - fiber._debugSource:', (fiber as any)._debugSource);
          console.log('[RRI Debug] handleMouseEnter - fiber.child:', fiber.child);
          console.log('[RRI Debug] handleMouseEnter - fiber.stateNode:', fiber.stateNode);
          const displayComponents = this.getDisplayComponents();
          const info = displayComponents.find(c => c.fiber === fiber);
          console.log('[RRI Debug] handleMouseEnter - info found:', !!info, info?.componentName);
          if (info) {
            this.overlay.hoverHighlight(info);
          }
        }
      }
    }
  };

  private handleMouseLeave = (e: Event): void => {
    const target = e.target as HTMLElement;
    const componentItem = target.closest('.rri-component-item');
    const treeNode = target.closest('.rri-tree-node');
    if (!componentItem && !treeNode) return;

    this.overlay?.removeHoverHighlight();
  };

  private render(): void {
    if (!this.container) return;

    // Check if we need a full re-render (structure change)
    const needsFullRender = this.needsFullRender();

    if (needsFullRender) {
      this.renderFull();
      return;
    }

    // Incremental update - update header, list, and details
    this.updateHeader();
    this.updateComponentList();
    this.updateDetails();
  }

  /**
   * Check if we need to do a full re-render (e.g., mode change, empty state change)
   */
  private needsFullRender(): boolean {
    // First render or picked mode changed
    if (this.lastPickedMode === null || this.pickedMode !== this.lastPickedMode) {
      return true;
    }
    // View mode changed (list <-> tree)
    if (this.lastViewMode === null || this.viewMode !== this.lastViewMode) {
      return true;
    }
    // Tree view always needs full render when data changes (tree structure must be rebuilt)
    if (this.viewMode === 'tree') {
      return true;
    }
    // Structure doesn't exist yet
    if (!this.listContainerEl && !this.pickedMode && this.viewMode === 'list') {
      return true;
    }
    // Went from having items to empty or vice versa
    if (this.renderCycle.length === 0 && this.listContainerEl) {
      return true;
    }
    return false;
  }

  /**
   * Full re-render - rebuilds the entire inspector structure
   */
  private renderFull(): void {
    if (!this.container) return;

    // Clean up existing virtual list
    this.destroyVirtualList();
    this.listContainerEl = null;
    this.detailsContainerEl = null;

    // Track mode for next render
    this.lastPickedMode = this.pickedMode;
    this.lastViewMode = this.viewMode;

    // In picked mode, show the picked component
    if (this.pickedMode && this.pickedComponentInfo) {
      const hooks = extractHooks(this.pickedComponentInfo.fiber);
      const componentDetailsHtml = this.buildComponentDetailsHtmlWrapper(this.pickedComponentInfo, hooks);

      const data: InspectorMainData = {
        canGoPrevious: false,
        canGoNext: false,
        isViewingHistory: false,
        currentCycleIndex: 0,
        historyLength: 0,
        renderCycleCount: 0,
        selectedInfo: true,
        componentListHtml: '',
        componentDetailsHtml,
        commitBarChartHtml: '',
        pickedMode: true,
        showBailedOut: this.showBailedOut,
        bailedOutCount: 0,
        viewMode: this.viewMode,
      };

      this.container.innerHTML = renderInspectorMain(data);
      this.detailsContainerEl = this.container.querySelector('.rri-details-container');
      return;
    }

    // Normal render cycle mode - empty state
    if (this.renderCycle.length === 0) {
      this.container.innerHTML = renderInspectorEmpty();
      return;
    }

    // Normal render cycle mode with components
    const canGoPrevious = this.renderCycleHistory.length > 1 && this.currentCycleIndex > 0;
    const canGoNext = this.renderCycleHistory.length > 1 && this.currentCycleIndex < this.renderCycleHistory.length - 1;
    const isViewingHistory = this.renderCycleHistory.length > 1;
    const displayComponents = this.getDisplayComponents();
    const selectedInfo = this.currentInfo || displayComponents[0];
    const hooks = selectedInfo ? extractHooks(selectedInfo.fiber) : [];
    const componentDetailsHtml = selectedInfo ? this.buildComponentDetailsHtmlWrapper(selectedInfo, hooks) : '';

    // Build component list HTML based on view mode
    let componentListHtml: string;
    if (this.viewMode === 'tree') {
      componentListHtml = this.buildTreeViewHtml(displayComponents, selectedInfo);
    } else {
      componentListHtml = `<div class="rri-virtual-list-container" data-component-count="${displayComponents.length}"></div>`;
    }

    // Build commit bar chart HTML
    const commitBarChartHtml = this.buildCommitBarChartHtml();

    // Render structure
    const data: InspectorMainData = {
      canGoPrevious,
      canGoNext,
      isViewingHistory,
      currentCycleIndex: this.currentCycleIndex,
      historyLength: this.renderCycleHistory.length,
      renderCycleCount: this.renderCycleCount,
      selectedInfo: !!selectedInfo,
      componentListHtml,
      componentDetailsHtml,
      commitBarChartHtml,
      pickedMode: false,
      showBailedOut: this.showBailedOut,
      bailedOutCount: this.bailedOutComponents.length,
      viewMode: this.viewMode,
    };

    this.container.innerHTML = renderInspectorMain(data);

    // Get references to containers
    this.listContainerEl = this.container.querySelector('.rri-virtual-list-container');
    this.detailsContainerEl = this.container.querySelector('.rri-details-container');

    // Initialize virtual list only in list mode
    if (this.viewMode === 'list' && this.listContainerEl) {
      this.initVirtualList();
    }
  }

  /**
   * Get the list of components to display (rendered + optionally bailed out)
   */
  private getDisplayComponents(): ComponentRenderInfo[] {
    if (this.showBailedOut) {
      return [...this.renderCycle, ...this.bailedOutComponents];
    }
    return this.renderCycle;
  }

  /**
   * Build the commit bar chart HTML showing render history
   */
  private buildCommitBarChartHtml(): string {
    if (this.renderCycleHistory.length === 0) {
      return '';
    }

    // Calculate max component count for normalization
    const maxComponents = Math.max(
      ...this.renderCycleHistory.map(cycle => cycle.length),
      1 // Prevent division by zero
    );

    // Build bar data for each cycle
    const cycles: CommitBarData[] = this.renderCycleHistory.map((cycle, index) => {
      const componentCount = cycle.length;
      // Height as percentage of max (minimum 15% to be visible)
      const heightPercent = Math.max(15, (componentCount / maxComponents) * 100);

      // Color based on component count (green for few, yellow for medium, orange/red for many)
      // Using relative scale: < 25% of max = green, 25-50% = yellow, > 50% = orange/red
      const ratio = componentCount / maxComponents;
      let color: string;
      if (ratio < 0.25) {
        color = '#4ade80'; // Green
      } else if (ratio < 0.5) {
        color = '#facc15'; // Yellow
      } else if (ratio < 0.75) {
        color = '#fb923c'; // Orange
      } else {
        color = '#f87171'; // Red
      }

      return {
        componentCount,
        heightPercent,
        color,
        isSelected: index === this.currentCycleIndex,
      };
    });

    return renderCommitBarChart({ cycles });
  }

  /**
   * Initialize the virtual list component
   */
  private initVirtualList(): void {
    if (!this.listContainerEl) return;

    const displayComponents = this.getDisplayComponents();
    const renderedCount = this.renderCycle.length;
    const bailedOutCount = this.bailedOutComponents.length;

    let headerText = `${renderedCount} component${renderedCount !== 1 ? 's' : ''} rendered`;
    if (this.showBailedOut && bailedOutCount > 0) {
      headerText += ` + ${bailedOutCount} bailed out`;
    }

    this.componentList = new VirtualList<ComponentRenderInfo>({
      container: this.listContainerEl,
      itemHeight: COMPONENT_ITEM_HEIGHT,
      bufferSize: 5,
      headerHtml: `<div class="rri-section-title">${headerText}</div>`,
      renderItem: (comp, index) => this.renderComponentItem(comp, index),
      onItemClick: (comp, index, e) => this.handleComponentItemClick(comp, index, e),
      onItemMouseEnter: (comp) => this.overlay?.hoverHighlight(comp),
      onItemMouseLeave: () => this.overlay?.removeHoverHighlight(),
    });

    this.componentList.setItems(displayComponents);
  }

  /**
   * Build tree view HTML for the component hierarchy
   */
  private buildTreeViewHtml(
    components: ComponentRenderInfo[],
    selectedInfo: ComponentRenderInfo | null
  ): string {
    // Build tree structure
    this.treeRoots = buildRenderTree(components);
    const nodeCount = countTreeNodes(this.treeRoots);

    // Build fiber index map for event handling
    this.fiberIndexMap.clear();
    let fiberIndex = 0;
    const assignFiberIndices = (nodes: TreeNode[]): void => {
      for (const node of nodes) {
        this.fiberIndexMap.set(fiberIndex++, node.info.fiber);
        assignFiberIndices(node.children);
      }
    };
    assignFiberIndices(this.treeRoots);

    // Flatten tree respecting expansion state
    const flatNodes = flattenTree(this.treeRoots);

    // Track parent path for guide rendering
    const treeNodesHtml = this.renderTreeNodes(flatNodes, selectedInfo);

    const data: TreeViewData = {
      nodeCount,
      treeNodesHtml,
    };

    return renderTreeView(data);
  }

  /**
   * Render flattened tree nodes to HTML
   */
  private renderTreeNodes(
    flatNodes: TreeNode[],
    selectedInfo: ComponentRenderInfo | null
  ): string {
    // Track ancestry for guide lines
    const activeParents: boolean[] = [];

    return flatNodes.map((node) => {
      const fiberIndex = this.getFiberIndex(node.info.fiber);

      // Calculate guides (vertical lines showing ancestry)
      const guides: string[] = [];
      for (let i = 0; i < node.depth; i++) {
        if (i < activeParents.length && activeParents[i]) {
          guides.push('');
        } else {
          guides.push('rri-tree-guide-empty');
        }
      }

      // Update active parents for next nodes
      // If this node has siblings after it, keep the line active
      const parentNode = this.findParentInTree(this.treeRoots, node.info.fiber);
      if (parentNode) {
        const siblingIndex = parentNode.children.indexOf(node);
        const isLastSibling = siblingIndex === parentNode.children.length - 1;
        while (activeParents.length <= node.depth) {
          activeParents.push(false);
        }
        activeParents[node.depth - 1] = !isLastSibling;
      }

      // Build change badges
      const changeBadges: Array<{ class: string; label: string }> = [];
      const changeTypes = new Set(node.info.changes.map(c => c.type));
      if (changeTypes.has('hook')) {
        changeBadges.push({ class: 'rri-tree-badge-hook', label: 'HOOK' });
      }
      if (changeTypes.has('props')) {
        changeBadges.push({ class: 'rri-tree-badge-props', label: 'PROPS' });
      }
      if (changeTypes.has('parent') || (node.info.didWork === false && node.info.changes.length === 0)) {
        changeBadges.push({ class: 'rri-tree-badge-parent', label: 'PARENT' });
      }

      // Count total descendants (not just direct children)
      const childCount = this.countDescendants(node);

      // Get change summary
      const changeSummary = node.info.isBailedOut
        ? 'Skipped (memoized)'
        : this.getShortChangeDescription(node.info);

      const data: TreeNodeData = {
        fiberIndex,
        componentName: node.info.componentName.split(' (')[0], // Strip parent context
        isSelected: selectedInfo === node.info,
        isExpanded: node.isExpanded,
        isRenderRoot: node.isRenderRoot,
        isBailedOut: node.info.isBailedOut === true,
        hasChildren: node.children.length > 0,
        childCount,
        guides,
        changeBadges,
        changeCount: node.info.changes.length,
        changeSummary,
      };

      return renderTreeNode(data);
    }).join('');
  }

  /**
   * Get fiber index from map
   */
  private getFiberIndex(fiber: Fiber): number {
    for (const [idx, f] of this.fiberIndexMap.entries()) {
      if (f === fiber) return idx;
    }
    return -1;
  }

  /**
   * Find parent node in tree
   */
  private findParentInTree(roots: TreeNode[], targetFiber: Fiber): TreeNode | null {
    for (const root of roots) {
      // Check if target is a direct child of this root
      for (const child of root.children) {
        if (child.info.fiber === targetFiber) {
          return root;
        }
      }
      // Recursively search in children
      for (const child of root.children) {
        const found = this.findParentInTree([child], targetFiber);
        if (found) return found;
      }
    }
    return null;
  }

  /**
   * Count all descendants of a node
   */
  private countDescendants(node: TreeNode): number {
    let count = node.children.length;
    for (const child of node.children) {
      count += this.countDescendants(child);
    }
    return count;
  }

  /**
   * Get short change description for tree view
   */
  private getShortChangeDescription(info: ComponentRenderInfo): string {
    if (info.changes.length === 0) {
      return info.didWork === false ? 'Parent re-rendered' : '';
    }

    const parts: string[] = [];
    for (const change of info.changes) {
      if (change.type === 'hook' && change.hookName) {
        parts.push(change.hookName);
      } else if (change.type === 'props' && change.propName) {
        parts.push(change.propName);
      }
    }

    if (parts.length === 0) {
      return `${info.changes.length} change${info.changes.length > 1 ? 's' : ''}`;
    }

    if (parts.length <= 2) {
      return parts.join(', ');
    }

    return `${parts.slice(0, 2).join(', ')} +${parts.length - 2}`;
  }

  /**
   * Render a single component item for the virtual list
   */
  private renderComponentItem(comp: ComponentRenderInfo, index: number): string {
    const isSelected = this.currentInfo === comp;
    const isBailedOut = comp.isBailedOut === true;
    const changeDesc = getChangeDescription(comp.changes, comp);
    const changeCount = comp.changes.length;
    const hasChanges = changeCount > 0;

    // Build change details string
    const changeDetails = comp.changes.map(c => {
      if (c.type === 'hook' && c.hookName) return `🔄 ${c.hookName}`;
      if (c.type === 'props' && c.propName) return `📦 ${c.propName}`;
      if (c.type === 'state') return '🔄 State';
      if (c.type === 'context') return '🌐 Context';
      return `🔄 ${c.type}`;
    }).join(', ');

    const selectedClass = isSelected ? 'rri-component-selected' : '';
    const changesClass = hasChanges ? 'rri-component-has-changes' : 'rri-component-no-changes';
    const bailedOutClass = isBailedOut ? 'rri-component-bailed-out' : '';

    return `
      <div class="rri-component-item ${selectedClass} ${changesClass} ${bailedOutClass}" data-action="select-component" data-index="${index}">
        <div class="rri-component-name">
          ${isBailedOut ? '⏭️' : (isSelected ? '▼' : '▶')} ${escapeHtml(comp.componentName)}
          ${isSelected ? '<span class="rri-selected-badge">SELECTED</span>' : ''}
          ${isBailedOut ? '<span class="rri-bailed-out-badge">BAILED OUT</span>' : ''}
          ${hasChanges && !isBailedOut ? `<span class="rri-change-count">${changeCount}</span>` : ''}
        </div>
        <div class="rri-component-change">
          ${isBailedOut ? 'Skipped (memoized/bailed out)' : escapeHtml(changeDesc)}
          ${comp.changes.length > 0 && !isBailedOut ? `<div style="font-size: 10px; color: #718096; margin-top: 2px;">${escapeHtml(changeDetails)}</div>` : ''}
          ${comp.didWork === false && comp.changes.length === 0 && !isBailedOut ? '<div style="font-size: 10px; color: #718096; margin-top: 2px;">Re-rendered due to parent changes</div>' : ''}
        </div>
      </div>
    `;
  }

  /**
   * Handle component item click from virtual list
   */
  private handleComponentItemClick(comp: ComponentRenderInfo, index: number, e: Event): void {
    this.currentInfo = comp;
    this.updateDetails();
    // Re-render the list to update selection state
    this.componentList?.refresh();
    this.scrollToComponentDetails();
  }

  /**
   * Update header (for incremental updates)
   * Updates cycle count, navigation buttons, and bailout toggle
   */
  private updateHeader(): void {
    if (!this.container || this.pickedMode) return;

    const canGoPrevious = this.renderCycleHistory.length > 1 && this.currentCycleIndex > 0;
    const canGoNext = this.renderCycleHistory.length > 1 && this.currentCycleIndex < this.renderCycleHistory.length - 1;
    const isViewingHistory = this.renderCycleHistory.length > 1;

    // Update cycle title
    const cycleTitle = this.container.querySelector('.rri-cycle-navigation h3');
    if (cycleTitle) {
      const titleText = isViewingHistory
        ? `Cycle ${this.currentCycleIndex + 1}/${this.renderCycleHistory.length}`
        : `Render Cycle #${this.renderCycleCount}`;
      cycleTitle.textContent = `🔄 ${titleText}`;
    }

    // Update prev button
    const prevBtn = this.container.querySelector('[data-action="prev-cycle"]') as HTMLButtonElement;
    if (prevBtn) {
      prevBtn.disabled = !canGoPrevious;
      prevBtn.classList.toggle('rri-nav-disabled', !canGoPrevious);
    }

    // Update next button
    const nextBtn = this.container.querySelector('[data-action="next-cycle"]') as HTMLButtonElement;
    if (nextBtn) {
      nextBtn.disabled = !canGoNext;
      nextBtn.classList.toggle('rri-nav-disabled', !canGoNext);
    }

    // Update "go to latest" button visibility
    const latestBtn = this.container.querySelector('[data-action="latest-cycle"]') as HTMLButtonElement;
    if (canGoNext && !latestBtn) {
      // Need to add the button
      const navContainer = this.container.querySelector('.rri-cycle-navigation');
      if (navContainer) {
        const btn = document.createElement('button');
        btn.className = 'rri-nav-btn rri-nav-latest';
        btn.title = 'Go to latest cycle';
        btn.setAttribute('data-action', 'latest-cycle');
        btn.textContent = '⏭️';
        navContainer.appendChild(btn);
      }
    } else if (!canGoNext && latestBtn) {
      // Need to remove the button
      latestBtn.remove();
    }

    // Update bailout toggle count
    const bailoutSpan = this.container.querySelector('.rri-bailout-toggle span');
    if (bailoutSpan && this.bailedOutComponents.length > 0) {
      bailoutSpan.textContent = `Show bailed out (${this.bailedOutComponents.length})`;
    }
  }

  /**
   * Update component list (for incremental updates)
   */
  private updateComponentList(): void {
    if (this.componentList) {
      this.componentList.setItems(this.getDisplayComponents());
    }
  }

  /**
   * Update details panel (for incremental updates)
   */
  private updateDetails(): void {
    if (!this.detailsContainerEl) return;

    const displayComponents = this.getDisplayComponents();
    const selectedInfo = this.currentInfo || (displayComponents.length > 0 ? displayComponents[0] : null);
    if (!selectedInfo) {
      this.detailsContainerEl.innerHTML = '';
      return;
    }

    const hooks = extractHooks(selectedInfo.fiber);
    this.detailsContainerEl.innerHTML = this.buildComponentDetailsHtmlWrapper(selectedInfo, hooks);
  }

  private buildComponentDetailsHtmlWrapper(info: ComponentRenderInfo, hooks: any[]): string {
    // Delegate to extracted pure function
    return buildComponentDetailsHtml(info, hooks, this.pickedMode, this.showInternalHooks, this.showInternalContexts);
  }

  // Extracted methods are now in ./inspector/renderers/ComponentDetailsRenderer.ts
  // and ./inspector/renderers/ValueInspector.ts

  /**
   * Dump component debug info to clipboard in a format suitable for AI analysis
   */
  public dumpComponentInfo(): void {
    const info = this.currentInfo;
    if (!info) {
      console.log('[RRI] No component selected to dump');
      return;
    }

    const hooks = extractHooks(info.fiber);
    const dump = this.buildComponentDump(info, hooks);
    const dumpText = JSON.stringify(dump, null, 2);

    navigator.clipboard.writeText(dumpText).then(() => {
      // Show brief feedback
      const btn = this.container?.querySelector('[data-action="dump-component"]');
      if (btn) {
        const originalText = btn.textContent;
        btn.textContent = '✓ Copied!';
        setTimeout(() => {
          btn.textContent = originalText;
        }, 1500);
      }
      console.log('[RRI] Component info dumped to clipboard');
    }).catch(err => {
      console.error('[RRI] Failed to copy to clipboard:', err);
    });
  }

  /**
   * Switch from native element view to full parent component inspection
   */
  public inspectParentComponent(): void {
    const info = this.currentInfo;
    if (!info || !info.isNativeElement) {
      console.log('[RRI] No native element selected');
      return;
    }

    // Clear native element flags to show full component details
    info.isNativeElement = false;
    info.nativeElementType = undefined;
    info.nativeElementSource = undefined;

    // Re-render to show full component details
    this.render();
    console.log('[RRI] Switched to parent component inspection:', info.componentName);
  }

  /**
   * Build a clean, serializable representation of component info for debugging
   */
  private buildComponentDump(info: ComponentRenderInfo, hooks: any[]): object {
    // Helper to safely serialize a value, handling circular references and React internals
    const safeSerialize = (value: any, depth = 0, seen = new WeakSet()): any => {
      if (depth > 10) return '[max depth]';
      if (value === null) return null;
      if (value === undefined) return undefined;

      const type = typeof value;

      if (type === 'function') {
        return `[Function: ${value.name || 'anonymous'}]`;
      }

      if (type !== 'object') {
        return value;
      }

      // Handle circular references
      if (seen.has(value)) {
        return '[Circular]';
      }
      seen.add(value);

      // Handle arrays
      if (Array.isArray(value)) {
        return value.map(item => safeSerialize(item, depth + 1, seen));
      }

      // Handle special objects
      if (value instanceof Date) {
        return value.toISOString();
      }
      if (value instanceof RegExp) {
        return value.toString();
      }
      if (value instanceof Error) {
        return { error: value.message, stack: value.stack };
      }

      // Skip React internal properties
      const skipKeys = new Set([
        '__reactFiber$', '__reactProps$', '__reactContainer$',
        '_owner', '_store', '_self', '_source',
        'stateNode', 'alternate', 'child', 'sibling', 'return',
        'memoizedState', 'memoizedProps', 'pendingProps',
        'dependencies', 'updateQueue', 'ref', 'key'
      ]);

      const result: Record<string, any> = {};
      for (const key of Object.keys(value)) {
        // Skip React internals and keys that start with __reactFiber
        if (skipKeys.has(key) || key.startsWith('__reactFiber') || key.startsWith('__reactProps')) {
          continue;
        }
        try {
          result[key] = safeSerialize(value[key], depth + 1, seen);
        } catch {
          result[key] = '[Error serializing]';
        }
      }
      return result;
    };

    // Get source location
    const componentName = info.componentName;
    const baseComponentName = componentName.split(' (')[0];
    const storage = getPrivateStorage();
    const componentSource = storage.componentSources.get(baseComponentName);
    const debugSource = info.fiber._debugSource;

    let sourceLocation: { fileName: string; lineNumber: number } | null = null;
    if (componentSource) {
      sourceLocation = {
        fileName: componentSource.fileName,
        lineNumber: componentSource.lineNumber,
      };
    } else if (debugSource) {
      sourceLocation = {
        fileName: debugSource.fileName,
        lineNumber: debugSource.lineNumber || 1,
      };
    }

    // Get props (excluding children)
    const rawProps = info.fiber.memoizedProps || {};
    const props: Record<string, any> = {};
    for (const [key, value] of Object.entries(rawProps)) {
      if (key !== 'children') {
        props[key] = safeSerialize(value);
      }
    }

    // Process hooks
    const processedHooks = hooks.map(hook => {
      const hookInfo: Record<string, any> = {
        index: hook.index,
        type: hook.type,
      };
      if (hook.name) {
        hookInfo.name = hook.name;
      }
      if (hook.fileName) {
        hookInfo.source = {
          fileName: hook.fileName,
          lineNumber: hook.lineNumber || 1,
        };
      }
      hookInfo.value = safeSerialize(hook.value);
      if (hook.dependencies) {
        hookInfo.dependencies = safeSerialize(hook.dependencies);
      }
      return hookInfo;
    });

    // Process changes
    const changes = info.changes.map(change => {
      const changeInfo: Record<string, any> = {
        type: change.type,
      };
      if (change.hookName) changeInfo.hookName = change.hookName;
      if (change.hookType) changeInfo.hookType = change.hookType;
      if (change.hookIndex !== undefined) changeInfo.hookIndex = change.hookIndex;
      if (change.propName) changeInfo.propName = change.propName;
      if (change.contextName) changeInfo.contextName = change.contextName;
      if (change.prevValue !== undefined) changeInfo.prevValue = safeSerialize(change.prevValue);
      if (change.nextValue !== undefined) changeInfo.nextValue = safeSerialize(change.nextValue);
      if (change.fileName) {
        changeInfo.source = {
          fileName: change.fileName,
          lineNumber: change.lineNumber || 1,
        };
      }
      if (change.changedDependencies) {
        changeInfo.changedDependencies = change.changedDependencies.map(dep => ({
          index: dep.index,
          prevValue: safeSerialize(dep.prevValue),
          nextValue: safeSerialize(dep.nextValue),
        }));
      }
      return changeInfo;
    });

    // Build the dump object
    return {
      _rriVersion: '1.0',
      _dumpedAt: new Date().toISOString(),
      componentName,
      sourceLocation,
      renderCount: info.renderCount,
      didWork: info.didWork,
      reRenderReason: info.reRenderReason,
      isBailedOut: info.isBailedOut,
      props: Object.keys(props).length > 0 ? props : undefined,
      hooks: processedHooks,
      changes: changes.length > 0 ? changes : undefined,
    };
  }

  private openInIDE(fileName: string, lineNumber: number): void {
    const toolbarIDE = this.toolbar?.getSelectedIDE();
    const localStorageIDE = localStorage.getItem('rri-selected-ide');
    const ide = toolbarIDE || localStorageIDE || 'vscode';

    console.log('[React Render Insights] IDE Selection Debug:', {
      toolbarIDE,
      localStorageIDE,
      finalIDE: ide
    });

    // Define URL schemes for different IDEs
    const schemes: { [key: string]: (file: string, line: number) => string } = {
      vscode: (file, line) => `vscode://file/${file}:${line}:1`,
      cursor: (file, line) => `cursor://file/${file}:${line}:1`,
      webstorm: (file, line) => `webstorm://open?file=${file}&line=${line}`,
      phpstorm: (file, line) => `phpstorm://open?file=${file}&line=${line}`,
      idea: (file, line) => `idea://open?file=${file}&line=${line}`,
      sublime: (file, line) => `subl://open?url=file://${file}&line=${line}`
    };

    const schemeBuilder = schemes[ide] || schemes.vscode;
    const url = schemeBuilder(fileName, lineNumber);

    // Open the URL (will trigger IDE opening)
    window.location.href = url;

    console.log(`[React Render Insights] Opening in ${ide}: ${fileName}:${lineNumber}`);
    console.log(`[React Render Insights] URL: ${url}`);
  }
}
