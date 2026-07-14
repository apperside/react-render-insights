import { createLazyFileRoute } from '@tanstack/react-router';
import { CounterDemo } from '../../components/examples/CounterDemo';
import { DemoPageLayout } from '../../components/examples/DemoPageLayout';
import {
  PerformanceIssuesCard,
  type DemoIssue,
} from '../../components/examples/PerformanceIssuesCard';

export const Route = createLazyFileRoute('/examples/counter')({
  component: CounterPage,
});

const COUNTER_ISSUES: readonly DemoIssue[] = [
  { strong: 'StaticHeader', text: ' re-renders on every count change (should be memoized)' },
  { strong: 'CountDisplay', text: ' creates new style object on every render' },
  { strong: 'ExpensiveStats', text: ' recalculates on every render (should use useMemo)' },
  { strong: 'ActionButtons', text: ' re-renders because of new function references' },
  { text: 'All callbacks created inline without useCallback' },
];

const COUNTER_ISSUES_FOOTER =
  "With React Render Insights, you'd see these components flash with color-coded highlights, instantly identifying the performance bottlenecks.";

function CounterPage() {
  return (
    <DemoPageLayout maxWidthClass="max-w-4xl">
      <CounterDemo />
      <PerformanceIssuesCard issues={COUNTER_ISSUES} footer={COUNTER_ISSUES_FOOTER} />
    </DemoPageLayout>
  );
}
