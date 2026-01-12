/**
 * ComponentDetailsRenderer - Functions for rendering component details HTML
 *
 * Pure functions that generate HTML for:
 * - Component details panel
 * - Changes section
 * - Props section
 * - Hooks section
 * - Context section
 * - Diff displays
 */

import type { ComponentRenderInfo } from '../../../types';
import { getPrivateStorage } from '../../../private-storage';
import { extractContextValues } from '../../../hook-tracker';
import { getDOMNode } from '../../../fiber-utils';
import { escapeHtml } from '../../shared-utils';
import { getObjectSchema, buildInspectionTree } from './ValueInspector';
import {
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
  isLargeValue,
  getValueSummary,
  isLibraryContext,
  type ComponentDetailsData,
  type ChangesData,
  type PropsData,
  type HooksData,
  type HookItemData,
  type ContextData,
} from '../../template-engine';

/**
 * Build the complete component details HTML
 */
export function buildComponentDetailsHtml(
  info: ComponentRenderInfo,
  hooks: any[],
  pickedMode: boolean,
  showInternalHooks: boolean = false,
  showInternalContexts: boolean = false
): string {
  // For native elements, use the native element source location
  const sourceLocation = info.isNativeElement
    ? getNativeElementSourceLocation(info)
    : getSourceLocation(info);
  const changesHtml = pickedMode ? '' : buildChangesHtml(info, showInternalHooks);
  const propsHtml = buildPropsHtml(info);
  const hooksHtml = buildHooksHtml(hooks, pickedMode ? [] : info.changes, showInternalHooks);
  const contextHtml = buildContextHtml(info, showInternalContexts);

  // For native elements, get the parent component's source location
  const parentSourceLocation = info.isNativeElement ? getSourceLocation(info) : null;

  const data: ComponentDetailsData = {
    componentName: info.componentName,
    sourceLocation,
    changesHtml,
    propsHtml,
    hooksHtml,
    contextHtml,
    pickedMode,
    // Native element info
    isNativeElement: info.isNativeElement,
    nativeElementType: info.nativeElementType,
    parentComponentName: info.isNativeElement ? info.componentName : undefined,
    parentSourceLocation: parentSourceLocation ? {
      fileName: parentSourceLocation.fileName,
      lineNumber: parentSourceLocation.lineNumber,
      shortFileName: parentSourceLocation.shortFileName,
      title: 'Click to open component in IDE',
    } : null,
  };

  return renderComponentDetails(data);
}

/**
 * Get source location for a native DOM element from its data-rri-source attribute
 */
function getNativeElementSourceLocation(
  info: ComponentRenderInfo
): ComponentDetailsData['sourceLocation'] {
  if (!info.nativeElementSource) {
    return null;
  }

  // Parse format: "/full/path/to/file.tsx:line"
  const lastColonIndex = info.nativeElementSource.lastIndexOf(':');
  if (lastColonIndex <= 0) {
    return null;
  }

  const fileName = info.nativeElementSource.substring(0, lastColonIndex);
  const lineNumber = parseInt(info.nativeElementSource.substring(lastColonIndex + 1), 10) || 1;
  const shortFileName = fileName.split('/').pop() || fileName;

  return {
    fileName,
    lineNumber,
    shortFileName,
    title: 'Click to open JSX element location in IDE',
    isDefinition: false,
  };
}

/**
 * Get source location for a component
 *
 * Priority:
 * 1. DOM data-rri-source attribute (render location - where component's JSX renders)
 * 2. Fiber props data-rri-source (instantiation location - where component is used)
 * 3. Babel plugin registration (component definition location)
 * 4. React's _debugSource (fallback - can be unreliable for wrapped components)
 */
