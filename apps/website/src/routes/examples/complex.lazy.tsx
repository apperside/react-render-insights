import { createLazyFileRoute } from '@tanstack/react-router';
import { ComplexDemo } from '../../components/examples/ComplexDemo';
import { DemoPageLayout } from '../../components/examples/DemoPageLayout';
import {
  PerformanceIssuesCard,
  type DemoIssue,
} from '../../components/examples/PerformanceIssuesCard';

export const Route = createLazyFileRoute('/examples/complex')({
  component: ComplexPage,
});

const COMPLEX_ISSUES: readonly DemoIssue[] = [
  {
    strong: 'React Context overuse',
    text: ' - Single context with multiple values causes all consumers to re-render',
  },
  { strong: 'Context value not memoized', text: ' - New object created on every provider render' },
  {
    strong: 'DashboardHeader',
    text: ' re-renders when settings change even though it only needs userName and lastUpdated',
  },
  {
    strong: 'TrendChart',
    text: ' re-renders from Context even though it only checks showTrends flag',
  },
  { strong: 'Deep component tree', text: ' causes cascading re-renders down the hierarchy' },
  { strong: 'MetricCard', text: ' components all re-render when any single metric changes' },
  { strong: 'TrendChart', text: ' performs expensive SVG calculations on every render' },
  { strong: 'UserList', text: ' sorts users on every render (not memoized)' },
  { strong: 'UserListItem', text: ' components re-render when sibling users change' },
  { strong: 'useEffect auto-refresh', text: ' triggers multiple state updates' },
  { strong: 'Inline functions', text: ' passed to child components cause unnecessary re-renders' },
];

const COMPLEX_ISSUES_FOOTER =
  "React Render Insights would show you exactly which components are re-rendering and why, with color-coded highlights for hook changes (red), prop changes (teal), and parent re-renders (green). You'd immediately see that Context changes are triggering re-renders in components that don't need those values. This would make it obvious to split the context or use context selectors.";

function ComplexPage() {
  return (
    <DemoPageLayout maxWidthClass="max-w-7xl">
      <ComplexDemo />
      <PerformanceIssuesCard issues={COMPLEX_ISSUES} footer={COMPLEX_ISSUES_FOOTER} />
    </DemoPageLayout>
  );
}
