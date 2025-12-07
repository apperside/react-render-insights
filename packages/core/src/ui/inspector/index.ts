/**
 * Inspector module exports
 *
 * Re-exports all extracted inspector functionality for convenient imports.
 */

// Value inspection utilities
export {
  getValueType,
  getObjectSchema,
  safeStringify,
  buildInspectionTree,
} from './renderers/ValueInspector';

// Component details rendering
export {
  buildComponentDetailsHtml,
  getSourceLocation,
  buildChangesHtml,
  buildDiffHtml,
  buildDetailedDiffHtml,
  buildPropsHtml,
  buildHooksHtml,
  buildContextHtml,
  getChangeDescription,
  formatCompactDiff,
} from './renderers/ComponentDetailsRenderer';
