/**
 * Tests for the <Insights /> React wrapper.
 */

import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { Insights } from '../react';
import { INSIGHTS_SYMBOL, clearPrivateStorage } from '../private-storage';

const STYLE_ID = 'react-render-insights-styles';

describe('<Insights />', () => {
  afterEach(() => {
    cleanup();
    clearPrivateStorage();
    delete (globalThis as any)[INSIGHTS_SYMBOL];
  });

  it('renders nothing', () => {
    const { container } = render(<Insights showToolbar={false} highlightRenders={false} />);
    expect(container.innerHTML).toBe('');
  });

  it('initializes on mount and tears down on unmount', () => {
    const { unmount } = render(<Insights showToolbar={false} highlightRenders={false} />);

    // init() injected the stylesheet and installed the runtime API
    expect(document.getElementById(STYLE_ID)).not.toBeNull();
    expect((globalThis as any)[INSIGHTS_SYMBOL]).toBeDefined();

    unmount();

    // destroy() removed the stylesheet again
    expect(document.getElementById(STYLE_ID)).toBeNull();
  });
});
