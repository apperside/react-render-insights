/**
 * Reusable Framer Motion animation presets
 * Eliminates duplicate animation props across section components
 */

type MotionPreset = {
  initial: { opacity: number; y?: number; x?: number; scale?: number };
  whileInView: { opacity: number; y?: number; x?: number; scale?: number };
  viewport: { once: boolean };
  transition: { duration: number; delay?: number };
};

/**
 * Standard fade up animation (y: 20)
 * Most common pattern used in section content
 */
export const fadeUp = (delay = 0): MotionPreset => ({
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6, delay },
});

/**
 * Larger fade up animation (y: 40)
 * Used for hero sections and larger content blocks
 */
export const fadeUpLarge = (delay = 0): MotionPreset => ({
  initial: { opacity: 0, y: 40 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.8, delay },
});

/**
 * Fade in from left (x: -20)
 * Used for left-side content like steps
 */
export const fadeInLeft = (delay = 0): MotionPreset => ({
  initial: { opacity: 0, x: -20 },
  whileInView: { opacity: 1, x: 0 },
  viewport: { once: true },
  transition: { duration: 0.6, delay },
});

/**
 * Fade in from right (x: 20)
 * Used for right-side content
 */
export const fadeInRight = (delay = 0): MotionPreset => ({
  initial: { opacity: 0, x: 20 },
  whileInView: { opacity: 1, x: 0 },
  viewport: { once: true },
  transition: { duration: 0.6, delay },
});

/**
 * Staggered animation for list items
 * Each item appears with incremental delay
 */
export const staggerChild = (index: number, baseDelay = 0.1): MotionPreset => ({
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.5, delay: index * baseDelay },
});

/**
 * Simple fade in (no movement)
 */
export const fadeIn = (delay = 0): MotionPreset => ({
  initial: { opacity: 0 },
  whileInView: { opacity: 1 },
  viewport: { once: true },
  transition: { duration: 0.6, delay },
});

/**
 * Scale up animation
 * Used for cards and highlighted content
 */
export const scaleUp = (delay = 0): MotionPreset => ({
  initial: { opacity: 0, scale: 0.95 },
  whileInView: { opacity: 1, scale: 1 },
  viewport: { once: true },
  transition: { duration: 0.5, delay },
});

type MountPreset = {
  initial: { opacity: number; y?: number; scale?: number };
  animate: { opacity: number; y?: number; scale?: number };
  transition: { duration: number; delay?: number };
};

/**
 * Mount-triggered fade up (y: 20). Unlike fadeUp this fires on mount,
 * not on scroll into view — used for route-level page entrances.
 */
export const fadeUpMount = (delay = 0): MountPreset => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay },
});

/**
 * Mount-triggered scale up. Used for tab-content reveals that must
 * replay every time the content remounts (e.g. Demo screenshots).
 */
export const scaleUpMount = (delay = 0): MountPreset => ({
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  transition: { duration: 0.5, delay },
});