export function getSourceLocation(
  info: ComponentRenderInfo
): ComponentDetailsData['sourceLocation'] {
  const componentName = info.componentName;
  const baseComponentName = componentName.split(' (')[0];
  const storage = getPrivateStorage();

  // Strategy 1: Read from DOM data-rri-source attribute (render location)
  // This shows where the component's JSX actually renders (e.g., TodoList.tsx:50)
  // Preferred because it points to the component's internal implementation
  const domNode = getDOMNode(info.fiber);
  if (domNode) {
    const sourceAttr = domNode.getAttribute('data-rri-source');
    if (sourceAttr) {
      // Format: "/full/path/to/file.tsx:line"
      // Use lastIndexOf to handle paths that may contain colons (Windows paths)
      const lastColonIndex = sourceAttr.lastIndexOf(':');
      if (lastColonIndex > 0) {
        const fileName = sourceAttr.substring(0, lastColonIndex);
        const lineNumber = parseInt(sourceAttr.substring(lastColonIndex + 1), 10) || 1;
        const shortFileName = fileName.split('/').pop() || fileName;
        return {
          fileName,
          lineNumber,
          shortFileName,
          title: 'Click to open JSX render location in IDE',
          isDefinition: false,
        };
      }
    }
  }

  // Strategy 2: Fall back to fiber props (instantiation location)
  // When <TodoList> is used in App.tsx, the babel plugin adds data-rri-source as a prop
  // This tells us WHERE the component is being used, not where it renders
  const propsSource = info.fiber.memoizedProps?.['data-rri-source'];
  if (propsSource && typeof propsSource === 'string') {
    const lastColonIndex = propsSource.lastIndexOf(':');
    if (lastColonIndex > 0) {
      const fileName = propsSource.substring(0, lastColonIndex);
      const lineNumber = parseInt(propsSource.substring(lastColonIndex + 1), 10) || 1;
      const shortFileName = fileName.split('/').pop() || fileName;
      return {
        fileName,
        lineNumber,
        shortFileName,
        title: 'Click to open JSX usage location in IDE',
        isDefinition: false,
      };
    }
  }

  // Strategy 3: Check Babel plugin registration (component definition)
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

  // Strategy 4: Fallback to React's _debugSource (less reliable)
  const debugSource = info.fiber._debugSource;
  if (debugSource && debugSource.fileName) {
    return {
      fileName: debugSource.fileName,
      lineNumber: debugSource.lineNumber || 1,
      shortFileName: debugSource.fileName.split('/').pop() || debugSource.fileName,
      title: 'JSX usage location (may be approximate)',
      isDefinition: false,
    };
  }

  return null;
}

/**
 * Build the changes section HTML
 */
export function buildChangesHtml(info: ComponentRenderInfo, showInternalHooks: boolean = false): string {
  // Filter internal hook changes based on toggle
  // Internal hooks have no fileName (not registered by Babel plugin)
  const filteredChanges = info.changes.filter((change) => {
    if (change.type === 'hook' && !showInternalHooks) {
      return !!change.fileName;
    }
    return true;
  });

  const changes = filteredChanges.map((change) => {
    let label = '';
    let changeClass = '';

    if (change.type === 'hook' && change.hookName) {
      label = `🔄 State: ${change.hookName}`;
      changeClass = 'rri-hook-change';
    } else if (change.type === 'props' && change.propName) {
      // Add warning for unstable references
      if (change.isUnstableReference) {
        label = `⚠️ Prop: ${change.propName} (unstable ref)`;
        changeClass = 'rri-prop-change rri-unstable-ref';
      } else {
        label = `📦 Prop: ${change.propName}`;
        changeClass = 'rri-prop-change';
      }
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
    const diffHtml = hasDiff ? buildDiffHtml(change.prevValue, change.nextValue) : '';

    const changedDependencies = change.changedDependencies?.map(
      (dep: { index: number; prevValue: any; nextValue: any }) => ({
        index: dep.index,
        prevValue: formatShortValue(dep.prevValue),
        nextValue: formatShortValue(dep.nextValue),
      })
    );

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
      isUnstableReference: change.isUnstableReference,
    };
  });

  const data: ChangesData = {
    changes,
    didWork: info.didWork,
    reRenderReason: info.reRenderReason,
    isMemoCandidate: info.isMemoCandidate,
  };

  return renderChanges(data);
}

/**
 * Build diff HTML for value comparison
 */
