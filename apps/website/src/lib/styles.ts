/**
 * Shared class-string fragments for the brand gradient used on primary
 * CTAs. Composed with cn()/template strings — deliberately not a component,
 * so adopting it never changes the rendered component tree.
 *
 * NOTE: only classes already present in the pre-compiled src/index.css work;
 * never build class names dynamically.
 */

export const GRADIENT_BRAND = 'bg-gradient-to-r from-indigo-500 to-purple-600';

export const GRADIENT_BRAND_HOVER = `${GRADIENT_BRAND} hover:from-indigo-600 hover:to-purple-700`;
