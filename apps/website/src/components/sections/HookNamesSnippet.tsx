/**
 * The "Hook 0 / Hook 1 / Hook 2" placeholder block used when mocking
 * React DevTools output. Wrapper styling differs per call site.
 */
export function HookNamesSnippet({ className }: { className?: string }) {
  return (
    <div className={className}>
      Hook 0: &#123;...&#125;
      <br />
      Hook 1: &#123;...&#125;
      <br />
      Hook 2: &#123;...&#125;
    </div>
  );
}
