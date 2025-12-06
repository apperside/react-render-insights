import type { ComponentRenderInfo, Fiber } from '../types';
import { extractHooks, extractContextValues } from '../hook-tracker';
import { getPrivateStorage } from '../private-storage';
import { DebugToolbar } from './toolbar';
import { ComponentOverlay } from './overlay';
import { VirtualList } from './virtual-list';
import {
  renderInspectorEmpty,
  renderInspectorMain,
  renderComponentDetails,
  renderChanges,
  renderProps,
  renderHooks,
  renderHookItem,
  renderContext,
  renderDiff,
  renderDiffDetail,
  renderTreeView,
  renderTreeNode,
  renderCommitBarChart,
  formatValue,
  formatShortValue,
  type InspectorMainData,
  type ComponentDetailsData,
  type ChangesData,
  type PropsData,
  type HooksData,
  type HookItemData,
  type ContextData,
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

/** Height of each component item in pixels (used for virtual scroll calculations) */
const COMPONENT_ITEM_HEIGHT = 52;

export class HookInspector {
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

    // Scroll to details section
    setTimeout(() => {
      const detailsSection = document.getElementById('rri-component-details');
      detailsSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 10);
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

  public navigateToPreviousCycle(): void {
    if (this.renderCycleHistory.length > 1 && this.currentCycleIndex > 0) {
      this.currentCycleIndex--;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.bailedOutComponents = this.bailedOutHistory[this.currentCycleIndex] || [];
      this.currentInfo = this.renderCycle.length > 0 ? this.renderCycle[0] : null;
      if (this.visible) {
        this.renderFull();
      }
    }
  }

  public navigateToNextCycle(): void {
    if (this.renderCycleHistory.length > 1 && this.currentCycleIndex < this.renderCycleHistory.length - 1) {
      this.currentCycleIndex++;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.bailedOutComponents = this.bailedOutHistory[this.currentCycleIndex] || [];
      this.currentInfo = this.renderCycle.length > 0 ? this.renderCycle[0] : null;
      if (this.visible) {
        this.renderFull();
      }
    }
  }

  public navigateToLatestCycle(): void {
    if (this.renderCycleHistory.length > 1 && this.currentCycleIndex < this.renderCycleHistory.length - 1) {
      this.currentCycleIndex = this.renderCycleHistory.length - 1;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.bailedOutComponents = this.bailedOutHistory[this.currentCycleIndex] || [];
      this.currentInfo = this.renderCycle.length > 0 ? this.renderCycle[0] : null;
      if (this.visible) {
        this.renderFull();
      }
    }
  }

  public navigateToCycle(index: number): void {
    if (index >= 0 && index < this.renderCycleHistory.length && index !== this.currentCycleIndex) {
      this.currentCycleIndex = index;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.bailedOutComponents = this.bailedOutHistory[this.currentCycleIndex] || [];
      // Reset selection when navigating to a different cycle
      this.currentInfo = this.renderCycle.length > 0 ? this.renderCycle[0] : null;
      if (this.visible) {
        this.renderFull(); // Full render needed since cycle data changed
      }
    }
  }

  private toggleBailedOut(): void {
    this.showBailedOut = !this.showBailedOut;
    this.render();
  }

  private switchViewMode(mode: 'list' | 'tree'): void {
    if (this.viewMode === mode) return;
    this.viewMode = mode;
    this.render();
  }

  private selectTreeNode(fiberIndex: number): void {
    const fiber = this.fiberIndexMap.get(fiberIndex);
    if (!fiber) return;

    // Find component info for this fiber
    const displayComponents = this.getDisplayComponents();
    const info = displayComponents.find(c => c.fiber === fiber);
    if (info) {
      this.currentInfo = info;
      this.render();
      setTimeout(() => {
        const detailsSection = document.getElementById('rri-component-details');
        detailsSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 10);
    }
  }

  private toggleTreeNode(fiberIndex: number): void {
    const fiber = this.fiberIndexMap.get(fiberIndex);
    if (!fiber) return;

    toggleNodeExpansion(this.treeRoots, fiber);
    this.renderTreeViewOnly();
  }

  private expandAllTreeNodes(): void {
    expandAll(this.treeRoots);
    this.renderTreeViewOnly();
  }

  private collapseAllTreeNodes(): void {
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

    switch (action) {
      case 'close':
        this.hide();
        break;
      case 'prev-cycle':
        this.navigateToPreviousCycle();
        break;
      case 'next-cycle':
        this.navigateToNextCycle();
        break;
      case 'latest-cycle':
        this.navigateToLatestCycle();
        break;
      case 'exit-picked':
        this.exitPickedMode();
        break;
      case 'toggle-bailout':
        this.toggleBailedOut();
        break;
      case 'switch-view-list':
        this.switchViewMode('list');
        break;
      case 'switch-view-tree':
        this.switchViewMode('tree');
        break;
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
      case 'expand-all':
        this.expandAllTreeNodes();
        break;
      case 'collapse-all':
        this.collapseAllTreeNodes();
        break;
      case 'select-component': {
        const index = parseInt(actionElement.getAttribute('data-index') || '0', 10);
        this.currentInfo = this.renderCycle[index] || null;
        this.render();
        setTimeout(() => {
          const detailsSection = document.getElementById('rri-component-details');
          detailsSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 10);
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
        if (fiber) {
          const displayComponents = this.getDisplayComponents();
          const info = displayComponents.find(c => c.fiber === fiber);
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
      const componentDetailsHtml = this.buildComponentDetailsHtml(this.pickedComponentInfo, hooks);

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
    const componentDetailsHtml = selectedInfo ? this.buildComponentDetailsHtml(selectedInfo, hooks) : '';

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
    const changeDesc = this.getChangeDescription(comp.changes, comp);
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
          ${isBailedOut ? '⏭️' : (isSelected ? '▼' : '▶')} ${this.escapeHtml(comp.componentName)}
          ${isSelected ? '<span class="rri-selected-badge">SELECTED</span>' : ''}
          ${isBailedOut ? '<span class="rri-bailed-out-badge">BAILED OUT</span>' : ''}
          ${hasChanges && !isBailedOut ? `<span class="rri-change-count">${changeCount}</span>` : ''}
        </div>
        <div class="rri-component-change">
          ${isBailedOut ? 'Skipped (memoized/bailed out)' : this.escapeHtml(changeDesc)}
          ${comp.changes.length > 0 && !isBailedOut ? `<div style="font-size: 10px; color: #718096; margin-top: 2px;">${this.escapeHtml(changeDetails)}</div>` : ''}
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
    // Scroll to details
    setTimeout(() => {
      const detailsSection = document.getElementById('rri-component-details');
      detailsSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 10);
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
    this.detailsContainerEl.innerHTML = this.buildComponentDetailsHtml(selectedInfo, hooks);
  }

  /**
   * Escape HTML to prevent XSS
   */
  private escapeHtml(str: string): string {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  private buildComponentDetailsHtml(info: ComponentRenderInfo, hooks: any[]): string {
    const sourceLocation = this.getSourceLocation(info);
    const changesHtml = this.pickedMode ? '' : this.buildChangesHtml(info);
    const propsHtml = this.buildPropsHtml(info);
    const hooksHtml = this.buildHooksHtml(hooks, this.pickedMode ? [] : info.changes);
    const contextHtml = this.buildContextHtml(info);

    const data: ComponentDetailsData = {
      componentName: info.componentName,
      sourceLocation,
      changesHtml,
      propsHtml,
      hooksHtml,
      contextHtml,
      pickedMode: this.pickedMode,
    };

    return renderComponentDetails(data);
  }

  private getSourceLocation(info: ComponentRenderInfo): ComponentDetailsData['sourceLocation'] {
    const componentName = info.componentName;
    const baseComponentName = componentName.split(' (')[0];
    const storage = getPrivateStorage();
    const componentSource = storage.componentSources.get(baseComponentName);

    if (componentSource) {
      return {
        fileName: componentSource.fileName,
        lineNumber: componentSource.lineNumber,
        shortFileName: componentSource.fileName.split('/').pop() || componentSource.fileName,
        title: 'Click to open component definition in IDE',
        isDefinition: true,
      };
    }

    const debugSource = info.fiber._debugSource;
    if (debugSource && debugSource.fileName) {
      return {
        fileName: debugSource.fileName,
        lineNumber: debugSource.lineNumber || 1,
        shortFileName: debugSource.fileName.split('/').pop() || debugSource.fileName,
        title: 'JSX usage location (component definition not tracked)',
        isDefinition: false,
      };
    }

    return null;
  }

  private buildChangesHtml(info: ComponentRenderInfo): string {
    const changes = info.changes.map(change => {
      let label = '';
      let changeClass = '';

      if (change.type === 'hook' && change.hookName) {
        label = `🔄 State: ${change.hookName}`;
        changeClass = 'rri-hook-change';
      } else if (change.type === 'props' && change.propName) {
        label = `📦 Prop: ${change.propName}`;
        changeClass = 'rri-prop-change';
      } else if (change.type === 'state') {
        label = `🔄 State: (class component)`;
        changeClass = 'rri-state-change';
      } else if (change.type === 'context') {
        label = `🌐 Context`;
        changeClass = 'rri-context-change';
      } else if (change.type === 'parent') {
        label = `👆 Parent Update`;
        changeClass = 'rri-parent-change';
      } else {
        label = `🔄 ${change.type.charAt(0).toUpperCase() + change.type.slice(1)}`;
        changeClass = 'rri-other-change';
      }

      const hasSource = !!(change.fileName && change.lineNumber);
      const hasDiff = change.prevValue !== undefined;
      const diffHtml = hasDiff ? this.buildDiffHtml(change.prevValue, change.nextValue) : '';

      const changedDependencies = change.changedDependencies?.map((dep: { index: number; prevValue: any; nextValue: any }) => ({
        index: dep.index,
        prevValue: formatShortValue(dep.prevValue),
        nextValue: formatShortValue(dep.nextValue),
      }));

      return {
        type: change.type,
        label,
        changeClass,
        hasSource,
        fileName: change.fileName,
        lineNumber: change.lineNumber,
        shortFileName: change.fileName?.split('/').pop(),
        hasDiff,
        diffHtml,
        changedDependencies,
        nextDependenciesLength: change.nextDependencies?.length || 0,
      };
    });

    const data: ChangesData = {
      changes,
      didWork: info.didWork,
      reRenderReason: info.reRenderReason,
    };

    return renderChanges(data);
  }

  private buildDiffHtml(prevValue: any, nextValue: any): string {
    // For primitive values, show inline diff
    if (typeof prevValue !== 'object' || typeof nextValue !== 'object' || prevValue === null || nextValue === null) {
      return renderDiff({
        type: 'inline',
        prevValue: formatValue(prevValue),
        nextValue: formatValue(nextValue),
      });
    }

    // For arrays
    if (Array.isArray(prevValue) && Array.isArray(nextValue)) {
      const lengthChanged = prevValue.length !== nextValue.length;
      const added = nextValue.length - prevValue.length;
      const detailHtml = this.buildDetailedDiffHtml(prevValue, nextValue);

      return renderDiff({
        type: 'array',
        prevLength: prevValue.length,
        nextLength: nextValue.length,
        lengthChanged,
        added,
        detailHtml,
      });
    }

    // For objects
    if (typeof prevValue === 'object' && typeof nextValue === 'object') {
      const prevKeys = Object.keys(prevValue);
      const nextKeys = Object.keys(nextValue);
      const allKeys = new Set([...prevKeys, ...nextKeys]);
      let changedCount = 0;

      allKeys.forEach(key => {
        if (prevValue[key] !== nextValue[key]) {
          changedCount++;
        }
      });

      const detailHtml = this.buildDetailedDiffHtml(prevValue, nextValue);

      return renderDiff({
        type: 'object',
        changedCount,
        detailHtml,
      });
    }

    // Fallback
    return renderDiff({
      type: 'inline',
      prevValue: formatValue(prevValue),
      nextValue: formatValue(nextValue),
    });
  }

  /**
   * Get a safe type description for a value
   */
  private getValueType(value: any): string {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (Array.isArray(value)) {
      if (value.length === 0) return '[]';
      const firstType = this.getValueType(value[0]);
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
  private getObjectSchema(obj: any, depth = 0, maxDepth = 2): string {
    if (obj === null) return 'null';
    if (obj === undefined) return 'undefined';
    if (typeof obj !== 'object') return this.getValueType(obj);
    if (Array.isArray(obj)) {
      if (obj.length === 0) return '[]';
      return `${this.getValueType(obj[0])}[${obj.length}]`;
    }
    if (obj instanceof Date) return 'Date';

    if (depth >= maxDepth) return '{...}';

    const keys = Object.keys(obj);
    if (keys.length === 0) return '{}';

    const entries = keys.slice(0, 6).map(key => {
      const valueType = typeof obj[key] === 'object' && obj[key] !== null
        ? this.getObjectSchema(obj[key], depth + 1, maxDepth)
        : this.getValueType(obj[key]);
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
  private safeStringify(value: any, seen = new WeakSet()): string {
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
      const items = value.slice(0, 10).map(item => this.safeStringify(item, seen));
      if (value.length > 10) items.push(`... +${value.length - 10} more`);
      return `[${items.join(', ')}]`;
    }

    // Handle objects
    const entries = Object.entries(value).slice(0, 10).map(([k, v]) => {
      return `${JSON.stringify(k)}: ${this.safeStringify(v, seen)}`;
    });
    if (Object.keys(value).length > 10) {
      entries.push(`... +${Object.keys(value).length - 10} more`);
    }
    return `{${entries.join(', ')}}`;
  }

  /**
   * Build an expandable tree view for inspecting complex objects
   */
  private buildInspectionTree(value: any, depth = 0, seen = new WeakSet()): string {
    const indent = '  '.repeat(depth);

    if (value === null) return `<span class="rri-tree-null">null</span>`;
    if (value === undefined) return `<span class="rri-tree-undefined">undefined</span>`;
    if (typeof value === 'function') {
      return `<span class="rri-tree-function">[Function: ${this.escapeHtml(value.name || 'anonymous')}]</span>`;
    }
    if (typeof value === 'symbol') {
      return `<span class="rri-tree-symbol">${this.escapeHtml(value.toString())}</span>`;
    }
    if (value instanceof Date) {
      return `<span class="rri-tree-date">${this.escapeHtml(value.toISOString())}</span>`;
    }
    if (typeof value === 'string') {
      return `<span class="rri-tree-string">"${this.escapeHtml(value)}"</span>`;
    }
    if (typeof value === 'number') {
      return `<span class="rri-tree-number">${value}</span>`;
    }
    if (typeof value === 'boolean') {
      return `<span class="rri-tree-boolean">${value}</span>`;
    }

    if (typeof value !== 'object') {
      return `<span class="rri-tree-primitive">${this.escapeHtml(String(value))}</span>`;
    }

    // Handle circular references
    if (seen.has(value)) {
      return `<span class="rri-tree-circular">[Circular]</span>`;
    }
    seen.add(value);

    if (Array.isArray(value)) {
      if (value.length === 0) return `<span class="rri-tree-empty">[]</span>`;
      if (depth >= 3) return `<span class="rri-tree-collapsed">[Array(${value.length})]</span>`;

      const items = value.slice(0, 20).map((item, i) =>
        `<div class="rri-tree-item">${indent}  <span class="rri-tree-key">${i}:</span> ${this.buildInspectionTree(item, depth + 1, seen)}</div>`
      ).join('');
      const more = value.length > 20 ? `<div class="rri-tree-more">${indent}  ... +${value.length - 20} more items</div>` : '';
      return `<span class="rri-tree-bracket">[</span>\n${items}${more}${indent}<span class="rri-tree-bracket">]</span>`;
    }

    // Object
    const keys = Object.keys(value);
    if (keys.length === 0) return `<span class="rri-tree-empty">{}</span>`;
    if (depth >= 3) return `<span class="rri-tree-collapsed">{...${keys.length} keys}</span>`;

    const entries = keys.slice(0, 20).map(key => {
      const escapedKey = this.escapeHtml(key);
      return `<div class="rri-tree-item">${indent}  <span class="rri-tree-key">${escapedKey}:</span> ${this.buildInspectionTree(value[key], depth + 1, seen)}</div>`;
    }).join('');
    const more = keys.length > 20 ? `<div class="rri-tree-more">${indent}  ... +${keys.length - 20} more keys</div>` : '';
    return `<span class="rri-tree-bracket">{</span>\n${entries}${more}${indent}<span class="rri-tree-bracket">}</span>`;
  }

  private buildDetailedDiffHtml(prevValue: any, nextValue: any, hookIndex?: number): string {
    try {
      const prevStr = JSON.stringify(prevValue, null, 2);
      const nextStr = JSON.stringify(nextValue, null, 2);
      const isSmall = prevStr.length < 100 && nextStr.length < 100;

      return renderDiffDetail({ isSmall, prevStr, nextStr });
    } catch {
      // JSON.stringify failed - show schema fallback with inspect option
      const prevSchema = this.getObjectSchema(prevValue);
      const nextSchema = this.getObjectSchema(nextValue);

      const inspectAttr = hookIndex !== undefined ? `data-hook-index="${hookIndex}"` : '';

      return `
        <div class="rri-diff-fallback">
          <div class="rri-schema-diff">
            <div class="rri-schema-row">
              <span class="rri-schema-label">Before:</span>
              <code class="rri-schema-value">${this.escapeHtml(prevSchema)}</code>
            </div>
            <div class="rri-schema-row">
              <span class="rri-schema-label">After:</span>
              <code class="rri-schema-value">${this.escapeHtml(nextSchema)}</code>
            </div>
          </div>
          <details class="rri-inspect-details">
            <summary class="rri-inspect-btn" ${inspectAttr}>🔍 Inspect values</summary>
            <div class="rri-inspection-panel">
              <div class="rri-inspection-section">
                <div class="rri-inspection-label">Before:</div>
                <div class="rri-inspection-tree">${this.buildInspectionTree(prevValue)}</div>
              </div>
              <div class="rri-inspection-section">
                <div class="rri-inspection-label">After:</div>
                <div class="rri-inspection-tree">${this.buildInspectionTree(nextValue)}</div>
              </div>
            </div>
          </details>
        </div>
      `;
    }
  }

  private buildPropsHtml(info: ComponentRenderInfo): string {
    if (!info.fiber.memoizedProps) return '';

    const rawProps = info.fiber.memoizedProps;
    const changedProps = new Set(info.changes.filter(c => c.type === 'props').map(c => c.propName));
    const propEntries = Object.entries(rawProps).filter(([key]) => key !== 'children');

    if (propEntries.length === 0) return '';

    const storage = getPrivateStorage();
    const propSources = storage.componentPropSources.get(info.componentName);

    const props = propEntries.map(([key, value]) => {
      const isChanged = changedProps.has(key);
      const change = info.changes.find(c => c.type === 'props' && c.propName === key);
      const propSource = propSources?.get(key);
      const hasSource = !!(propSource && propSource.fileName && propSource.lineNumber);

      return {
        name: key,
        formattedValue: formatValue(value),
        isChanged,
        hasSource,
        fileName: propSource?.fileName,
        lineNumber: propSource?.lineNumber,
        shortFileName: propSource?.fileName?.split('/').pop(),
        change: change ? {
          prevValue: formatValue(change.prevValue),
          nextValue: formatValue(change.nextValue),
        } : undefined,
      };
    });

    const data: PropsData = { props };
    return renderProps(data);
  }

  private buildHooksHtml(hooks: any[], changes: any[]): string {
    if (hooks.length === 0) {
      return renderHooks({ hooks: [], changedHooks: [] });
    }

    const changedHookIndices = new Set(changes.filter(c => c.type === 'hook').map(c => c.hookIndex));

    const buildHookHtml = (hook: any, isChangedSection: boolean): string => {
      const isChanged = changedHookIndices.has(hook.index);
      const change = changes.find(c => c.type === 'hook' && c.hookIndex === hook.index);
      const hasSource = !!hook.fileName;
      const isEffectHook = hook.type === 'useEffect' || hook.type === 'useLayoutEffect';

      const changedDependencies = change?.changedDependencies?.map((dep: { index: number; prevValue: any; nextValue: any }) => ({
        index: dep.index,
        prevValue: formatShortValue(dep.prevValue),
        nextValue: formatShortValue(dep.nextValue),
      }));

      const data: HookItemData = {
        index: hook.index,
        name: hook.name || `Hook ${hook.index}`,
        type: hook.type,
        isChanged,
        isChangedSection,
        hasSource,
        isEffectHook,
        fileName: hook.fileName,
        lineNumber: hook.lineNumber || 1,
        shortFileName: hook.fileName?.split('/').pop(),
        formattedValue: formatValue(hook.value),
        change: change ? {
          prevValue: formatValue(change.prevValue),
          nextValue: formatValue(change.nextValue),
        } : undefined,
        changedDependencies,
        nextDependenciesLength: change?.nextDependencies?.length || 0,
        dependencies: hook.dependencies ? JSON.stringify(hook.dependencies) : undefined,
      };

      return renderHookItem(data);
    };

    const changedHooks = hooks
      .filter(hook => changedHookIndices.has(hook.index))
      .map(hook => ({ html: buildHookHtml(hook, true) }));

    const allHooks = hooks.map(hook => ({ html: buildHookHtml(hook, false) }));

    const data: HooksData = {
      hooks: allHooks,
      changedHooks,
    };

    return renderHooks(data);
  }

  private buildContextHtml(info: ComponentRenderInfo): string {
    try {
      const contexts = extractContextValues(info.fiber);

      // Find context changes from the render changes
      const contextChanges = info.changes.filter(c => c.type === 'context');

      const data: ContextData = {
        contexts: contexts.map(ctx => ({
          name: ctx.name,
          value: formatValue(ctx.value),
        })),
        changedContexts: contextChanges.map(c => ({
          name: c.contextName || 'Unknown',
          prevValue: formatValue(c.prevValue),
          nextValue: formatValue(c.nextValue),
        })),
      };

      return renderContext(data);
    } catch {
      return renderContext({ contexts: [] });
    }
  }

  private getChangeDescription(changes: any[], componentInfo?: any): string {
    // If no changes but component info shows it didn't do work, it re-rendered due to parent
    if ((!changes || changes.length === 0) && componentInfo?.didWork === false) {
      return '👆 Parent re-rendered';
    }

    if (!changes || changes.length === 0) {
      return '🔄 No changes detected';
    }

    // Show all types of changes with specific details
    const descriptions: string[] = [];

    changes.forEach(change => {
      if (change.type === 'hook' && change.hookName) {
        const diff = this.formatCompactDiff(change.prevValue, change.nextValue);
        descriptions.push(`🔄 ${change.hookName}${diff ? ` ${diff}` : ''}`);
      } else if (change.type === 'props' && change.propName) {
        const diff = this.formatCompactDiff(change.prevValue, change.nextValue);
        descriptions.push(`📦 ${change.propName}${diff ? ` ${diff}` : ''}`);
      } else if (change.type === 'state') {
        const diff = this.formatCompactDiff(change.prevValue, change.nextValue);
        descriptions.push(`🔄 State${diff ? ` ${diff}` : ''}`);
      } else if (change.type === 'context') {
        const name = change.contextName || 'Context';
        const diff = this.formatCompactDiff(change.prevValue, change.nextValue);
        descriptions.push(`🌐 ${name}${diff ? ` ${diff}` : ''}`);
      } else if (change.type === 'parent') {
        descriptions.push('👆 Parent re-rendered');
      }
    });

    // Remove duplicates and join
    const uniqueDescriptions = [...new Set(descriptions)];

    if (uniqueDescriptions.length === 1) {
      return uniqueDescriptions[0];
    } else {
      return uniqueDescriptions.join(' + ');
    }
  }

  private formatCompactDiff(prevValue: any, nextValue: any): string {
    if (prevValue === undefined || nextValue === undefined) return '';

    // For primitives, use simple arrow notation
    if (typeof prevValue !== 'object' || typeof nextValue !== 'object' || prevValue === null || nextValue === null) {
      return `(${formatShortValue(prevValue)} → ${formatShortValue(nextValue)})`;
    }

    // For objects/arrays, show a compact representation
    if (Array.isArray(prevValue) && Array.isArray(nextValue)) {
      if (prevValue.length !== nextValue.length) {
        return `([${prevValue.length} items] → [${nextValue.length} items])`;
      }
    }

    return `(changed)`;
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
