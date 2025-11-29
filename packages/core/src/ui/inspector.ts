import type { ComponentRenderInfo } from '../types';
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
  formatValue,
  formatShortValue,
  type InspectorMainData,
  type ComponentDetailsData,
  type ChangesData,
  type PropsData,
  type HooksData,
  type HookItemData,
  type ContextData,
} from './template-engine';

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
      if (this.visible) {
        this.render();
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
      this.renderCycleCount = this.currentCycleIndex + 1;
      if (this.visible) {
        this.render();
      }
    }
  }

  public navigateToNextCycle(): void {
    if (this.renderCycleHistory.length > 1 && this.currentCycleIndex < this.renderCycleHistory.length - 1) {
      this.currentCycleIndex++;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.bailedOutComponents = this.bailedOutHistory[this.currentCycleIndex] || [];
      this.renderCycleCount = this.currentCycleIndex + 1;
      if (this.visible) {
        this.render();
      }
    }
  }

  public navigateToLatestCycle(): void {
    if (this.renderCycleHistory.length > 1 && this.currentCycleIndex < this.renderCycleHistory.length - 1) {
      this.currentCycleIndex = this.renderCycleHistory.length - 1;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.bailedOutComponents = this.bailedOutHistory[this.currentCycleIndex] || [];
      this.renderCycleCount = this.currentCycleIndex + 1;
      if (this.visible) {
        this.render();
      }
    }
  }

  private toggleBailedOut(): void {
    this.showBailedOut = !this.showBailedOut;
    this.render();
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
    }
  };

  private handleMouseEnter = (e: Event): void => {
    const target = e.target as HTMLElement;
    const componentItem = target.closest('.rri-component-item');
    if (!componentItem) return;

    const index = parseInt(componentItem.getAttribute('data-index') || '-1', 10);
    if (index >= 0 && this.overlay) {
      this.overlay.hoverHighlight(this.renderCycle[index]);
    }
  };

  private handleMouseLeave = (e: Event): void => {
    const target = e.target as HTMLElement;
    const componentItem = target.closest('.rri-component-item');
    if (!componentItem) return;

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

    // Incremental update - just update the list and details
    this.updateComponentList();
    this.updateDetails();
  }

  /**
   * Check if we need to do a full re-render (e.g., mode change, empty state change)
   */
  private needsFullRender(): boolean {
    // First render or mode changed
    if (this.lastPickedMode === null || this.pickedMode !== this.lastPickedMode) {
      return true;
    }
    // Structure doesn't exist yet
    if (!this.listContainerEl && !this.pickedMode) {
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
        pickedMode: true,
        showBailedOut: this.showBailedOut,
        bailedOutCount: 0,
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

    // Render structure with placeholder for virtual list
    const data: InspectorMainData = {
      canGoPrevious,
      canGoNext,
      isViewingHistory,
      currentCycleIndex: this.currentCycleIndex,
      historyLength: this.renderCycleHistory.length,
      renderCycleCount: this.renderCycleCount,
      selectedInfo: !!selectedInfo,
      componentListHtml: `<div class="rri-virtual-list-container" data-component-count="${displayComponents.length}"></div>`,
      componentDetailsHtml,
      pickedMode: false,
      showBailedOut: this.showBailedOut,
      bailedOutCount: this.bailedOutComponents.length,
    };

    this.container.innerHTML = renderInspectorMain(data);

    // Get references to containers
    this.listContainerEl = this.container.querySelector('.rri-virtual-list-container');
    this.detailsContainerEl = this.container.querySelector('.rri-details-container');

    // Initialize virtual list
    this.initVirtualList();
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

  private buildDetailedDiffHtml(prevValue: any, nextValue: any): string {
    try {
      const prevStr = JSON.stringify(prevValue, null, 2);
      const nextStr = JSON.stringify(nextValue, null, 2);
      const isSmall = prevStr.length < 100 && nextStr.length < 100;

      return renderDiffDetail({ isSmall, prevStr, nextStr });
    } catch {
      return '<div class="rri-diff-error">Unable to display diff</div>';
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