export function buildDiffHtml(prevValue: any, nextValue: any): string {
  // For primitive values, show inline diff
  if (
    typeof prevValue !== 'object' ||
    typeof nextValue !== 'object' ||
    prevValue === null ||
    nextValue === null
  ) {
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
    const detailHtml = buildDetailedDiffHtml(prevValue, nextValue);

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

    allKeys.forEach((key) => {
      if (prevValue[key] !== nextValue[key]) {
        changedCount++;
      }
    });

    const detailHtml = buildDetailedDiffHtml(prevValue, nextValue);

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
 * Build detailed diff HTML with expandable inspection
 */
export function buildDetailedDiffHtml(
  prevValue: any,
  nextValue: any,
  hookIndex?: number
): string {
  try {
    const prevStr = JSON.stringify(prevValue, null, 2);
    const nextStr = JSON.stringify(nextValue, null, 2);
    const isSmall = prevStr.length < 100 && nextStr.length < 100;

    return renderDiffDetail({ isSmall, prevStr, nextStr });
  } catch {
    // JSON.stringify failed - show schema fallback with inspect option
    const prevSchema = getObjectSchema(prevValue);
    const nextSchema = getObjectSchema(nextValue);

    const inspectAttr = hookIndex !== undefined ? `data-hook-index="${hookIndex}"` : '';

    return `
      <div class="rri-diff-fallback">
        <div class="rri-schema-diff">
          <div class="rri-schema-row">
            <span class="rri-schema-label">Before:</span>
            <code class="rri-schema-value">${escapeHtml(prevSchema)}</code>
          </div>
          <div class="rri-schema-row">
            <span class="rri-schema-label">After:</span>
            <code class="rri-schema-value">${escapeHtml(nextSchema)}</code>
          </div>
        </div>
        <details class="rri-inspect-details">
          <summary class="rri-inspect-btn" ${inspectAttr}>🔍 Inspect values</summary>
          <div class="rri-inspection-panel">
            <div class="rri-inspection-section">
              <div class="rri-inspection-label">Before:</div>
              <div class="rri-inspection-tree">${buildInspectionTree(prevValue)}</div>
            </div>
            <div class="rri-inspection-section">
              <div class="rri-inspection-label">After:</div>
              <div class="rri-inspection-tree">${buildInspectionTree(nextValue)}</div>
            </div>
          </div>
        </details>
      </div>
    `;
  }
}

/**
 * Build props section HTML
 */
export function buildPropsHtml(info: ComponentRenderInfo): string {
  if (!info.fiber.memoizedProps) return '';

  const rawProps = info.fiber.memoizedProps;
  const changedProps = new Set(
    info.changes.filter((c) => c.type === 'props').map((c) => c.propName)
  );
  const propEntries = Object.entries(rawProps).filter(([key]) => key !== 'children');

  if (propEntries.length === 0) return '';

  const storage = getPrivateStorage();
  const propSources = storage.componentPropSources.get(info.componentName);

  const props = propEntries.map(([key, value]) => {
    const isChanged = changedProps.has(key);
    const change = info.changes.find((c) => c.type === 'props' && c.propName === key);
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
      change: change
        ? {
            prevValue: formatValue(change.prevValue),
            nextValue: formatValue(change.nextValue),
          }
        : undefined,
    };
  });

  const data: PropsData = { props };
  return renderProps(data);
}

/**
 * Build hooks section HTML
 */
export function buildHooksHtml(hooks: any[], changes: any[], showInternalHooks: boolean = false): string {
  // Count internal vs user hooks
  const internalHookCount = hooks.filter((h) => !h.fileName).length;
  const userHookCount = hooks.length - internalHookCount;

  if (hooks.length === 0) {
    return renderHooks({
      hooks: [],
      changedHooks: [],
      showInternalHooks,
      internalHookCount: 0,
      userHookCount: 0,
    });
  }

  const changedHookIndices = new Set(
    changes.filter((c) => c.type === 'hook').map((c) => c.hookIndex)
  );

  const buildHookHtml = (hook: any, isChangedSection: boolean): string => {
    const isChanged = changedHookIndices.has(hook.index);
    const change = changes.find((c) => c.type === 'hook' && c.hookIndex === hook.index);
    const hasSource = !!hook.fileName;
    const isInternal = !hasSource;
    const isEffectHook = hook.type === 'useEffect' || hook.type === 'useLayoutEffect';

    const changedDependencies = change?.changedDependencies?.map(
      (dep: { index: number; prevValue: any; nextValue: any }) => ({
        index: dep.index,
        prevValue: formatShortValue(dep.prevValue),
        nextValue: formatShortValue(dep.nextValue),
      })
    );

    // Format value and check if it's large
    const formattedValue = formatValue(hook.value);
    const valueLarge = isLargeValue(formattedValue);
    const valueSummary = getValueSummary(hook.value, formattedValue);

    // Format dependencies and check if large
    const formattedDeps = hook.dependencies ? formatValue(hook.dependencies) : undefined;
    const depsLarge = formattedDeps ? isLargeValue(formattedDeps) : false;
    const depsSummary = hook.dependencies ? getValueSummary(hook.dependencies, formattedDeps || '') : undefined;

    const data: HookItemData = {
      index: hook.index,
      name: hook.name || `Hook ${hook.index}`,
      type: hook.type,
      isChanged,
      isChangedSection,
      hasSource,
      isInternal,
      isEffectHook,
      fileName: hook.fileName,
      lineNumber: hook.lineNumber || 1,
      shortFileName: hook.fileName?.split('/').pop(),
      formattedValue,
      isLargeValue: valueLarge,
      valueSummary,
      change: change
        ? {
            prevValue: formatValue(change.prevValue),
            nextValue: formatValue(change.nextValue),
          }
        : undefined,
      changedDependencies,
      nextDependenciesLength: change?.nextDependencies?.length || 0,
      dependencies: formattedDeps,
      isLargeDeps: depsLarge,
      depsSummary,
    };

    return renderHookItem(data);
  };

  // Filter hooks based on showInternalHooks toggle
  const displayHooks = showInternalHooks ? hooks : hooks.filter((h) => !!h.fileName);

  const changedHooks = displayHooks
    .filter((hook) => changedHookIndices.has(hook.index))
    .map((hook) => ({ html: buildHookHtml(hook, true) }));

  const allHooks = displayHooks.map((hook) => ({ html: buildHookHtml(hook, false) }));

  const data: HooksData = {
    hooks: allHooks,
    changedHooks,
    showInternalHooks,
    internalHookCount,
    userHookCount,
  };

  return renderHooks(data);
}

/**
 * Build context section HTML
 */
export function buildContextHtml(info: ComponentRenderInfo, showInternalContexts: boolean = false): string {
  try {
    const contexts = extractContextValues(info.fiber);

    // Find context changes from the render changes
    const contextChanges = info.changes.filter((c) => c.type === 'context');

    // Process contexts with user/third-party classification
    // isUserContext comes from Babel plugin registration (reliable)
    // Fall back to isLibraryContext heuristic for unregistered contexts
    const processedContexts = contexts.map((ctx) => {
      const formattedValue = formatValue(ctx.value);
      // Use Babel plugin registration as primary source of truth
      // If not registered (isUserContext undefined), fall back to heuristic
      const isInternal = ctx.isUserContext === false ||
        (ctx.isUserContext === undefined && isLibraryContext(ctx.name, formattedValue));
      const valueLarge = isLargeValue(formattedValue);
      const valueSummary = getValueSummary(ctx.value, formattedValue);

      return {
        name: ctx.name,
        value: formattedValue,
        isInternal,
        isLargeValue: valueLarge,
        valueSummary,
      };
    });

    // Count internal vs user contexts
    const internalContextCount = processedContexts.filter((c) => c.isInternal).length;
    const userContextCount = processedContexts.length - internalContextCount;

    // Filter contexts based on showInternalContexts toggle
    const displayContexts = showInternalContexts
      ? processedContexts
      : processedContexts.filter((c) => !c.isInternal);

    // Also filter changed contexts based on isUserContext
    // Show if: toggle is on, OR it's a user context, OR isUserContext is undefined (backwards compat)
    const filteredChanges = showInternalContexts
      ? contextChanges
      : contextChanges.filter((c) => c.isUserContext !== false);

    const data: ContextData = {
      contexts: displayContexts,
      changedContexts: filteredChanges.map((c) => ({
        name: c.contextName || 'Unknown',
        prevValue: formatValue(c.prevValue),
        nextValue: formatValue(c.nextValue),
      })),
      showInternalContexts,
      internalContextCount,
      userContextCount,
    };

    return renderContext(data);
  } catch {
    return renderContext({
      contexts: [],
      showInternalContexts: false,
      internalContextCount: 0,
      userContextCount: 0,
    });
  }
}

/**
 * Get a human-readable description of changes
 */
export function getChangeDescription(changes: any[], componentInfo?: any): string {
  // If no changes but component info shows it didn't do work, it re-rendered due to parent
  if ((!changes || changes.length === 0) && componentInfo?.didWork === false) {
    return '👆 Parent re-rendered';
  }

  if (!changes || changes.length === 0) {
    return '🔄 No changes detected';
  }

  // Show all types of changes with specific details
  const descriptions: string[] = [];

  changes.forEach((change) => {
    if (change.type === 'hook' && change.hookName) {
      const diff = formatCompactDiff(change.prevValue, change.nextValue);
      descriptions.push(`🔄 ${change.hookName}${diff ? ` ${diff}` : ''}`);
    } else if (change.type === 'props' && change.propName) {
      const diff = formatCompactDiff(change.prevValue, change.nextValue);
      descriptions.push(`📦 ${change.propName}${diff ? ` ${diff}` : ''}`);
    } else if (change.type === 'state') {
      const diff = formatCompactDiff(change.prevValue, change.nextValue);
      descriptions.push(`🔄 State${diff ? ` ${diff}` : ''}`);
    } else if (change.type === 'context') {
      const name = change.contextName || 'Context';
      const diff = formatCompactDiff(change.prevValue, change.nextValue);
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

/**
 * Format a compact diff representation
 */
export function formatCompactDiff(prevValue: any, nextValue: any): string {
  if (prevValue === undefined || nextValue === undefined) return '';

  // For primitives, use simple arrow notation
  if (
    typeof prevValue !== 'object' ||
    typeof nextValue !== 'object' ||
    prevValue === null ||
    nextValue === null
  ) {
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
