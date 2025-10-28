/**
 * React Fiber constants
 * Tag values and flags from React internals
 *
 * @see https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactWorkTags.js
 * @see https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberFlags.js
 */

/**
 * React Fiber Tag Values
 * Identifies the type of fiber node
 */
export const FiberTag = {
  FunctionComponent: 0,
  ClassComponent: 1,
  IndeterminateComponent: 2, // Before React knows if function or class
  HostRoot: 3,
  HostPortal: 4,
  HostComponent: 5,
  HostText: 6,
  Fragment: 7,
  Mode: 8, // StrictMode, ConcurrentMode, etc.
  ContextConsumer: 9,
  ContextProvider: 10,
  ForwardRef: 11,
  Profiler: 12,
  SuspenseComponent: 13,
  MemoComponent: 14,
  SimpleMemoComponent: 15,
  LazyComponent: 16,
  IncompleteClassComponent: 17,
  DehydratedFragment: 18,
  SuspenseListComponent: 19,
  ScopeComponent: 21,
  OffscreenComponent: 22,
  LegacyHiddenComponent: 23,
  CacheComponent: 24,
  TracingMarkerComponent: 25,
} as const;

/**
 * Array of tags that represent React components
 * (not DOM elements or other node types)
 */
export const COMPONENT_TAGS = [
  FiberTag.FunctionComponent,
  FiberTag.ClassComponent,
  FiberTag.IndeterminateComponent,
  FiberTag.ForwardRef,
  FiberTag.MemoComponent,
  FiberTag.SimpleMemoComponent,
  FiberTag.LazyComponent,
] as const;

/**
 * React Fiber Flags (React 18+)
 * Binary flags indicating what work needs to be done
 *
 * Note: These values may change between React versions
 */
export const FiberFlags = {
  NoFlags: 0b00000000000000000000000000,
  PerformedWork: 0b00000000000000000000000001,
  Placement: 0b00000000000000000000000010,
  Update: 0b00000000000000000000000100,
  ChildDeletion: 0b00000000000000000000001000,
  ContentReset: 0b00000000000000000000010000,
  Callback: 0b00000000000000000000100000,
  DidCapture: 0b00000000000000000001000000,
  ForceUpdateForLegacySuspense: 0b00000000000000000010000000,
  Passive: 0b00000000000000001000000000,
  Visibility: 0b00000000000000100000000000,
  StoreConsistency: 0b00000000000001000000000000,
  // ... more flags exist but these are most relevant
} as const;

/**
 * Legacy effectTag values (React 16-17)
 * For backwards compatibility
 */
export const LegacyEffectTag = {
  NoEffect: 0b00000000000,
  PerformedWork: 0b00000000001,
  Placement: 0b00000000010,
  Update: 0b00000000100,
  Deletion: 0b00000001000,
  ContentReset: 0b00000010000,
  Callback: 0b00000100000,
  DidCapture: 0b00001000000,
  Ref: 0b00010000000,
  Snapshot: 0b00100000000,
  Passive: 0b01000000000,
} as const;

/**
 * React Priority Lanes (React 18+)
 * Used for update prioritization
 */
export const Lanes = {
  NoLane: 0b0000000000000000000000000000000,
  SyncLane: 0b0000000000000000000000000000001,
  InputContinuousLane: 0b0000000000000000000000000000100,
  DefaultLane: 0b0000000000000000000000000010000,
  TransitionLane1: 0b0000000000000000000000001000000,
  TransitionLane2: 0b0000000000000000000000010000000,
  TransitionLane3: 0b0000000000000000000000100000000,
  RetryLane1: 0b0000000010000000000000000000000,
  RetryLane2: 0b0000000100000000000000000000000,
  SelectiveHydrationLane: 0b0001000000000000000000000000000,
  IdleLane: 0b0100000000000000000000000000000,
  OffscreenLane: 0b1000000000000000000000000000000,
} as const;

/**
 * Hook effect tags (for useEffect, useLayoutEffect, etc.)
 */
export const HookEffectTag = {
  NoEffect: 0b000,
  HasEffect: 0b001,
  Insertion: 0b010,
  Layout: 0b100,
  Passive: 0b1000,
} as const;

/**
 * Helper to get human-readable fiber tag name
 */
export function getFiberTagName(tag: number): string {
  const entry = Object.entries(FiberTag).find(([_, value]) => value === tag);
  return entry ? entry[0] : `Unknown(${tag})`;
}

/**
 * Helper to check if flags contain specific flag
 */
export function hasFlag(flags: number, flag: number): boolean {
  return (flags & flag) !== 0;
}
