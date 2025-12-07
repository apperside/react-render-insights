/**
 * Tests for inject-styles.ts
 *
 * Tests the CSS injection utility for runtime style injection.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { injectStyles, removeStyles } from '../inject-styles';

const STYLE_ID = 'react-render-insights-styles';
const SAMPLE_CSS = '.rri-toolbar { background: red; }';

describe('injectStyles', () => {
  beforeEach(() => {
    // Clean up any existing styles before each test
    removeStyles();
  });

  afterEach(() => {
    // Clean up after each test
    removeStyles();
  });

  it('creates a style element in document.head', () => {
    injectStyles(SAMPLE_CSS);

    const styleEl = document.getElementById(STYLE_ID);
    expect(styleEl).not.toBeNull();
    expect(styleEl?.tagName).toBe('STYLE');
  });

  it('sets correct id on style element', () => {
    injectStyles(SAMPLE_CSS);

    const styleEl = document.getElementById(STYLE_ID);
    expect(styleEl?.id).toBe(STYLE_ID);
  });

  it('injects the provided CSS content', () => {
    injectStyles(SAMPLE_CSS);

    const styleEl = document.getElementById(STYLE_ID);
    expect(styleEl?.textContent).toBe(SAMPLE_CSS);
  });

  it('only injects once when called multiple times', () => {
    injectStyles('.first { color: red; }');
    injectStyles('.second { color: blue; }');

    const styleElements = document.querySelectorAll(`#${STYLE_ID}`);
    expect(styleElements).toHaveLength(1);

    // Should keep the first CSS, ignore subsequent calls
    expect(document.getElementById(STYLE_ID)?.textContent).toBe('.first { color: red; }');
  });

  it('detects existing style element and skips injection', () => {
    // Manually create a style element
    const existingStyle = document.createElement('style');
    existingStyle.id = STYLE_ID;
    existingStyle.textContent = '.existing { color: green; }';
    document.head.appendChild(existingStyle);

    // Try to inject
    injectStyles(SAMPLE_CSS);

    // Should not have replaced the existing content
    const styleEl = document.getElementById(STYLE_ID);
    expect(styleEl?.textContent).toBe('.existing { color: green; }');
  });

  it('handles empty CSS string', () => {
    injectStyles('');

    const styleEl = document.getElementById(STYLE_ID);
    expect(styleEl).not.toBeNull();
    expect(styleEl?.textContent).toBe('');
  });
});

describe('removeStyles', () => {
  beforeEach(() => {
    // Ensure clean state
    removeStyles();
  });

  afterEach(() => {
    removeStyles();
  });

  it('removes injected style element', () => {
    injectStyles(SAMPLE_CSS);
    expect(document.getElementById(STYLE_ID)).not.toBeNull();

    removeStyles();

    expect(document.getElementById(STYLE_ID)).toBeNull();
  });

  it('does nothing if no style element exists', () => {
    // Should not throw
    expect(() => removeStyles()).not.toThrow();
  });

  it('allows re-injection after removal', () => {
    injectStyles('.first { color: red; }');
    removeStyles();
    injectStyles('.second { color: blue; }');

    const styleEl = document.getElementById(STYLE_ID);
    expect(styleEl?.textContent).toBe('.second { color: blue; }');
  });

  it('resets internal state to allow new injection', () => {
    injectStyles('.first { color: red; }');
    removeStyles();

    // This should inject, not be ignored
    injectStyles('.after-remove { color: green; }');

    expect(document.getElementById(STYLE_ID)?.textContent).toBe('.after-remove { color: green; }');
  });
});
