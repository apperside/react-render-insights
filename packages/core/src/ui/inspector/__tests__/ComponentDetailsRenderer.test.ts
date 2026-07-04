/**
 * Tests for ComponentDetailsRenderer.ts
 *
 * Tests the pure functions for rendering component details HTML.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  buildChangesHtml,
  buildDiffHtml,
  buildDetailedDiffHtml,
  buildPropsHtml,
  buildHooksHtml,
  buildContextHtml,
  getChangeDescription,
  formatCompactDiff,
  getSourceLocation,
} from '../renderers/ComponentDetailsRenderer';

// Mock dependencies
vi.mock('../../../private-storage', () => ({
  getPrivateStorage: vi.fn(() => ({
    componentSources: new Map(),
    componentPropSources: new Map(),
  })),
}));

vi.mock('../../../hook-tracker', () => ({
  extractContextValues: vi.fn(() => []),
}));

vi.mock('../../template-engine', () => ({
  renderComponentDetails: vi.fn((data) => JSON.stringify(data)),
  renderChanges: vi.fn((data) => JSON.stringify(data)),
  renderProps: vi.fn((data) => JSON.stringify(data)),
  renderHooks: vi.fn((data) => JSON.stringify(data)),
  renderHookItem: vi.fn((data) => JSON.stringify(data)),
  renderContext: vi.fn((data) => JSON.stringify(data)),
  renderDiff: vi.fn((data) => JSON.stringify(data)),
  renderDiffDetail: vi.fn((data) => JSON.stringify(data)),
  formatValue: vi.fn((v) => (typeof v === 'string' ? `"${v}"` : String(v))),
  formatShortValue: vi.fn((v) => (typeof v === 'string' ? `"${v}"` : String(v))),
  isLargeValue: vi.fn(() => false),
  getValueSummary: vi.fn((v) => String(v)),
  isLibraryContext: vi.fn(() => false),
}));

import { getPrivateStorage } from '../../../private-storage';
import { extractContextValues } from '../../../hook-tracker';
import { renderChanges, renderDiff, renderContext } from '../../template-engine';

// Helper to create mock ComponentRenderInfo
function createMockInfo(overrides: Partial<any> = {}): any {
  return {
    componentName: 'TestComponent',
    fiber: {
      memoizedProps: {},
      _debugSource: null,
    },
    changes: [],
    didWork: true,
    reRenderReason: 'self',
    ...overrides,
  };
}

// =============================================================================
// getSourceLocation
// =============================================================================

describe('getSourceLocation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null when no source available', () => {
    const info = createMockInfo();
    const result = getSourceLocation(info);
    expect(result).toBeNull();
  });

  it('returns debug source when available', () => {
    const info = createMockInfo({
      fiber: {
        _debugSource: {
          fileName: '/src/App.tsx',
          lineNumber: 42,
        },
      },
    });

    const result = getSourceLocation(info);

    expect(result).not.toBeNull();
    expect(result?.fileName).toBe('/src/App.tsx');
    expect(result?.lineNumber).toBe(42);
    expect(result?.shortFileName).toBe('App.tsx');
    expect(result?.isDefinition).toBe(false);
  });

  it('returns component source from storage when available', () => {
    const mockStorage = {
      componentSources: new Map([
        ['TestComponent', { fileName: '/src/components/Test.tsx', lineNumber: 10 }],
      ]),
      componentPropSources: new Map(),
    };
    vi.mocked(getPrivateStorage).mockReturnValue(mockStorage as any);

    const info = createMockInfo();
    const result = getSourceLocation(info);

    expect(result?.fileName).toBe('/src/components/Test.tsx');
    expect(result?.lineNumber).toBe(10);
    expect(result?.isDefinition).toBe(true);
  });

  it('handles component names with suffixes', () => {
    const mockStorage = {
      componentSources: new Map([
        ['MyButton', { fileName: '/src/Button.tsx', lineNumber: 5 }],
      ]),
      componentPropSources: new Map(),
    };
    vi.mocked(getPrivateStorage).mockReturnValue(mockStorage as any);

    const info = createMockInfo({ componentName: 'MyButton (memo)' });
    const result = getSourceLocation(info);

    expect(result?.fileName).toBe('/src/Button.tsx');
  });
});

// =============================================================================
// buildChangesHtml
// =============================================================================

describe('buildChangesHtml', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders empty changes', () => {
    const info = createMockInfo({ changes: [] });
    buildChangesHtml(info);

    expect(renderChanges).toHaveBeenCalledWith({
      changes: [],
      didWork: true,
      reRenderReason: 'self',
    });
  });

  it('renders hook changes with correct label', () => {
    const info = createMockInfo({
      changes: [{ type: 'hook', hookName: 'count', fileName: '/src/App.tsx', lineNumber: 10 }],
    });
    buildChangesHtml(info);

    const callArgs = vi.mocked(renderChanges).mock.calls[0][0];
    expect(callArgs.changes[0].label).toBe('🔄 State: count');
    expect(callArgs.changes[0].changeClass).toBe('rri-hook-change');
  });

  it('renders props changes with correct label', () => {
    const info = createMockInfo({
      changes: [{ type: 'props', propName: 'title' }],
    });
    buildChangesHtml(info);

    const callArgs = vi.mocked(renderChanges).mock.calls[0][0];
    expect(callArgs.changes[0].label).toBe('📦 Prop: title');
    expect(callArgs.changes[0].changeClass).toBe('rri-prop-change');
  });

  it('renders context changes with correct label', () => {
    const info = createMockInfo({
      changes: [{ type: 'context' }],
    });
    buildChangesHtml(info);

    const callArgs = vi.mocked(renderChanges).mock.calls[0][0];
    expect(callArgs.changes[0].label).toBe('🌐 Context');
    expect(callArgs.changes[0].changeClass).toBe('rri-context-change');
  });

  it('renders parent changes with correct label', () => {
    const info = createMockInfo({
      changes: [{ type: 'parent' }],
    });
    buildChangesHtml(info);

    const callArgs = vi.mocked(renderChanges).mock.calls[0][0];
    expect(callArgs.changes[0].label).toBe('👆 Parent Update');
    expect(callArgs.changes[0].changeClass).toBe('rri-parent-change');
  });

  it('includes source info when available', () => {
    const info = createMockInfo({
      changes: [{ type: 'hook', hookName: 'state', fileName: '/src/App.tsx', lineNumber: 10 }],
    });
    buildChangesHtml(info);

    const callArgs = vi.mocked(renderChanges).mock.calls[0][0];
    expect(callArgs.changes[0].hasSource).toBe(true);
    expect(callArgs.changes[0].fileName).toBe('/src/App.tsx');
    expect(callArgs.changes[0].shortFileName).toBe('App.tsx');
  });

  it('includes changed dependencies when present', () => {
    const info = createMockInfo({
      changes: [
        {
          type: 'hook',
          hookName: 'effect',
          fileName: '/src/App.tsx',
          lineNumber: 10,
          changedDependencies: [{ index: 0, prevValue: 1, nextValue: 2 }],
          nextDependencies: [2],
        },
      ],
    });
    buildChangesHtml(info);

    const callArgs = vi.mocked(renderChanges).mock.calls[0][0];
    expect(callArgs.changes[0].changedDependencies).toHaveLength(1);
    expect(callArgs.changes[0].nextDependenciesLength).toBe(1);
  });
});

// =============================================================================
// buildDiffHtml
// =============================================================================

describe('buildDiffHtml', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders inline diff for primitives', () => {
    buildDiffHtml(1, 2);

    expect(renderDiff).toHaveBeenCalledWith({
      type: 'inline',
      prevValue: '1',
      nextValue: '2',
    });
  });

  it('renders inline diff for null values', () => {
    buildDiffHtml(null, 'value');

    expect(renderDiff).toHaveBeenCalledWith({
      type: 'inline',
      prevValue: 'null',
      nextValue: '"value"',
    });
  });

  it('renders array diff for arrays', () => {
    buildDiffHtml([1, 2], [1, 2, 3]);

    expect(renderDiff).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'array',
        prevLength: 2,
        nextLength: 3,
        lengthChanged: true,
        added: 1,
      })
    );
  });

  it('renders object diff for objects', () => {
    buildDiffHtml({ a: 1 }, { a: 2, b: 3 });

    expect(renderDiff).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'object',
        changedCount: 2, // 'a' changed + 'b' added
      })
    );
  });
});

// =============================================================================
// buildDetailedDiffHtml
// =============================================================================

describe('buildDetailedDiffHtml', () => {
  it('renders JSON for small values', () => {
    const result = buildDetailedDiffHtml({ a: 1 }, { a: 2 });
    const parsed = JSON.parse(result);

    expect(parsed.isSmall).toBe(true);
    expect(parsed.prevStr).toContain('"a": 1');
    expect(parsed.nextStr).toContain('"a": 2');
  });

  it('renders schema fallback for non-serializable values', () => {
    const circular: any = { a: 1 };
    circular.self = circular;

    const result = buildDetailedDiffHtml(circular, { b: 2 });

    expect(result).toContain('rri-diff-fallback');
    expect(result).toContain('rri-schema-diff');
    expect(result).toContain('Before:');
    expect(result).toContain('After:');
  });

  it('includes hook index attribute when provided', () => {
    const circular: any = { a: 1 };
    circular.self = circular;

    const result = buildDetailedDiffHtml(circular, { b: 2 }, 5);

    expect(result).toContain('data-hook-index="5"');
  });
});

// =============================================================================
// buildPropsHtml
// =============================================================================

import { renderProps, renderHooks, renderHookItem } from '../../template-engine';

describe('buildPropsHtml', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getPrivateStorage).mockReturnValue({
      componentSources: new Map(),
      componentPropSources: new Map(),
    } as any);
  });

  it('returns empty string when no props', () => {
    const info = createMockInfo({
      fiber: { memoizedProps: null },
    });

    const result = buildPropsHtml(info);
    expect(result).toBe('');
  });

  it('returns empty string when only children prop', () => {
    const info = createMockInfo({
      fiber: { memoizedProps: { children: 'text' } },
    });

    const result = buildPropsHtml(info);
    expect(result).toBe('');
  });

  it('renders props with formatted values', () => {
    const info = createMockInfo({
      fiber: { memoizedProps: { title: 'Hello', count: 5 } },
    });

    buildPropsHtml(info);

    expect(renderProps).toHaveBeenCalled();
    const callArgs = vi.mocked(renderProps).mock.calls[0][0];
    expect(callArgs.props).toHaveLength(2);
  });

  it('marks changed props', () => {
    const info = createMockInfo({
      fiber: { memoizedProps: { title: 'New' } },
      changes: [{ type: 'props', propName: 'title', prevValue: 'Old', nextValue: 'New' }],
    });

    buildPropsHtml(info);

    const callArgs = vi.mocked(renderProps).mock.calls[0][0];
    expect(callArgs.props[0].isChanged).toBe(true);
    expect(callArgs.props[0].change).toBeDefined();
  });
});

// =============================================================================
// buildHooksHtml
// =============================================================================

describe('buildHooksHtml', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders empty hooks', () => {
    buildHooksHtml([], []);

    expect(renderHooks).toHaveBeenCalledWith({
      hooks: [],
      changedHooks: [],
      showInternalHooks: false,
      internalHookCount: 0,
      userHookCount: 0,
    });
  });

  it('renders hooks with data (user hooks with source)', () => {
    // Hooks with fileName are considered user hooks
    const hooks = [{ index: 0, name: 'count', type: 'useState', value: 5, fileName: '/src/App.tsx', lineNumber: 10 }];

    buildHooksHtml(hooks, []);

    expect(renderHookItem).toHaveBeenCalled();
    expect(renderHooks).toHaveBeenCalled();
    const callArgs = vi.mocked(renderHooks).mock.calls[0][0];
    expect(callArgs.userHookCount).toBe(1);
    expect(callArgs.internalHookCount).toBe(0);
  });

  it('separates changed hooks', () => {
    // Add fileName to make them user hooks (visible by default)
    const hooks = [
      { index: 0, name: 'count', type: 'useState', value: 5, fileName: '/src/App.tsx', lineNumber: 1 },
      { index: 1, name: 'name', type: 'useState', value: 'test', fileName: '/src/App.tsx', lineNumber: 2 },
    ];
    const changes = [{ type: 'hook', hookIndex: 0, prevValue: 4, nextValue: 5 }];

    buildHooksHtml(hooks, changes);

    const callArgs = vi.mocked(renderHooks).mock.calls[0][0];
    expect(callArgs.changedHooks).toHaveLength(1);
    expect(callArgs.hooks).toHaveLength(2);
  });

  it('includes source info for hooks', () => {
    const hooks = [
      { index: 0, name: 'count', type: 'useState', value: 5, fileName: '/src/App.tsx', lineNumber: 10 },
    ];

    buildHooksHtml(hooks, []);

    const callArgs = vi.mocked(renderHookItem).mock.calls[0][0];
    expect(callArgs.hasSource).toBe(true);
    expect(callArgs.fileName).toBe('/src/App.tsx');
  });

  it('marks effect hooks correctly', () => {
    // Add fileName to make it a user hook
    const hooks = [{ index: 0, name: 'effect', type: 'useEffect', value: undefined, fileName: '/src/App.tsx', lineNumber: 5 }];

    buildHooksHtml(hooks, []);

    const callArgs = vi.mocked(renderHookItem).mock.calls[0][0];
    expect(callArgs.isEffectHook).toBe(true);
  });

  it('filters internal hooks by default', () => {
    // Hooks without fileName are considered internal
    const hooks = [
      { index: 0, name: 'count', type: 'useState', value: 5 }, // no fileName = internal
    ];

    buildHooksHtml(hooks, []);

    const callArgs = vi.mocked(renderHooks).mock.calls[0][0];
    expect(callArgs.hooks).toHaveLength(0); // filtered out
    expect(callArgs.internalHookCount).toBe(1);
    expect(callArgs.userHookCount).toBe(0);
  });

  it('shows internal hooks when showInternalHooks is true', () => {
    const hooks = [
      { index: 0, name: 'count', type: 'useState', value: 5 }, // no fileName = internal
    ];

    buildHooksHtml(hooks, [], true); // showInternalHooks = true

    const callArgs = vi.mocked(renderHooks).mock.calls[0][0];
    expect(callArgs.hooks).toHaveLength(1); // visible now
    expect(callArgs.showInternalHooks).toBe(true);
  });
});

// =============================================================================
// buildContextHtml
// =============================================================================

describe('buildContextHtml', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders empty context', () => {
    vi.mocked(extractContextValues).mockReturnValue([]);
    const info = createMockInfo({ changes: [] });

    buildContextHtml(info);

    expect(renderContext).toHaveBeenCalledWith({
      contexts: [],
      changedContexts: [],
      showInternalContexts: false,
      internalContextCount: 0,
      userContextCount: 0,
    });
  });

  it('renders contexts with values', () => {
    vi.mocked(extractContextValues).mockReturnValue([
      { name: 'ThemeContext', value: 'dark', isUserContext: true },
      { name: 'UserContext', value: { id: 1 }, isUserContext: true },
    ]);
    const info = createMockInfo({ changes: [] });

    buildContextHtml(info);

    // formatValue mock returns String(v) for objects
    // isLibraryContext mock returns false, so both are user contexts
    // getValueSummary mock returns String(v), so 'dark' not '"dark"'
    expect(renderContext).toHaveBeenCalledWith({
      contexts: [
        { name: 'ThemeContext', value: '"dark"', isInternal: false, isLargeValue: false, valueSummary: 'dark' },
        { name: 'UserContext', value: '[object Object]', isInternal: false, isLargeValue: false, valueSummary: '[object Object]' },
      ],
      changedContexts: [],
      showInternalContexts: false,
      internalContextCount: 0,
      userContextCount: 2,
    });
  });

  it('includes changed contexts', () => {
    vi.mocked(extractContextValues).mockReturnValue([]);
    const info = createMockInfo({
      changes: [{ type: 'context', contextName: 'Theme', prevValue: 'light', nextValue: 'dark' }],
    });

    buildContextHtml(info);

    const callArgs = vi.mocked(renderContext).mock.calls[0][0];
    expect(callArgs.changedContexts).toHaveLength(1);
    expect(callArgs.changedContexts![0].name).toBe('Theme');
  });

  it('handles errors gracefully', () => {
    vi.mocked(extractContextValues).mockImplementation(() => {
      throw new Error('Test error');
    });
    const info = createMockInfo();

    buildContextHtml(info);

    expect(renderContext).toHaveBeenCalledWith({
      contexts: [],
      showInternalContexts: false,
      internalContextCount: 0,
      userContextCount: 0,
    });
  });
});

// =============================================================================
// getChangeDescription
// =============================================================================

describe('getChangeDescription', () => {
  it('returns parent message when no changes and didWork is false', () => {
    const result = getChangeDescription([], { didWork: false });
    expect(result).toBe('👆 Parent re-rendered');
  });

  it('returns no changes message for empty changes', () => {
    const result = getChangeDescription([]);
    expect(result).toBe('🔄 No changes detected');
  });

  it('describes hook changes', () => {
    const result = getChangeDescription([{ type: 'hook', hookName: 'count', prevValue: 1, nextValue: 2 }]);
    expect(result).toContain('🔄 count');
    expect(result).toContain('1');
    expect(result).toContain('2');
  });

  it('describes props changes', () => {
    const result = getChangeDescription([{ type: 'props', propName: 'title', prevValue: 'old', nextValue: 'new' }]);
    expect(result).toContain('📦 title');
  });

  it('describes context changes', () => {
    const result = getChangeDescription([{ type: 'context', contextName: 'Theme' }]);
    expect(result).toContain('🌐 Theme');
  });

  it('describes parent changes', () => {
    const result = getChangeDescription([{ type: 'parent' }]);
    expect(result).toBe('👆 Parent re-rendered');
  });

  it('joins multiple changes', () => {
    const result = getChangeDescription([
      { type: 'hook', hookName: 'count' },
      { type: 'props', propName: 'title' },
    ]);
    expect(result).toContain(' + ');
  });

  it('removes duplicate descriptions', () => {
    const result = getChangeDescription([
      { type: 'parent' },
      { type: 'parent' },
    ]);
    expect(result).toBe('👆 Parent re-rendered');
  });
});

// =============================================================================
// formatCompactDiff
// =============================================================================

describe('formatCompactDiff', () => {
  it('returns empty string when values are undefined', () => {
    expect(formatCompactDiff(undefined, 5)).toBe('');
    expect(formatCompactDiff(5, undefined)).toBe('');
  });

  it('formats primitive diff with arrow', () => {
    const result = formatCompactDiff(1, 2);
    expect(result).toBe('(1 → 2)');
  });

  it('formats string diff', () => {
    const result = formatCompactDiff('old', 'new');
    expect(result).toContain('old');
    expect(result).toContain('→');
    expect(result).toContain('new');
  });

  it('formats null values', () => {
    const result = formatCompactDiff(null, 'value');
    expect(result).toContain('null');
  });

  it('formats array length changes', () => {
    const result = formatCompactDiff([1, 2], [1, 2, 3, 4]);
    expect(result).toBe('([2 items] → [4 items])');
  });

  it('returns (changed) for same-length arrays', () => {
    const result = formatCompactDiff([1, 2], [3, 4]);
    expect(result).toBe('(changed)');
  });

  it('returns (changed) for objects', () => {
    const result = formatCompactDiff({ a: 1 }, { a: 2 });
    expect(result).toBe('(changed)');
  });
});
