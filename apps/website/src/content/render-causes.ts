/**
 * The four render causes react-render-insights color-codes, used by the
 * Hero stat tiles, the Demo color legend, and the ProblemSolution pills.
 * Single source of truth for the cause→color mapping shown across the site.
 */

export interface RenderCause {
  key: 'hooks' | 'props' | 'classState' | 'parent';
  label: string;
  /** Demo legend label (differs from `label` for 'props' and 'parent') */
  legendLabel: string;
  emoji: string;
  /** Hero stat tile gradient */
  gradient: string;
  /** Demo legend dot color */
  dot: string;
  /** Demo legend card border */
  dotBorder: string;
  /** Copy shown on the Hero stat tile */
  heroDescription: string;
  /** Copy shown in the Demo color legend */
  legendDescription: string;
}

export const RENDER_CAUSES: readonly RenderCause[] = [
  {
    key: 'hooks',
    label: 'Hook Changes',
    legendLabel: 'Hook Changes',
    emoji: '🔴',
    gradient: 'from-red-500 to-rose-500',
    dot: 'bg-red-500',
    dotBorder: 'border-red-500/30',
    heroDescription: 'useState, useEffect, etc.',
    legendDescription: 'useState, useEffect, useMemo, custom hooks',
  },
  {
    key: 'props',
    label: 'Prop Changes',
    legendLabel: 'Props Changed',
    emoji: '🔵',
    gradient: 'from-cyan-500 to-teal-500',
    dot: 'bg-cyan-500',
    dotBorder: 'border-cyan-500/30',
    heroDescription: 'Component props',
    legendDescription: 'Component props updated',
  },
  {
    key: 'classState',
    label: 'Class State',
    legendLabel: 'Class State',
    emoji: '🟡',
    gradient: 'from-yellow-400 to-orange-500',
    dot: 'bg-yellow-500',
    dotBorder: 'border-yellow-500/30',
    heroDescription: 'Class components',
    legendDescription: 'Class component this.state',
  },
  {
    key: 'parent',
    label: 'Parent Updates',
    legendLabel: 'Parent Re-render',
    emoji: '🟢',
    gradient: 'from-green-400 to-emerald-500',
    dot: 'bg-green-500',
    dotBorder: 'border-green-500/30',
    heroDescription: 'Optimize opportunity',
    legendDescription: 'Consider React.memo',
  },
] as const;
